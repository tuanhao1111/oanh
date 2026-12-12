/* Loose street things you can bump, kick and knock over: plastic stools, crates, bins, clay jars, styrofoam fish boxes,
   buckets, rice sacks, traffic cones. Each kind has its own mass, bounce, grip and strength, so a stool skitters away from
   a walking foot, a rice sack barely shifts and pushes back, a clay jar topples and shatters, a crate splinters when a
   motorbike rams it.
   The physics is small and made for this: every body is a box or an upright cylinder; its lowest point under any tilt is
   computed exactly (the support of the shape), so it rests, tips over an edge, rolls on its side and settles flat.
   Bodies push each other, stack, slide on the ground with Coulomb friction, bounce off walls (the world's colliders and
   solids) and sleep when still. Hits make a sound for the material, dust and chips; broken things come back later,
   out of sight. One InstancedMesh per kind keeps it to a handful of draw calls.
   Placement: a few spots around each landmark of the village, picked with a fixed sequence (no shared random numbers),
   and kept off roads, walls, trees and interaction points. */
import { THREE, scene, colliders, hotspots, softTex, LOW, clamp } from "./core.js";
import { H, PLACES, ground, roadEdge } from "./terrain.js";
import { resolveSolids } from "./solids.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const SFX = window.SFX || {};
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const UPV = new V3(0, 1, 0);
const _v = new V3(), _w = new V3(), _n = new V3(), _r = new V3(), _q = new Q4(), _q2 = new Q4(), _m = new THREE.Matrix4(), _s = new V3(1, 1, 1);
const _ax = [new V3(), new V3(), new V3()];

/* ---------------- shapes (vertex coloured, merged per kind) ---------------- */
function tint(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  g.deleteAttribute("uv");
  return g;
}
const box = (w, h, d, x, y, z, c, ry = 0, rx = 0, rz = 0) => tint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), c);
const cyl = (rt, rb, h, x, y, z, c, seg = 10, open = false) => tint(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open).translate(x, y, z), c);
const lathe = (pts, c, seg = 12) => tint(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), c);
const merge = (parts, cy) => mergeGeometries(parts).translate(0, -cy, 0);   // origin at the centre of mass

const SHAPES = {
  stool() {   // the low Vietnamese plastic stool: tapered legs, a skirt, a slotted seat
    const p = [box(0.34, 0.035, 0.34, 0, 0.43, 0, 0xffffff)];
    for (const s of [-1, 1]) {
      p.push(box(0.34, 0.07, 0.02, 0, 0.39, s * 0.165, 0xf2f2f2), box(0.02, 0.07, 0.34, s * 0.165, 0.39, 0, 0xf2f2f2));
      for (const t of [-1, 1]) p.push(box(0.05, 0.42, 0.05, s * 0.165, 0.21, t * 0.165, 0xffffff, 0, t * -0.08, s * 0.08));
    }
    p.push(box(0.14, 0.04, 0.02, 0, 0.452, 0, 0xdddddd));
    return merge(p, 0.225);
  },
  crate() {   // slatted wooden fruit crate
    const p = [], W = 0.6, D = 0.42, Hh = 0.42, wood = 0xb9824a, dark = 0x8a5a30;
    for (const y of [0.06, 0.21, 0.36]) for (const s of [-1, 1]) { p.push(box(W, 0.1, 0.025, 0, y, s * (D / 2 - 0.012), wood)); p.push(box(0.025, 0.1, D - 0.05, s * (W / 2 - 0.012), y, 0, wood)); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box(0.05, Hh, 0.05, sx * (W / 2 - 0.03), Hh / 2, sz * (D / 2 - 0.03), dark));
    p.push(box(W - 0.04, 0.02, D - 0.04, 0, 0.02, 0, dark));
    return merge(p, Hh / 2);
  },
  bin() {     // municipal wheelie-less bin with a domed lid
    const p = [cyl(0.27, 0.23, 0.72, 0, 0.36, 0, 0xffffff, 12), cyl(0.29, 0.29, 0.05, 0, 0.745, 0, 0xe6e6e6, 12), cyl(0.2, 0.28, 0.08, 0, 0.8, 0, 0xffffff, 12), box(0.12, 0.03, 0.04, 0, 0.85, 0, 0x555555)];
    p.push(cyl(0.272, 0.268, 0.06, 0, 0.5, 0, 0xf4d03f, 12, true));
    return merge(p, 0.4);
  },
  jar() {     // glazed clay water jar (chum)
    const g = lathe([[0.001, 0], [0.18, 0.01], [0.27, 0.12], [0.31, 0.3], [0.27, 0.5], [0.17, 0.6], [0.15, 0.64], [0.18, 0.67], [0.16, 0.68], [0.001, 0.66]], 0x7a4a2a, 14);
    return merge([g, cyl(0.312, 0.312, 0.03, 0, 0.3, 0, 0xc79a4a, 14, true)], 0.32);
  },
  styro() {   // white styrofoam fish box with its lid
    return merge([box(0.62, 0.26, 0.42, 0, 0.13, 0, 0xf6f6f2), box(0.64, 0.05, 0.44, 0, 0.285, 0, 0xffffff), box(0.2, 0.01, 0.12, 0.12, 0.312, 0.05, 0x2d7fc0)], 0.155);
  },
  bucket() {
    const g = lathe([[0.001, 0], [0.12, 0], [0.16, 0.3], [0.165, 0.31], [0.15, 0.31], [0.11, 0.02], [0.001, 0.02]], 0xffffff, 12);
    return merge([g, tint(new THREE.TorusGeometry(0.155, 0.008, 4, 12, Math.PI).translate(0, 0.31, 0), 0x333333)], 0.15);
  },
  sack() {    // 25 kg rice sack: a soft rounded block, tied at one end
    const g = new THREE.BoxGeometry(0.34, 0.2, 0.52, 3, 2, 4), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); const k = 1 - 0.18 * (Math.abs(x) / 0.17) ** 2 * (Math.abs(y) / 0.1); a.setXYZ(i, x * (1 - 0.1 * (Math.abs(z) / 0.26) ** 3), y * k, z); }
    g.computeVertexNormals();
    return merge([tint(g.translate(0, 0.1, 0), 0xe8dcc0), box(0.26, 0.002, 0.2, 0, 0.201, 0, 0x2f8a4e), cyl(0.04, 0.06, 0.08, 0, 0.1, 0.29, 0xd8ccb0, 6).rotateX(Math.PI / 2)], 0.1);
  },
  cone() {    // traffic cone with a square foot and a white band
    return merge([box(0.36, 0.03, 0.36, 0, 0.015, 0, 0x222222), cyl(0.03, 0.15, 0.55, 0, 0.3, 0, 0xff6a1a, 10), cyl(0.081, 0.1, 0.12, 0, 0.33, 0, 0xffffff, 10, true)], 0.2);
  },
};

/* ---------------- kinds: what each thing is made of ----------------
   ext: half sizes [x, y, z] for boxes, { a: radius, b: half height } for cylinders; mass kg; rest = bounce; mu = sliding
   grip; roll = rolling grip when a cylinder lies on its side; brk = impact speed (m/s) that breaks it; snd = material */
const KINDS = {
  stool: { box: [0.19, 0.225, 0.19], mass: 1.1, rest: 0.42, mu: 0.45, brk: Infinity, snd: "plastic", cols: [0xd63a2f, 0x2f6fd6, 0xd63a2f, 0x2fa55a, 0xd63a2f] },
  crate: { box: [0.3, 0.21, 0.21], mass: 7, rest: 0.18, mu: 0.65, brk: 12, snd: "wood", chips: [0xb9824a, 0x8a5a30] },
  bin: { cyl: { a: 0.27, b: 0.42 }, mass: 9, rest: 0.25, mu: 0.5, roll: 0.06, brk: Infinity, snd: "metal", cols: [0x2e7d4f, 0x2a6fb0] },
  jar: { cyl: { a: 0.3, b: 0.34 }, mass: 22, rest: 0.08, mu: 0.6, roll: 0.12, brk: 4.2, snd: "clay", chips: [0x7a4a2a, 0x5e3a22, 0xc79a4a] },
  styro: { box: [0.31, 0.155, 0.21], mass: 1.4, rest: 0.3, mu: 0.75, brk: 10, snd: "styro", chips: [0xf6f6f2, 0xffffff] },
  bucket: { cyl: { a: 0.16, b: 0.155 }, mass: 0.7, rest: 0.4, mu: 0.4, roll: 0.05, brk: Infinity, snd: "plastic", cols: [0x2f6fd6, 0xd63a2f, 0xf0b62a] },
  sack: { box: [0.17, 0.1, 0.26], mass: 25, rest: 0.02, mu: 0.95, brk: Infinity, snd: "sack" },
  cone: { cyl: { a: 0.16, b: 0.2 }, mass: 1.2, rest: 0.35, mu: 0.55, roll: 0.08, brk: Infinity, snd: "plastic" },
};

/* ---------------- where things stand ---------------- */
const rep = (k, n) => Array(n).fill(k);
const SETS = [
  { at: PLACES.quan, r: [2.6, 7], items: [...rep("stool", 8), "bucket", "bin", "crate", "crate", "styro"] },
  { at: PLACES.taphoa, r: [2.5, 7], items: ["crate", "crate", "crate", "sack", "sack", "sack", "bin", "stool", "stool", "bucket"] },
  { at: PLACES.vua, r: [2.5, 8], items: [...rep("crate", 5), ...rep("styro", 4), ...rep("sack", 4), "bucket", "bucket"] },
  { at: PLACES.fishing, r: [2, 8], items: [...rep("styro", 5), "bucket", "bucket", "bucket", "crate", "crate"] },
  { at: PLACES.plaza, r: [4, 9], items: ["bin", "bin", "stool", "stool", "stool", "stool"] },
  { at: PLACES.tro, r: [2.5, 6], items: ["stool", "stool", "stool", "bucket", "bin", "jar"] },
  { at: PLACES.yte, r: [3, 6], items: ["bin", "stool", "stool"] },
  { at: PLACES.hall, r: [4, 8], items: ["jar", "jar", "jar", "bucket"] },
  { at: PLACES.ponagar, r: [6, 11], items: ["jar", "jar", "jar"] },
  { at: { x: 34, z: 73.6 }, r: [0, 6], road: true, edge: 4.05, items: rep("cone", 6) },   // road works along the land-side edge of the beach road
];

let built = false;
const bodies = [], byKind = {};
let MAT = null;
function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

function free(x, z, r, k, placed) {
  const g = H(x, z);
  if (g < 0.2) return false;
  if (Math.abs(H(x + 0.5, z) - H(x - 0.5, z)) > 0.3 || Math.abs(H(x, z + 0.5) - H(x, z - 0.5)) > 0.3) return false;
  const [re] = roadEdge(x, z);
  if (k.road ? re < -0.7 || re > 0.2 : re < 0.4) return false;
  for (const c of colliders) if (Math.abs(x - c.x) < c.r + r + 0.3 && Math.hypot(x - c.x, z - c.z) < c.r + r + 0.25) return false;
  const t = { x, z }; resolveSolids(t, r + 0.2, g); if (Math.abs(t.x - x) + Math.abs(t.z - z) > 1e-4) return false;
  for (const h of hotspots) { const hx = h.x, hz = h.z; if (hx != null && Math.hypot(x - hx, z - hz) < 1.8) return false; }
  for (const b of placed) if (Math.hypot(x - b.pos.x, z - b.pos.z) < r + b.r0 + 0.12) return false;
  return true;
}

function build() {
  built = true;
  MAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 });
  const want = {};
  const plan = [];
  SETS.forEach((S, si) => {
    const items = LOW ? S.items.filter((_, i) => i % 2 === 0) : S.items;
    let n = 0, stackOn = null;
    for (let i = 0; i < 90 && n < items.length; i++) {
      const kind = items[n], K = KINDS[kind], r0 = K.box ? Math.hypot(K.box[0], K.box[2]) * 0.85 : K.cyl.a;
      // crates and fish boxes stack two high now and then
      if (stackOn && (kind === "crate" || kind === "styro") && stackOn.kind === kind && n % 3 === 2) {
        plan.push({ kind, x: stackOn.x + (hash(si * 50 + i) - 0.5) * 0.06, z: stackOn.z, yaw: stackOn.yaw + (hash(si * 70 + i) - 0.5) * 0.3, on: stackOn, r0 });
        stackOn = null; n++; continue;
      }
      const a = i * 2.39996 + si * 1.7, rr = S.r[0] + (S.r[1] - S.r[0]) * hash(si * 100 + i);
      // road works: a line of cones along the edge of the asphalt; elsewhere a scatter around the landmark
      const x = S.road ? S.at.x - 3 + (i % 12) * 0.9 : S.at.x + Math.cos(a) * rr;
      const e = S.edge || 1.95, z = S.road ? S.at.z + (i < 12 ? -e : i < 24 ? e : (i % 2 ? e - 0.25 : 0.25 - e)) : S.at.z + Math.sin(a) * rr;
      if (!free(x, z, r0, { road: S.road }, plan.map((p) => ({ pos: p, r0: p.r0 })))) continue;
      const p = { kind, x, z, yaw: hash(si * 31 + i) * Math.PI * 2, r0 };
      plan.push(p); stackOn = p; n++;
    }
  });
  for (const p of plan) want[p.kind] = (want[p.kind] || 0) + 1;
  for (const kind in want) {
    const K = KINDS[kind], im = new THREE.InstancedMesh(SHAPES[kind](), MAT, want[kind]);
    im.castShadow = !LOW; im.receiveShadow = true; im.frustumCulled = false; im.userData.noCut = true;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(im);
    byKind[kind] = { im, n: 0, K };
  }
  for (const p of plan) {
    const kk = byKind[p.kind], K = kk.K, idx = kk.n++;
    const b = { kind: p.kind, K, im: kk.im, idx, pos: new V3(p.x, 0, p.z), vel: new V3(), w: new V3(), q: new Q4().setFromAxisAngle(UPV, p.yaw),
      home: { x: p.x, z: p.z, yaw: p.yaw, on: p.on }, r0: p.r0, awake: true, still: 0, hitCd: 0, broken: false, back: 0, away: 0, contact: false };
    b.home.b = b; p.b = b;
    if (K.cols) kk.im.setColorAt(idx, new THREE.Color(K.cols[idx % K.cols.length]));
    bodies.push(b);
  }
  for (const b of bodies) placeHome(b);
  for (const kind in byKind) { const im = byKind[kind].im; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  initFx();
}

function placeHome(b) {
  const h = b.home;
  b.q.setFromAxisAngle(UPV, h.yaw); b.vel.set(0, 0, 0); b.w.set(0, 0, 0);
  const under = h.on && h.on.b && !h.on.b.broken ? h.on.b : null;
  b.pos.set(h.x, 0, h.z);
  b.pos.y = (under ? under.pos.y + support(under) : ground(h.x, h.z)) + support(b) + 0.002;
  b.broken = false; b.awake = true; b.still = 0; b.away = 0;
  writeMatrix(b);
}
function writeMatrix(b) {
  if (b.broken) _m.makeScale(0, 0, 0); else _m.compose(b.pos, b.q, _s);
  b.im.setMatrixAt(b.idx, _m); b.im.instanceMatrix.needsUpdate = true;
}

/* ---------------- shape maths ---------------- */
function axes(b) { _m.makeRotationFromQuaternion(b.q); _m.extractBasis(_ax[0], _ax[1], _ax[2]); return _ax; }
/** height of the centre above the lowest point of the shape, for its current tilt */
function support(b) {
  const A = axes(b), K = b.K;
  if (K.box) return K.box[0] * Math.abs(A[0].y) + K.box[1] * Math.abs(A[1].y) + K.box[2] * Math.abs(A[2].y);
  const c = Math.abs(A[1].y); return K.cyl.b * c + K.cyl.a * Math.sqrt(Math.max(0, 1 - c * c));
}
/** horizontal reach (for pushing and walls) */
function reach(b) {
  const A = axes(b), K = b.K, h = (v) => Math.sqrt(Math.max(0, 1 - v.y * v.y));
  if (K.box) return 0.85 * Math.hypot(K.box[0] * h(A[0]), K.box[1] * h(A[1]), K.box[2] * h(A[2]));
  return Math.max(K.cyl.a, K.cyl.b * h(A[1]) * 0.9);
}
/** the axis that should end up vertical (the face it will settle on), as [axis vector, wanted world direction] */
function restAxis(b) {
  const A = axes(b), K = b.K;
  if (K.box) {   // tips over when another face's |up|/half-size beats the current one's (centre of mass past the edge)
    let best = 0, bi = 0;
    for (let i = 0; i < 3; i++) { const s = Math.abs(A[i].y) / K.box[i]; if (s > best) { best = s; bi = i; } }
    return [A[bi], _r.set(0, Math.sign(A[bi].y) || 1, 0)];
  }
  const c = Math.abs(A[1].y), s = Math.sqrt(Math.max(0, 1 - c * c));
  if (c / K.cyl.b >= s / K.cyl.a) return [A[1], _r.set(0, Math.sign(A[1].y) || 1, 0)];
  return [A[1], _r.set(A[1].x, 0, A[1].z).normalize()];   // lying on its side: the axis wants to be level
}
const lying = (b) => b.K.cyl && Math.abs(axes(b)[1].y) < 0.35;

/* ---------------- effects: chips and dust ---------------- */
const CHIP_N = LOW ? 60 : 160, DUST_N = LOW ? 10 : 24;
let chipIM = null; const chips = [];
let dusts = [];
function initFx() {
  chipIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.8 }), CHIP_N);
  chipIM.frustumCulled = false; chipIM.castShadow = false; chipIM.userData.noCut = true;
  chipIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < CHIP_N; i++) { chips.push({ p: new V3(), v: new V3(), q: new Q4(), w: new V3(), life: 0, s: 0.05 }); _m.makeScale(0, 0, 0); chipIM.setMatrixAt(i, _m); chipIM.setColorAt(i, new THREE.Color(0xffffff)); }
  scene.add(chipIM);
  for (let i = 0; i < DUST_N; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xd8c6a6, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; s.userData.noCut = true; scene.add(s);
    dusts.push({ s, life: 0, v: new V3(), size: 1 });
  }
}
let chipI = 0;
function spawnChips(p, cols, n, speed, size = 0.06, up = 2) {
  for (let i = 0; i < n; i++) {
    const c = chips[chipI = (chipI + 1) % CHIP_N], a = Math.random() * Math.PI * 2, sp = speed * (0.4 + Math.random() * 0.8);
    c.p.copy(p).add(_v.set((Math.random() - 0.5) * 0.3, Math.random() * 0.3, (Math.random() - 0.5) * 0.3));
    c.v.set(Math.cos(a) * sp, up * (0.5 + Math.random()), Math.sin(a) * sp);
    c.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(18);
    c.q.set(Math.random(), Math.random(), Math.random(), Math.random()).normalize();
    c.life = 1.6 + Math.random() * 1.4; c.s = size * (0.5 + Math.random());
    chipIM.setColorAt(chipI, _c.set(cols[i % cols.length]));
  }
  chipIM.instanceColor.needsUpdate = true;
}
const _c = new THREE.Color();
let dustI = 0;
function spawnDust(p, n, power, color = 0xd8c6a6) {
  for (let i = 0; i < n; i++) {
    const d = dusts[dustI = (dustI + 1) % DUST_N], a = Math.random() * Math.PI * 2;
    d.s.position.copy(p).add(_v.set(Math.cos(a) * 0.2, 0.05, Math.sin(a) * 0.2));
    d.v.set(Math.cos(a) * power * (0.4 + Math.random() * 0.6), 0.3 + Math.random() * 0.5, Math.sin(a) * power * (0.4 + Math.random() * 0.6));
    d.life = 1; d.size = 0.35 + power * 0.25; d.s.material.color.set(color); d.s.visible = true;
  }
}
function updateFx(dt) {
  for (let i = 0; i < CHIP_N; i++) {
    const c = chips[i];
    if (c.life <= 0) continue;
    c.life -= dt;
    c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt);
    const g = ground(c.p.x, c.p.z, c.p.y + 0.3);
    if (c.p.y < g + c.s * 0.5) { c.p.y = g + c.s * 0.5; if (c.v.y < 0) c.v.y *= -0.3; c.v.x *= 0.7; c.v.z *= 0.7; c.w.multiplyScalar(0.6); }
    _q.setFromEuler(new THREE.Euler(c.w.x * dt, c.w.y * dt, c.w.z * dt)); c.q.premultiply(_q);
    const k = c.life <= 0 ? 0 : c.s * Math.min(1, c.life / 0.5);
    _m.compose(c.p, c.q, _v.set(k, k * 0.5, k * 0.8)); chipIM.setMatrixAt(i, _m);
  }
  chipIM.instanceMatrix.needsUpdate = true;
  for (const d of dusts) {
    if (d.life <= 0) continue;
    d.life -= dt * 1.1;
    d.s.position.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.exp(-dt * 2.5));
    d.s.scale.setScalar(d.size * (1.6 - d.life));
    d.s.material.opacity = Math.max(0, d.life) * 0.45;
    if (d.life <= 0) d.s.visible = false;
  }
}

/* ---------------- hits ---------------- */
let listener = null;
function hearing(p) { return listener ? clamp(1 - listener.distanceTo(p) / 28, 0, 1) : 1; }
function impact(b, speed, pt) {
  if (b.broken || speed < 1.1 || b.hitCd > 0) return;
  b.hitCd = 0.12;
  const vol = Math.min(1, speed / 6) * hearing(b.pos);
  if (vol > 0.03 && SFX.knock) SFX.knock(b.K.snd, vol);
  if (speed > b.K.brk) { smash(b, speed); return; }
  if (speed > 2.6) {
    const g = ground(b.pos.x, b.pos.z, b.pos.y);
    spawnDust(_n.set(pt ? pt.x : b.pos.x, g + 0.05, pt ? pt.z : b.pos.z), b.K.mass > 5 ? 3 : 2, Math.min(2, speed / 4));
    if (b.K.chips && speed > b.K.brk * 0.6) spawnChips(b.pos, b.K.chips, 3, 1.2, 0.04, 1.5);
    if (b.K.snd === "metal" && speed > 4) spawnChips(b.pos, [0xfff2b0, 0xffd27a], 4, 2.5, 0.025, 2.5);
  }
}
function smash(b, speed) {
  b.broken = true; b.back = 75 + b.idx * 3;
  const K = b.K, n = K.snd === "clay" ? 18 : K.snd === "styro" ? 14 : 14;
  spawnChips(b.pos, K.chips, n, 1.5 + speed * 0.25, K.snd === "clay" ? 0.09 : K.snd === "styro" ? 0.08 : 0.11, 2.5);
  const g = ground(b.pos.x, b.pos.z, b.pos.y);
  spawnDust(_n.set(b.pos.x, g + 0.05, b.pos.z), 4, 1.6, K.snd === "styro" ? 0xffffff : 0xd8c6a6);
  if (K.snd === "clay") spawnDust(_n.set(b.pos.x, g + 0.05, b.pos.z), 3, 1, 0xa8d8ff);   // the water inside
  SFX.knock && SFX.knock(K.snd + "Break", Math.max(0.3, hearing(b.pos)));
  writeMatrix(b);
  // what was stacked on it falls
  for (const o of bodies) if (o !== b && !o.broken && Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z) < 0.4 && o.pos.y > b.pos.y) o.awake = true;
}
/** push everything around p (x, y, z) outward: strength in m/s at the centre, falls off to 0 at radius r */
export function impulseAt(p, r, strength, dir) {
  if (!built) return;
  for (const b of bodies) {
    if (b.broken) continue;
    const dx = b.pos.x - p.x, dz = b.pos.z - p.z, d = Math.hypot(dx, dz);
    if (d > r || Math.abs(b.pos.y - p.y) > 2) continue;
    const k = strength * (1 - d / r) * Math.min(1, 6 / b.K.mass);
    if (dir) b.vel.addScaledVector(dir, k); else if (d > 1e-3) b.vel.x += (dx / d) * k, b.vel.z += (dz / d) * k;
    b.vel.y += k * 0.35; b.w.add(_v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k * 3));
    b.awake = true;
  }
}

/** a vehicle (an oriented box: centre pos, unit forward fwd, half width / half length) drives through: anything it
    overlaps is shoved out and, in front, flung ahead at the vehicle's speed. Returns how many things it touched. */
const _f2 = new V3();
export function ram(pos, fwd, hw, hl, speed, hard = 1.2) {
  if (!built) return 0;
  let n = 0;
  for (const b of bodies) {
    if (b.broken) continue;
    const dx = b.pos.x - pos.x, dz = b.pos.z - pos.z;
    if (Math.abs(dx) > hl + 1.5 || Math.abs(dz) > hl + 1.5) continue;
    const sup = support(b);
    if (b.pos.y - sup > pos.y + 1.3 || b.pos.y + sup < pos.y + 0.05) continue;
    const r = reach(b), a = dx * fwd.x + dz * fwd.z, l = dx * -fwd.z + dz * fwd.x;
    const pa = hl + r - Math.abs(a), pl = hw + r - Math.abs(l);
    if (pa <= 0 || pl <= 0) continue;
    n++;
    _f2.set(-fwd.z, 0, fwd.x);   // right
    if (a > 0 && pa < pl + 0.4) {   // the bumper
      b.pos.addScaledVector(fwd, pa);
      const rel = speed - b.vel.dot(fwd);
      if (rel > 0) {
        b.vel.addScaledVector(fwd, rel * 1.1).addScaledVector(_f2, Math.sign(l || 1) * rel * 0.25);
        if (b.K.mass < 4) b.vel.y += Math.min(4.5, rel * 0.45);
        b.w.add(_v.set(-fwd.z, 0, fwd.x).multiplyScalar(-rel * (b.K.mass < 4 ? 3 : 1.2) / Math.max(0.3, sup)));
        impact(b, rel * hard, b.pos);
      }
    } else b.pos.addScaledVector(_f2, Math.sign(l || 1) * pl);   // brushed aside by the flank
    b.awake = true; b.still = 0;
  }
  return n;
}
/** is something loose standing in the box ahead of a vehicle? (for drivers to brake / steer) returns its lateral offset */
export function blocking(pos, fwd, hw, ahead) {
  if (!built) return null;
  let best = null;
  for (const b of bodies) {
    if (b.broken) continue;
    const dx = b.pos.x - pos.x, dz = b.pos.z - pos.z;
    if (Math.abs(dx) > ahead + 2 || Math.abs(dz) > ahead + 2) continue;
    const a = dx * fwd.x + dz * fwd.z, l = dx * -fwd.z + dz * fwd.x, r = reach(b);
    if (a > 0 && a < ahead && Math.abs(l) < hw + r + 0.25 && (!best || a < best.a)) best = { a, l, r };
  }
  return best;
}

/* ---------------- step ---------------- */
const last = new V3(), pv = new V3();
let hadLast = false;
/** move everything one frame; who = { p: player position, riding, on } (on = the player is free to bump things).
    Returns the hardest bump the player gave something this frame: { speed, mass } or null. */
export function updatePhysics(dt, frozen, who, cam) {
  if (!built) { if (!who) return null; build(); }
  listener = cam || who.p;
  if (frozen || dt <= 0) return null;
  // the player's velocity from its movement (teleports ignored)
  if (hadLast) { pv.subVectors(who.p, last).divideScalar(dt); if (pv.length() > 30) pv.set(0, 0, 0); } else pv.set(0, 0, 0);
  last.copy(who.p); hadLast = true;
  let bump = null;
  const steps = dt > 0.022 ? 2 : 1, h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (const b of bodies) if (!b.broken) b.hitCd = Math.max(0, b.hitCd - h);
    if (who.on) bump = touchPlayer(who, h) || bump;
    collideBodies();
    for (const b of bodies) if (b.awake && !b.broken) integrate(b, h, who.p);
  }
  // respawn what broke or wandered off, once the player is far away
  for (const b of bodies) {
    const far = Math.hypot(b.pos.x - who.p.x, b.pos.z - who.p.z) > 40 && Math.hypot(b.home.x - who.p.x, b.home.z - who.p.z) > 40;
    if (b.broken) { b.back -= dt; if (b.back <= 0 && far) placeHome(b); continue; }
    if (Math.hypot(b.pos.x - b.home.x, b.pos.z - b.home.z) > 1.2 || b.pos.y < -0.5) { b.away += dt; if (b.away > 60 && far && !b.awake) placeHome(b); } else b.away = 0;
  }
  updateFx(dt);
  return bump;
}

function touchPlayer(who, h) {
  const p = who.p, pr = who.riding ? 0.62 : 0.4, M = who.riding ? 150 : 70;
  let hit = null;
  for (const b of bodies) {
    if (b.broken) continue;
    const dx = b.pos.x - p.x, dz = b.pos.z - p.z;
    if (Math.abs(dx) > 2 || Math.abs(dz) > 2) continue;
    const sup = support(b), bot = b.pos.y - sup, top = b.pos.y + sup;
    if (top < p.y + 0.06 || bot > p.y + 1.6) continue;   // stepped over it / it is overhead
    const d = Math.hypot(dx, dz), min = pr + reach(b);
    if (d >= min || d < 1e-4) continue;
    _n.set(dx / d, 0, dz / d);
    const over = min - d, m = b.K.mass, share = M / (M + m);
    // positional: the light thing gives way, the heavy thing holds the player back
    b.pos.addScaledVector(_n, over * share);
    p.x -= _n.x * over * (1 - share); p.z -= _n.z * over * (1 - share);
    const vrel = pv.dot(_n) - b.vel.dot(_n);
    if (vrel > 0.05) {
      const e = vrel > 3 ? 0.35 : 0.1;
      const j = ((1 + e) * vrel) / (1 / m + 1 / M);
      b.vel.addScaledVector(_n, j / m);
      // a foot or a front wheel strikes low: the thing tips away from the push and light things get lifted
      const hy = (who.riding ? 0.35 : 0.3) + p.y - b.pos.y;
      _r.set(-_n.x * reach(b), hy, -_n.z * reach(b));
      b.w.add(_v.crossVectors(_r, _n).multiplyScalar((j / m) * (m < 3 ? 3.2 : 1.6) / Math.max(0.3, sup + reach(b))));
      if (m < 3 && vrel > 2.5) b.vel.y += Math.min(4, vrel * 0.35);
      impact(b, vrel * Math.sqrt(M / (M + m)) * (who.riding ? 1.2 : 0.55), b.pos);   // a wheel hits hard, a shin is soft
      if (!hit || vrel * m > hit.speed * hit.mass) hit = { speed: vrel, mass: m, kind: b.kind };
    }
    b.awake = true; b.still = 0;
  }
  return hit;
}

function collideBodies() {
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]; if (a.broken) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]; if (b.broken || (!a.awake && !b.awake)) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
      if (Math.abs(dx) > 1.4 || Math.abs(dz) > 1.4) continue;
      const sa = support(a), sb = support(b);
      const ra = reach(a), rb = reach(b), d = Math.hypot(dx, dz), min = (ra + rb) * 0.92;
      if (d >= min) continue;
      // one resting on the other is handled as ground (stacking), not as a side push
      if (a.pos.y - sa > b.pos.y + sb - 0.06 || b.pos.y - sb > a.pos.y + sa - 0.06) continue;
      const n = d > 1e-4 ? _n.set(dx / d, 0, dz / d) : _n.set(1, 0, 0);
      const ia = 1 / a.K.mass, ib = 1 / b.K.mass, over = min - d;
      a.pos.addScaledVector(n, -over * ia / (ia + ib)); b.pos.addScaledVector(n, over * ib / (ia + ib));
      const vr = _v.subVectors(b.vel, a.vel).dot(n);
      if (vr < 0) {
        const e = Math.min(a.K.rest, b.K.rest), J = (-(1 + e) * vr) / (ia + ib);
        a.vel.addScaledVector(n, -J * ia); b.vel.addScaledVector(n, J * ib);
        a.w.y += (Math.random() - 0.5) * J * ia * 2; b.w.y += (Math.random() - 0.5) * J * ib * 2;
        impact(a, -vr, a.pos); impact(b, -vr, b.pos);
      }
      a.awake = b.awake = true;
    }
  }
}

/** the floor under b: the ground, or the top of something it sits on */
function floorUnder(b, sup) {
  let f = ground(b.pos.x, b.pos.z, b.pos.y - sup + 0.4), on = null;
  for (const o of bodies) {
    if (o === b || o.broken) continue;
    const dx = o.pos.x - b.pos.x, dz = o.pos.z - b.pos.z;
    if (dx * dx + dz * dz > (reach(o) * 0.8) ** 2) continue;
    const top = o.pos.y + support(o);
    if (top <= b.pos.y - sup + 0.12 && top > f) { f = top; on = o; }
  }
  return [f, on];
}

function integrate(b, h, pp) {
  const K = b.K;
  b.vel.y -= 9.8 * h;
  b.pos.addScaledVector(b.vel, h);
  // turn by the angular velocity
  const wl = b.w.length();
  if (wl > 1e-5) { _q.setFromAxisAngle(_v.copy(b.w).divideScalar(wl), wl * h); b.q.premultiply(_q).normalize(); }
  // ground / whatever is underneath
  const sup = support(b), [floor, under] = floorUnder(b, sup);
  b.contact = b.pos.y - sup <= floor + 0.004;
  if (b.contact) {
    const vn = b.vel.y - (under ? under.vel.y : 0);
    b.pos.y = floor + sup;
    if (vn < 0) {
      impact(b, -vn + (wl > 3 ? wl * sup * 0.4 : 0), b.pos);
      b.vel.y = -vn > 1.2 ? -vn * K.rest : 0;
      if (under) { under.vel.y += vn * K.mass / (K.mass + under.K.mass) * 0.5; under.awake = true; }
    }
    // friction: lying cylinders roll (little grip), everything else slides
    const vx = b.vel.x - (under ? under.vel.x : 0), vz = b.vel.z - (under ? under.vel.z : 0), vh = Math.hypot(vx, vz);
    const roll = lying(b);
    const mu = roll ? K.roll : K.mu;
    if (vh > 1e-4) { const k = Math.max(0, vh - mu * 9.8 * h) / vh; b.vel.x = (under ? under.vel.x : 0) + vx * k; b.vel.z = (under ? under.vel.z : 0) + vz * k; }
    if (roll) {   // spin about the lying axis to match the rolling speed
      const A = axes(b)[1];
      _v.set(-b.vel.z, 0, b.vel.x).divideScalar(K.cyl.a);   // ω for rolling without slipping
      const along = _w.copy(A).multiplyScalar(_v.dot(A));
      b.w.lerp(along, Math.min(1, h * 12));
    } else b.w.multiplyScalar(Math.exp(-h * 5));
    // settle onto a face: torque toward the resting orientation
    const [ax, want] = restAxis(b);
    _q2.setFromUnitVectors(ax, want);
    const ang = 2 * Math.acos(clamp(_q2.w, -1, 1));
    if (ang > 1e-3) { _v.set(_q2.x, _q2.y, _q2.z).normalize(); b.w.addScaledVector(_v, ang * 55 * h); }
    b.w.multiplyScalar(Math.exp(-h * 4));
    // things left on a slope slide a little, then hold
  } else b.w.multiplyScalar(Math.exp(-h * 0.3));
  // walls: the world's colliders and solid boxes
  const r = reach(b), bot = b.pos.y - sup;
  _v.copy(b.pos);
  for (const c of colliders) {
    const dx = _v.x - c.x, dz = _v.z - c.z;
    if (Math.abs(dx) > c.r + r || Math.abs(dz) > c.r + r) continue;
    if (c.h !== undefined && bot > c.h - 0.1) continue;
    const d = Math.hypot(dx, dz), min = c.r + r;
    if (d < min && d > 1e-4) { _v.x = c.x + (dx / d) * min; _v.z = c.z + (dz / d) * min; }
  }
  resolveSolids(_v, r, bot);
  const mx = _v.x - b.pos.x, mz = _v.z - b.pos.z, ml = Math.hypot(mx, mz);
  if (ml > 1e-5) {
    _n.set(mx / ml, 0, mz / ml);
    const vn = b.vel.dot(_n);
    if (vn < 0) { impact(b, -vn, b.pos); b.vel.addScaledVector(_n, -(1 + K.rest) * vn); b.w.y += vn * 0.8; }
    b.pos.x = _v.x; b.pos.z = _v.z;
  }
  // water: things float a bit and drift, heavy ones sink to the sand
  if (b.pos.y < 0.05 && H(b.pos.x, b.pos.z) < 0) { b.vel.multiplyScalar(Math.exp(-h * 2)); if (K.mass < 5) b.vel.y += (9.8 + 4) * h * clamp(0.05 - (b.pos.y - sup * 0.3), 0, 1) * 6; }
  // sleep
  const still = b.contact && b.vel.lengthSq() < 0.004 && b.w.lengthSq() < 0.02;
  b.still = still ? b.still + h : 0;
  if (b.still > 0.6) {
    const [ax, want] = restAxis(b);
    _q2.setFromUnitVectors(ax, want); b.q.premultiply(_q2);
    b.pos.y = floorUnder(b, support(b))[0] + support(b);
    b.vel.set(0, 0, 0); b.w.set(0, 0, 0); b.awake = false;
  }
  writeMatrix(b);
}

/** debug / tests: the bodies */
export const PHYS = { bodies, KINDS, impulseAt, ram, blocking };
