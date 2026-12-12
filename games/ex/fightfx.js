/* Fight effects: strike trails that follow a fist or foot, spark and dust particles, impact flashes.
   Everything is pooled (2 trails per fighter, one Points cloud for sparks, one for dust, 6 flash sprites),
   so a busy exchange costs the same few draw calls as a quiet one. */
import { THREE, scene } from "./core.js";

const V3 = THREE.Vector3;
const _a = new V3(), _b = new V3();

/* ---------------- trails ---------------- */
const N = 16;   // samples per trail
const LIFE = 0.2;
function makeTrail() {
  const pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 4), idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("color", new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
  m.frustumCulled = false; m.renderOrder = 15; m.userData.noCut = true; m.visible = false;
  scene.add(m);
  return { m, s: [], color: new THREE.Color(), on: false };
}
/** the joint and the tip (fist / toes) of a limb, in world space */
export function limbEnds(rig, limb, base, tip) {
  const hand = limb === "handR" || limb === "handL";
  const j = hand ? (limb === "handR" ? rig.elbowR : rig.elbowL) : (limb === "footR" ? rig.kneeR : rig.kneeL);
  j.getWorldPosition(base);
  tip.set(0, hand ? -0.42 : -0.45, hand ? 0 : 0.12); j.localToWorld(tip);
  return tip;
}
export function trailUpdate(t, rig, limb, active, now) {
  if (active) {
    limbEnds(rig, limb, _a, _b);
    _a.lerp(_b, 0.3);   // the band covers the outer part of the forearm / shin
    t.s.unshift({ a: _a.clone(), b: _b.clone(), t: now });
    if (t.s.length > N) t.s.length = N;
  }
  while (t.s.length && now - t.s[t.s.length - 1].t > LIFE) t.s.pop();
  const n = t.s.length;
  t.m.visible = n >= 2;
  if (n < 2) return;
  const pos = t.m.geometry.attributes.position.array, col = t.m.geometry.attributes.color.array, c = t.color;
  for (let i = 0; i < N; i++) {
    const s = t.s[Math.min(i, n - 1)], k = i < n ? Math.max(0, 1 - (now - s.t) / LIFE) * (1 - i / N) : 0;
    pos.set([s.a.x, s.a.y, s.a.z], i * 6); pos.set([s.b.x, s.b.y, s.b.z], i * 6 + 3);
    col.set([c.r, c.g, c.b, k * 0.1], i * 8); col.set([c.r * 1.3, c.g * 1.3, c.b * 1.3, Math.min(1, k * 1.2)], i * 8 + 4);
  }
  t.m.geometry.attributes.position.needsUpdate = true; t.m.geometry.attributes.color.needsUpdate = true;
}

/* ---------------- particles ---------------- */
const VS = `attribute float size; attribute vec4 rgba; varying vec4 vC;
  void main(){ vC = rgba; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * 520.0 / -mv.z; gl_Position = projectionMatrix * mv; }`;
const FS_SPARK = `varying vec4 vC; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); if (d > 0.5) discard;
  gl_FragColor = vec4(vC.rgb * (1.4 - d * 1.6), vC.a * smoothstep(0.5, 0.0, d)); }`;
const FS_DUST = `varying vec4 vC; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); if (d > 0.5) discard;
  gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.5, 0.1, d)); }`;
function cloud(n, fs, blending) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), rgba = new Float32Array(n * 4), size = new Float32Array(n);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("rgba", new THREE.BufferAttribute(rgba, 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("size", new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, transparent: true, depthWrite: false, blending }));
  m.frustumCulled = false; m.renderOrder = 16; m.userData.noCut = true; m.visible = false;
  scene.add(m);
  const P = []; for (let i = 0; i < n; i++) P.push({ life: 0, max: 1, p: new V3(), v: new V3(), c: new THREE.Color(), s0: 0.1, s1: 0.1, a: 1, grav: 0, drag: 0 });
  return { m, P, i: 0 };
}
let SP = null, DU = null, FL = null, flashTex = null;
const trails = [];
function init() {
  if (SP) return;
  SP = cloud(180, FS_SPARK, THREE.AdditiveBlending);
  DU = cloud(90, FS_DUST, THREE.NormalBlending);
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,240,200,.9)"); gr.addColorStop(1, "rgba(255,200,120,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  x.globalCompositeOperation = "lighter"; x.fillStyle = "rgba(255,255,255,.9)";
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, l = i % 2 ? 40 : 62; x.beginPath(); x.moveTo(64 + Math.cos(a - 0.12) * 10, 64 + Math.sin(a - 0.12) * 10); x.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); x.lineTo(64 + Math.cos(a + 0.12) * 10, 64 + Math.sin(a + 0.12) * 10); x.fill(); }
  flashTex = new THREE.CanvasTexture(c); flashTex.colorSpace = THREE.SRGBColorSpace;
  FL = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.renderOrder = 18; s.visible = false; s.userData.noCut = true; scene.add(s); FL.push({ s, life: 0, max: 0.15, size: 1 });
  }
  for (let i = 0; i < 4; i++) trails.push(makeTrail());
}
function emit(C, o) {
  const q = C.P[C.i]; C.i = (C.i + 1) % C.P.length;
  q.life = q.max = o.life; q.p.copy(o.p); q.v.copy(o.v); q.c.set(o.c); q.s0 = o.s0; q.s1 = o.s1 ?? o.s0; q.a = o.a ?? 1; q.grav = o.grav ?? 0; q.drag = o.drag ?? 0;
  C.m.visible = true;
}
const rnd = (a, b) => a + Math.random() * (b - a);
function flash(p, size, color = 0xffffff, life = 0.15) {
  const f = FL.reduce((a, b) => (a.life < b.life ? a : b));
  f.s.position.copy(p); f.s.material.color.set(color); f.size = size; f.life = f.max = life; f.s.visible = true;
}
/** sparks at p flying away from the attacker (dir = unit lane direction toward the target) */
export function burst(kind, p, dir) {
  init();
  const big = kind === "big" || kind === "super";
  if (kind === "hit" || big) {
    const n = big ? 30 : 16, cols = kind === "super" ? [0xffd23f, 0xff6a00, 0xffffff] : [0xfff2b0, 0xffb347, 0xffffff];
    for (let i = 0; i < n; i++) {
      const sp = rnd(2.5, big ? 8 : 6);
      _a.set(dir.x * rnd(0.4, 1.2) + rnd(-0.7, 0.7), rnd(-0.3, 1.1), dir.z * rnd(0.4, 1.2) + rnd(-0.7, 0.7)).normalize().multiplyScalar(sp);
      emit(SP, { p, v: _a, c: cols[i % 3], life: rnd(0.18, big ? 0.5 : 0.35), s0: rnd(0.05, big ? 0.13 : 0.09), s1: 0.01, grav: 9, drag: 2.5 });
    }
    flash(p, big ? 1.9 : 1.1, kind === "super" ? 0xffc04a : 0xffffff, big ? 0.2 : 0.13);
  } else if (kind === "block" || kind === "parry") {
    const n = kind === "parry" ? 22 : 12, cols = kind === "parry" ? [0xfff1a0, 0xffd23f, 0xffffff] : [0x9fe8ff, 0x4fb4ff, 0xffffff];
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(2, kind === "parry" ? 6 : 4);
      _a.set(-dir.x * 0.6 + Math.cos(a) * 0.8 * Math.abs(dir.z) , Math.sin(a), -dir.z * 0.6 + Math.cos(a) * 0.8 * Math.abs(dir.x)).normalize().multiplyScalar(sp);
      emit(SP, { p, v: _a, c: cols[i % 3], life: rnd(0.15, 0.3), s0: rnd(0.04, 0.08), s1: 0.01, grav: 3, drag: 4 });
    }
    flash(p, kind === "parry" ? 1.6 : 0.9, kind === "parry" ? 0xffe27a : 0x8fd8ff, 0.14);
  }
}
/** dust at ground point p: "fall" (someone hits the floor), "land", "skid" */
export function dust(kind, p, dir) {
  init();
  const n = kind === "fall" ? 18 : kind === "land" ? 7 : 5;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), sp = kind === "fall" ? rnd(0.8, 2.2) : rnd(0.4, 1.1);
    _a.set(Math.cos(a) * sp, rnd(0.2, kind === "fall" ? 1.1 : 0.5), Math.sin(a) * sp);
    if (dir && kind === "skid") _a.addScaledVector(dir, -1.5);
    _b.copy(p).add(new V3(Math.cos(a) * 0.25, 0.08, Math.sin(a) * 0.25));
    const tone = [0xc9b08a, 0xb59a74, 0xd8c6a6][i % 3];
    emit(DU, { p: _b, v: _a, c: tone, life: rnd(0.6, kind === "fall" ? 1.2 : 0.8), s0: rnd(0.18, 0.3), s1: kind === "fall" ? rnd(0.7, 1.1) : 0.5, a: kind === "fall" ? 0.55 : 0.4, grav: -0.3, drag: 2.2 });
  }
}
/** the trail object used for fighter slot i (0..3) */
export function trail(i, color) { init(); const t = trails[i]; if (color != null) t.color.set(color); return t; }

function stepCloud(C, dt) {
  if (!C.m.visible) return;
  const pos = C.m.geometry.attributes.position.array, rgba = C.m.geometry.attributes.rgba.array, size = C.m.geometry.attributes.size.array;
  let alive = 0;
  C.P.forEach((q, i) => {
    if (q.life > 0) {
      q.life -= dt; alive++;
      q.v.y -= q.grav * dt; q.v.multiplyScalar(Math.max(0, 1 - q.drag * dt)); q.p.addScaledVector(q.v, dt);
      const k = Math.max(0, q.life / q.max);
      pos[i * 3] = q.p.x; pos[i * 3 + 1] = q.p.y; pos[i * 3 + 2] = q.p.z;
      rgba[i * 4] = q.c.r; rgba[i * 4 + 1] = q.c.g; rgba[i * 4 + 2] = q.c.b; rgba[i * 4 + 3] = q.a * Math.min(1, k * 2.5);
      size[i] = q.s1 + (q.s0 - q.s1) * k;
    } else { rgba[i * 4 + 3] = 0; size[i] = 0; }
  });
  C.m.geometry.attributes.position.needsUpdate = true; C.m.geometry.attributes.rgba.needsUpdate = true; C.m.geometry.attributes.size.needsUpdate = true;
  if (!alive) C.m.visible = false;
}
export function updateFx(dt) {
  if (!SP) return;
  stepCloud(SP, dt); stepCloud(DU, dt);
  for (const f of FL) {
    if (f.life <= 0) continue;
    f.life -= dt; const k = Math.max(0, f.life / f.max);
    f.s.scale.setScalar(f.size * (1.25 - k * 0.6)); f.s.material.opacity = k; f.s.material.rotation += dt * 3;
    if (f.life <= 0) f.s.visible = false;
  }
}
export function clearFx() {
  if (!SP) return;
  for (const C of [SP, DU]) { for (const q of C.P) q.life = 0; C.m.visible = false; }
  for (const f of FL) { f.life = 0; f.s.visible = false; }
  for (const t of trails) { t.s.length = 0; t.m.visible = false; }
}
