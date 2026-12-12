/* World dressing: vegetation, landmarks, village, bridge, cave, sky life */
import {
  THREE, scene, rnd, rand, smooth, lerp, fbm, mat, add, canvasTex, beamGeo, softTex, colliders, shadeSpots, LOW,
} from "./core.js";
import { H, PLACES, STREAM, TRAILS, ROADS, BRIDGE, PLATFORMS, coastDist, polyDist, roadEdge, ROAD_HALF, SIDEWALK, LOT_DEPTH } from "./terrain.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as A from "./arch.js";
import { bakeSolids, addSolid } from "./solids.js";
const CHILD0 = scene.children.length;

const P = PLACES;
const O = new THREE.Object3D();
const near = (x, z, list, r) => list.some((p) => Math.hypot(p.x - x, p.z - z) < r);
// the town streets (5+) are measured from their sidewalk's outer edge, so nothing grows on the asphalt or the sidewalk
const trailDist = (x, z) => Math.min(...TRAILS.map((t) => polyDist(x, z, t, 4)), ...ROADS.map((r, i) => i < 5 ? polyDist(x, z, r, 4) : Math.max(0, polyDist(x, z, r, 12) - ROAD_HALF[i] - SIDEWALK[i])));
function circleCollider(x, z, r, h) { colliders.push(h ? { x, z, r, h } : { x, z, r }); }
function boxCollider(x, z, w, d, rot = 0) {   // footprint approximated by a row of circles
  const long = Math.max(w, d), short = Math.min(w, d), along = w >= d ? 0 : Math.PI / 2;
  const n = Math.max(1, Math.round(long / short)), step = long / n;
  for (let i = 0; i < n; i++) {
    const o = -long / 2 + step * (i + 0.5);
    colliders.push({ x: x + Math.cos(rot + along) * o, z: z - Math.sin(rot + along) * o, r: short / 2 + 0.15 });
  }
}
function signTex(text, bg = "#b5532f", fg = "#fff", w = 512, h = 96) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg; g.font = `800 ${h * 0.46}px Manrope, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, w / 2, h / 2 + 3);
  });
}
const signs = [];
function sign(parent, text, x, y, z, w = 4, h = 0.75, bg, fg) {
  const m = add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTex(text, bg, fg), roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0, emissiveMap: null }), x, y, z, { cast: false });
  m.material.emissiveMap = m.material.map;
  signs.push(m.material);
  return m;
}

/* ---------- shared materials ---------- */
export const windowMat = new THREE.MeshStandardMaterial({ color: 0x2b3d4a, roughness: 0.2, metalness: 0.3, emissive: 0xffc56b, emissiveIntensity: 0 });
const wood = mat(0x7a5530), darkWood = mat(0x4a321e), stoneM = mat(0xd9cfbd), whiteStone = mat(0xf6f4ee, { roughness: 0.55 });
const roofRed = mat(0xb8432b), tin = A.M.tin(0x7fa6b8), thatch = mat(0xc9a465);
const brickTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = "#6e3520"; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 16; r++) for (let c = -1; c < 5; c++) {
    const s = 0.8 + rnd() * 0.35;
    g.fillStyle = `rgb(${Math.round(176 * s)},${Math.round(88 * s)},${Math.round(54 * s)})`;
    g.fillRect(c * 32 + (r % 2) * 16 + 1, r * 8 + 1, 30, 6);
  }
});
brickTex.repeat.set(1.5, 1.5);
const brick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.92 });
const brickDark = new THREE.MeshStandardMaterial({ map: brickTex, color: 0xa07a6a, roughness: 0.95 });

const gold_ = () => A.M.flat(0xd9a93a, { metalness: 0.5, roughness: 0.4 });
const NIGHTLIGHTS = {
  hour: 12, lights: [],
  lantern: new THREE.MeshStandardMaterial({ color: 0xc8241c, emissive: 0xff2a0a, emissiveIntensity: 0.25, roughness: 0.5 }),
  lotus: new THREE.MeshStandardMaterial({ color: 0xf2e9dc, emissive: 0xffd2a0, emissiveIntensity: 0, roughness: 0.6 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffa040, emissiveIntensity: 0 }),
};
export { NIGHTLIGHTS };
function nightLight(parent, color, dist, x, y, z, k) {   // one warm light per landmark, none on weak devices
  if (LOW) return;
  const L = new THREE.PointLight(color, 0, dist, 1.4); L.position.set(x, y, z); parent.add(L); NIGHTLIGHTS.lights.push([L, k]);
}
/* ---------- generic house ---------- */
function gableGeo(w, d, rh) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.35, 0), new THREE.Vector2(w / 2 + 0.35, 0), new THREE.Vector2(0, rh)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: d + 0.7, bevelEnabled: false });
  g.translate(0, 0, -(d + 0.7) / 2);
  return g;
}
function house({ x, z, w, d, h, wall, roof = "tile", roofColor = 0xffffff, sign: sg, signBg, floors = 1, rot = 0, balcony = floors > 1 }) {
  const g = new THREE.Group(), B = A.builder();
  const base = Math.min(H(x - w / 2, z - d / 2), H(x + w / 2, z - d / 2), H(x - w / 2, z + d / 2), H(x + w / 2, z + d / 2), H(x, z));
  const wm = A.M.wall(wall), trim = A.M.flat(0xf4efe4);
  B.box(stoneM, w + 0.4, 1.4, d + 0.4, 0, -0.5, 0);                    // plinth
  B.box(A.M.flat(0x8c8273), w + 0.06, 0.45, d + 0.06, 0, 0.42, 0);      // darker skirting
  B.box(wm, w, h, d, 0, h / 2 + 0.2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(trim, 0.22, h, 0.22, sx * (w / 2 - 0.05), h / 2 + 0.2, sz * (d / 2 - 0.05));   // corner pilasters
  const fh = h / floors;
  for (let f = 0; f < floors; f++) {
    const fy = 0.2 + fh * f;
    if (f === 0) {
      A.doorAt(B, 0, 0.2, d / 2, 1.3, 2.2);
      if (w > 5.5) for (const sd of [-1, 1]) A.windowAt(B, sd * w * 0.3, fy + 1.45, d / 2, 1.1, 1.1);
    } else {
      if (balcony) { A.balconyAt(B, 0, fy, d / 2, w * 0.78); A.doorAt(B, 0, fy + 0.07, d / 2, 1.2, 2.1); for (const sd of [-1, 1]) A.windowAt(B, sd * w * 0.3, fy + fh * 0.52, d / 2, 1, 1.15, { shutters: false }); }
      else for (const sd of [-1, 1]) A.windowAt(B, sd * w * 0.25, fy + fh * 0.52, d / 2, 1.1, 1.2);
      B.box(trim, w + 0.3, 0.18, d + 0.3, 0, fy, 0);                    // floor band
    }
    for (const sd of [-1, 1]) A.windowAt(B, sd * w / 2, fy + (f ? fh * 0.52 : 1.45), 0, 0.9, 1, { ry: sd * Math.PI / 2 });
    A.windowAt(B, w * 0.2, fy + (f ? fh * 0.52 : 1.45), -d / 2, 0.9, 1, { ry: Math.PI, shutters: false });
  }
  if (roof === "tile") A.tileRoof(B, w, d, Math.min(2.4, d * 0.42), h + 0.2, { wall: wm, color: roofColor });
  else if (roof === "flat") A.flatRoof(B, w, d, h + 0.2, wm);
  else {   // lean-to tin roof
    B.box(A.M.tin(roofColor === 0xffffff ? 0x7fa6b8 : roofColor), w + 0.7, 0.08, d + 1, 0, h + 0.45, 0, 0, -0.09);
    B.box(trim, w + 0.7, 0.18, 0.08, 0, h + 0.4, d / 2 + 0.5);
  }
  A.acUnit(B, w / 2 + 0.18, Math.min(h - 0.6, 2.6), -d * 0.2, Math.PI / 2);
  B.box(A.M.flat(0x6f7478), 0.08, h, 0.08, -w / 2 - 0.08, h / 2 + 0.2, -d / 2 + 0.3);   // drain pipe
  const body = new THREE.Group(); g.add(body); g.userData.body = body;   // the shell alone, so an AI model can stand in for it and keep the sign
  B.build(body);
  if (sg) {
    if (roof === "tin") sign(g, sg, 0, h + 0.75, d / 2 + 0.55, Math.min(w - 0.4, 5.2), 0.75, signBg);   // on the roof edge, above any awning
    else sign(g, sg, 0, Math.min(h - 0.4, 2.85), d / 2 + 0.1, Math.min(w - 0.4, 5.2), 0.75, signBg);
  }
  g.position.set(x, base, z); g.rotation.y = rot;
  scene.add(g);
  boxCollider(x, z, w + 0.2, d + 0.2, rot);
  shadeSpots.push([x, z, Math.max(w, d) * 0.6]);
  return g;
}
export { house, sign };

/* ============================================================
   VEGETATION (instanced)
   ============================================================ */
const blockers = [P.plaza, P.taphoa, P.quan, P.tro, P.yte, P.vua, P.hill, P.ponagar].map((p) => ({ ...p }));
const blockR = { plaza: 11, taphoa: 7, quan: 9, tro: 7, yte: 7, vua: 8, hill: 12.5, ponagar: 10, buddha: 8 };   // buddha: keep trees off the lotus throne
// the building lots along the town streets: no forest there, the houses (village.js) and gardens fill them
const inLots = (x, z) => ROADS.some((r, i) => i >= 5 && polyDist(x, z, r, 20) < ROAD_HALF[i] + SIDEWALK[i] + LOT_DEPTH);
function freeSpot(x, z, pad = 0) {
  if (trailDist(x, z) < 2.4 + pad || inLots(x, z)) return false;
  if (polyDist(x, z, STREAM, 9) < 4.2) return false;
  if (Object.entries(blockR).some(([k, r]) => Math.hypot(P[k].x - x, P[k].z - z) < r + pad)) return false;
  if (Math.abs(x - P.hill.x) < 4 && z > -6 && z < 27) return false;
  if (x > 48.5 && x < 61.5 && z > 10 && z < 27.5 + pad) return false;   // Po Nagar mandapa pillars (outside the tower ring)
  if (Math.hypot(x - P.paddy.x, z - P.paddy.z) < 19) return false;
  if (Math.hypot(x - P.headland.x, z - P.headland.z) < 13) return false;
  if (Math.hypot(x - P.clearing.x, z - P.clearing.z) < 6) return false;
  if (x > -55 && x < 48 && z > 40 && z < 80 && Math.abs(x) > 0) { /* village core: sparse */ if (rnd() < 0.85) return false; }
  return true;
}

/* --- palms (3 merged variants, instanced) --- */
const frondTex = canvasTex(64, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = "#5f7d32"; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  for (let y = 6; y < h - 4; y += 6) {
    const len = (w / 2 - 2) * Math.sin((y / h) * Math.PI) + 4;
    g.strokeStyle = ["#3e8a33", "#56a040", "#367a2c"][y % 3]; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 - len, y + 10); g.stroke();
    g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + len, y + 10); g.stroke();
  }
});
const frondMat = new THREE.MeshStandardMaterial({ map: frondTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
const trunkMat = mat(0x8a6a45), nutMat = mat(0x6b4a2a);
export const SWAY = { frond: frondMat };
const palmVariants = [0.5, 1.0, 1.6].map((lean, vi) => {
  const h = 6.5 + vi * 0.8, seg = 6, trunk = [], fronds = [], nuts = [];
  let x = 0;
  for (let i = 0; i < seg; i++) {
    const nx = lean * Math.pow((i + 1) / seg, 2);
    trunk.push(beamGeo(new THREE.Vector3(x, (i * h) / seg, 0), new THREE.Vector3(nx, ((i + 1) * h) / seg, 0), 0.32 - i * 0.03, 7));
    x = nx;
  }
  const fg = new THREE.PlaneGeometry(1.8, 4.6, 1, 5).translate(0, 2.3, 0);
  const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) { const y = fp.getY(i); fp.setZ(i, -0.07 * y * y); }
  for (let i = 0; i < 9; i++) {
    const f = fg.clone();
    f.rotateX(1 + ((i * 37) % 10) / 20); f.rotateY((i / 9) * Math.PI * 2); f.translate(x, h, 0);
    fronds.push(f);
  }
  for (let i = 0; i < 4; i++) nuts.push(new THREE.SphereGeometry(0.22, 7, 5).translate(x + Math.cos(i * 1.6) * 0.32, h - 0.3, Math.sin(i * 1.6) * 0.32));
  const tg = mergeGeometries(trunk), fgm = mergeGeometries(fronds), ng = mergeGeometries(nuts);
  fgm.computeVertexNormals();
  return { h, crownX: x, tg, fgm, ng, list: [] };
});
export const palms = [];   // {x, z, y, cx, cy, cz} crown position for falling coconuts
{
  const tryPalm = (x, z) => {
    const y = H(x, z);
    if (y < 0.15 || near(x, z, palms, 3.2) || trailDist(x, z) < 1.8) return false;
    if (roadEdge(x, z)[0] < 1.1) return false;   // never on the asphalt or the kerb side of a sidewalk
    if (Object.entries(blockR).some(([k, r]) => Math.hypot(P[k].x - x, P[k].z - z) < r - 1)) return false;
    if (Math.hypot(x - P.headland.x, z - P.headland.z) < 12) return false;
    const v = Math.floor(rnd() * 3), rot = rnd() * Math.PI * 2, pv = palmVariants[v];
    pv.list.push([x, y, z, rot]);
    palms.push({ x, z, y, cx: x + Math.cos(rot) * pv.crownX, cy: y + pv.h, cz: z - Math.sin(rot) * pv.crownX });
    circleCollider(x, z, 0.4);
    shadeSpots.push([x + Math.cos(rot) * pv.crownX, z - Math.sin(rot) * pv.crownX, 2.8]);
    return true;
  };
  // beach ring
  for (let i = 0; i < (LOW ? 140 : 220); i++) {
    const a = rnd() * Math.PI * 2, r0 = 100 + 7 * Math.sin(3 * a + 0.5) + 4 * Math.sin(5 * a + 2.1) + 2 * Math.sin(11 * a + 0.7);
    const r = r0 - 3 - rnd() * 13;
    tryPalm(Math.cos(a) * r, Math.sin(a) * r);
  }
  // village palms
  // village palms: two by the plaza, the rest in tree pits on the sidewalks, opposite side from the lamps
  [[-8, 52], [8, 52]].forEach(([x, z]) => tryPalm(x, z));
  const pitZ = (ri, x) => { let rz = null, b = 9; for (const p of ROADS[ri]) { const d = Math.abs(p.x - x); if (d < b) { b = d; rz = p.z; } } return rz; };
  for (const [ri, xs] of [[0, [-40, -27, -9, 9, 27, 40]], [2, [-26, -12]], [3, [14, 28]]]) for (const x of xs) {
    const rz = pitZ(ri, x); if (rz !== null) tryPalm(x, rz - (ROAD_HALF[ri] + 1.15));
  }
  [[-3, -2], [2.5, -3], [4, 2], [-4.5, 3]].forEach(([x, z]) => tryPalm(P.islet.x + x, P.islet.z + z));
  for (const pv of palmVariants) {
    if (!pv.list.length) continue;
    const parts = [[pv.tg, trunkMat], [pv.fgm, frondMat], [pv.ng, nutMat]].map(([g, m]) => {
      const im = new THREE.InstancedMesh(g, m, pv.list.length);
      im.castShadow = true; im.receiveShadow = true;
      scene.add(im); return im;
    });
    pv.list.forEach(([x, y, z, rot], i) => {
      O.position.set(x, y - 0.1, z); O.rotation.set(0, rot, 0); O.scale.setScalar(1); O.updateMatrix();
      parts.forEach((im) => im.setMatrixAt(i, O.matrix));
    });
    pv.crowns = parts[1];
  }
}

/* --- broadleaf forest trees + bàng trees --- */
export const trees = [];   // {x, z, y, h, r}
{
  const want = LOW ? 230 : 420;
  for (let tries = 0; tries < 6000 && trees.length < want; tries++) {
    const x = -95 + rnd() * 190, z = -110 + rnd() * 160;
    const dd = coastDist(x, z);
    if (dd < 12) continue;
    const forest = smooth(-20, -45, z);   // dense in the north
    if (rnd() > 0.18 + forest * 0.82) continue;
    if (!freeSpot(x, z) || near(x, z, trees, 3.4)) continue;
    const y = H(x, z);
    if (y < 0.4) continue;
    const s = 0.75 + rnd() * 0.65;
    trees.push({ x, z, y, h: 5.5 * s, r: 2.6 * s, s });
    addSolid(x, z, 0.3 * s, 0.3 * s, 0, y + 5);   // trunk blocks walking (it used to be walk-through)
  }
  const trunkG = new THREE.CylinderGeometry(0.22, 0.36, 1, 6).translate(0, 0.5, 0);
  const blobG = new THREE.IcosahedronGeometry(1, 1);
  const trunks = new THREE.InstancedMesh(trunkG, mat(0x6b4f35), trees.length);
  const blobs = new THREE.InstancedMesh(blobG, mat(0xffffff), trees.length * 3);
  SWAY.blob = blobs.material;
  const col = new THREE.Color(), greens = [0x3f7d34, 0x4e8f3c, 0x5c9a3f, 0x37702e, 0x6b9a3a];
  trees.forEach((t, i) => {
    O.position.set(t.x, t.y - 0.2, t.z); O.rotation.set(0, rnd() * 6, 0); O.scale.set(t.s, t.h * 0.62, t.s); O.updateMatrix();
    trunks.setMatrixAt(i, O.matrix);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + rnd(), off = k ? t.r * 0.45 : 0;
      O.position.set(t.x + Math.cos(a) * off, t.y + t.h * (k ? 0.72 : 0.86), t.z + Math.sin(a) * off);
      O.rotation.set(rnd(), rnd(), rnd());
      const s = t.r * (k ? 0.75 : 1);
      const phuong = i % 9 === 4, sao = i % 7 === 2;   // flame trees (wide, flat, red) and tall dark sao trees, by index so the random stream is unchanged
      if (phuong) O.scale.set(s * 1.25, s * 0.48, s * 1.25); else if (sao) O.scale.set(s * 0.7, s * 1.15, s * 0.7); else O.scale.set(s, s * 0.72, s);
      O.updateMatrix();
      blobs.setMatrixAt(i * 3 + k, O.matrix);
      const hx = phuong ? (k === 1 ? 0x4e8f3c : [0xd8341f, 0xe8522a, 0xc92a1a][k % 3]) : sao ? [0x2c5a26, 0x31632b, 0x274f22][k] : greens[(i + k) % greens.length];
      blobs.setColorAt(i * 3 + k, col.setHex(hx).offsetHSL(0, 0, (rnd() - 0.5) * 0.06));
    }
    circleCollider(t.x, t.z, 0.45 * t.s + 0.1);
    shadeSpots.push([t.x, t.z, t.r * 1.2]);
  });
  trunks.castShadow = blobs.castShadow = true; trunks.receiveShadow = blobs.receiveShadow = true;
  scene.add(trunks, blobs);
}

/* --- bamboo along the stream --- */
{
  const spots = [];
  for (let i = 0; i < STREAM.length; i += 3) {
    const p = STREAM[i], q = STREAM[Math.min(STREAM.length - 1, i + 1)];
    const nx = -(q.z - p.z), nz = q.x - p.x, l = Math.hypot(nx, nz) || 1;
    for (const s of [-1, 1]) {
      const x = p.x + (nx / l) * s * (7 + rnd() * 3), z = p.z + (nz / l) * s * (7 + rnd() * 3);
      if (coastDist(x, z) < 10 || Math.hypot(x - BRIDGE.a.x, z - (BRIDGE.a.z + BRIDGE.b.z) / 2) < 11 || trailDist(x, z) < 2.4) continue;
      if (rnd() < 0.55) spots.push([x, z]);
    }
  }
  const stalk = new THREE.CylinderGeometry(0.07, 0.09, 1, 5).translate(0, 0.5, 0);
  const leaf = new THREE.ConeGeometry(0.9, 2.2, 5).translate(0, -1.1, 0).rotateX(Math.PI);
  const n = spots.length * 7;
  const st = new THREE.InstancedMesh(stalk, mat(0x8fae4a), n), lf = new THREE.InstancedMesh(leaf, mat(0x5e9a3c), n);
  SWAY.leaf = lf.material;
  let k = 0;
  spots.forEach(([x, z]) => {
    const y = H(x, z);
    for (let j = 0; j < 7; j++) {
      const h = 5 + rnd() * 3, ox = (rnd() - 0.5) * 1.2, oz = (rnd() - 0.5) * 1.2, lx = (rnd() - 0.5) * 0.3, lz = (rnd() - 0.5) * 0.3;
      O.position.set(x + ox, y - 0.1, z + oz); O.rotation.set(lx, 0, lz); O.scale.set(1, h, 1); O.updateMatrix(); st.setMatrixAt(k, O.matrix);
      O.position.set(x + ox + lz * -h * 0.9, y + h - 1.4, z + oz + lx * h * 0.9); O.rotation.set(lx, rnd() * 6, lz); O.scale.set(0.8, 1, 0.8); O.updateMatrix(); lf.setMatrixAt(k, O.matrix);
      k++;
    }
    circleCollider(x, z, 0.8);
    shadeSpots.push([x, z, 2.2]);
  });
  st.castShadow = lf.castShadow = true;
  scene.add(st, lf);
}

/* --- bushes, grass, flowers, rice plants, rocks --- */
export const bushSpots = [];
{
  const col = new THREE.Color();
  const bushes = [], tufts = [], flowers = [], rice = [], rocks = [];
  for (let t = 0; t < (LOW ? 9000 : 16000); t++) {
    const x = -110 + rnd() * 220, z = -115 + rnd() * 220, dd = coastDist(x, z);
    if (dd < 6) continue;
    const y = H(x, z), pk = Math.hypot(x - P.paddy.x, z - P.paddy.z);
    if (pk < 19 && dd > 6) {
      const lvl = (y - 0.2) / 1.05, frac = lvl - Math.floor(lvl);
      if (frac < 0.6 && rice.length < (LOW ? 700 : 1400) && trailDist(x, z) > 1.6) rice.push([x, y, z]);
      continue;
    }
    if (!freeSpot(x, z, -1)) continue;
    const pick = rnd();
    if (pick < 0.08 && bushes.length < (LOW ? 140 : 260)) { bushes.push([x, y, z]); }
    else if (pick < 0.2 && flowers.length < (LOW ? 200 : 380)) flowers.push([x, y, z]);
    else if (pick < 0.24 && rocks.length < 90) rocks.push([x, y, z]);
    else if (tufts.length < (LOW ? 900 : 1800)) tufts.push([x, y, z]);
  }
  const im = (geo, m, list, fn, shadow) => {
    const mesh = new THREE.InstancedMesh(geo, m, list.length);
    list.forEach((p, i) => fn(mesh, p, i));
    mesh.castShadow = !!shadow; mesh.receiveShadow = true; scene.add(mesh);
    return mesh;
  };
  im(new THREE.IcosahedronGeometry(0.9, 1), mat(0xffffff), bushes, (m, [x, y, z], i) => {
    const s = 0.7 + rnd() * 0.9; O.position.set(x, y + 0.35 * s, z); O.rotation.set(0, rnd() * 6, 0); O.scale.set(s, s * 0.75, s); O.updateMatrix();
    m.setMatrixAt(i, O.matrix); m.setColorAt(i, col.setHex([0x3f7d34, 0x4e8f3c, 0x5e9b45, 0x6a8f3a][i % 4]));
    bushSpots.push({ x, z, s });
  }, true);
  // every 5th bush is a bougainvillea (hoa giấy): magenta / orange / white clusters over the leaves
  const bloom = bushSpots.filter((b, i) => i % 5 === 2), BG = [0xe0458f, 0xf06fae, 0xff8c42, 0xf4f1ea];
  const bl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ roughness: 0.75 }), bloom.length * 4);
  bloom.forEach((b, j) => { const y = H(b.x, b.z);
    for (let k = 0; k < 4; k++) { const a = j * 1.7 + k * 1.57, r = 0.45 * b.s; O.position.set(b.x + Math.cos(a) * r, y + (0.55 + (k % 2) * 0.22) * b.s, b.z + Math.sin(a) * r); O.rotation.set(a, a * 2, 0); O.scale.setScalar(b.s * (0.8 + (k % 3) * 0.15)); O.updateMatrix();
      bl.setMatrixAt(j * 4 + k, O.matrix); bl.setColorAt(j * 4 + k, col.setHex(BG[(j + (k === 3 ? 1 : 0)) % BG.length])); } });
  bl.receiveShadow = true; scene.add(bl);
  const fc = [0xff6f91, 0xffd166, 0xffffff, 0xc77dff, 0xff8c42];
  im(new THREE.IcosahedronGeometry(0.15, 0), new THREE.MeshStandardMaterial({ roughness: 0.7 }), flowers, (m, [x, y, z], i) => {
    O.position.set(x, y + 0.2, z); O.rotation.set(0, 0, 0); O.scale.setScalar(0.8 + rnd() * 0.6); O.updateMatrix();
    m.setMatrixAt(i, O.matrix); m.setColorAt(i, col.setHex(fc[i % fc.length]));
  });
  im(new THREE.ConeGeometry(0.18, 0.6, 4).translate(0, 0.3, 0), mat(0x6fa24c), tufts, (m, [x, y, z], i) => {
    O.position.set(x, y - 0.02, z); O.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3); O.scale.setScalar(0.7 + rnd() * 0.8); O.updateMatrix();
    m.setMatrixAt(i, O.matrix);
  });
  im(new THREE.ConeGeometry(0.12, 0.75, 3).translate(0, 0.37, 0), mat(0x9ccc3c), rice, (m, [x, y, z], i) => {
    O.position.set(x, y - 0.05, z); O.rotation.set((rnd() - 0.5) * 0.25, rnd() * 6, (rnd() - 0.5) * 0.25); O.scale.set(1, 0.8 + rnd() * 0.5, 1); O.updateMatrix();
    m.setMatrixAt(i, O.matrix);
  });
  im(new THREE.DodecahedronGeometry(0.7, 0), mat(0x8f897e), rocks, (m, [x, y, z], i) => {
    const s = 0.5 + rnd() * 1.1; O.position.set(x, y + 0.1, z); O.rotation.set(rnd(), rnd(), rnd()); O.scale.set(s, s * 0.6, s); O.updateMatrix();
    m.setMatrixAt(i, O.matrix);
    if (s > 1.1) circleCollider(x, z, 0.6 * s, y + 0.5 * s);
  }, true);
}

/* ============================================================
   LANDMARKS
   ============================================================ */
/* Landmarks that already exist in the world: an AI model of one of them takes its slot (see landmark.js) */
export const LANDMARK_SLOTS = {};

/* --- Long Sơn: stairway, gate, hall, burner, Buddha --- */
export const burner = { x: P.burner.x, z: P.burner.z, y: 14, sticks: null };
{
  const top = 14;
  // stairs (visual steps following the ramp) + balustrades
  const steps = [];
  for (let z = -4; z <= 24; z += 0.7) {
    const y = H(P.hill.x, z);
    steps.push(new THREE.BoxGeometry(4.4, 0.5, 0.72).translate(P.hill.x, y - 0.2, z));
  }
  add(scene, mergeGeometries(steps), stoneM);
  {
    const B = A.builder(), ws = A.M.flat(0xf3efe6), lotus = A.M.flat(0xf6d9c8), rails = [];
    for (const s of [-1, 1]) {
      const bx = P.hill.x + s * 2.4;
      for (let z = -3; z < 24; z += 2) {
        const y0 = H(bx, z), y1 = H(bx, z + 2);
        rails.push(beamGeo(new THREE.Vector3(bx, y0 + 0.95, z), new THREE.Vector3(bx, y1 + 0.95, z + 2), 0.1, 6));
        rails.push(beamGeo(new THREE.Vector3(bx, y0 + 0.2, z), new THREE.Vector3(bx, y1 + 0.2, z + 2), 0.09, 4));
        // square post with a lotus-bud cap
        B.box(ws, 0.34, 1.15, 0.34, bx, y0 + 0.55, z); B.box(ws, 0.44, 0.1, 0.44, bx, y0 + 1.15, z);
        B.geo(lotus, new THREE.SphereGeometry(0.17, 8, 6).scale(1, 1.4, 1).translate(bx, y0 + 1.38, z));
        for (let k = 1; k < 4; k++) {   // vase-shaped balusters
          const zz = z + k * 0.5, yy = H(bx, zz);
          B.cyl(ws, 0.05, 0.08, 0.7, bx, yy + 0.57, zz, 6); B.sphere(ws, 0.08, bx, yy + 0.45, zz);
        }
        colliders.push({ x: P.hill.x + s * 2.55, z, r: 0.35 }, { x: P.hill.x + s * 2.55, z: z + 1, r: 0.35 });
      }
      // rắn thần (naga) guarding the bottom of each balustrade: body rising from the rail, a fan of seven heads
      const nz = 24.3, ny = H(bx, nz), jade = A.M.flat(0x3d8f6e), scale = A.M.flat(0xd9b44a, { metalness: 0.4, roughness: 0.45 });
      const body = new THREE.CatmullRomCurve3([[bx, ny + 0.95, nz - 2], [bx, ny + 0.75, nz - 0.6], [bx, ny + 0.9, nz + 0.3], [bx, ny + 1.6, nz + 0.6], [bx, ny + 2.1, nz + 0.4]].map((q) => new THREE.Vector3(...q)));
      B.geo(jade, new THREE.TubeGeometry(body, 20, 0.2, 8, false));
      for (let h = -3; h <= 3; h++) {
        const a = h * 0.32, hx = bx + Math.sin(a) * 0.55 * 1, hy = ny + 2.2 + Math.cos(a) * 0.55 - 0.3;
        B.geo(jade, new THREE.SphereGeometry(0.15, 8, 6).scale(1, 1.1, 1.5).translate(hx, hy, nz + 0.55));
        B.geo(scale, new THREE.ConeGeometry(0.06, 0.2, 5).rotateX(Math.PI / 2).translate(hx, hy + 0.05, nz + 0.78));
      }
      B.geo(scale, new THREE.CylinderGeometry(0.62, 0.62, 0.08, 16, 1, false, -1.1, 2.2).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(bx, ny + 2.0, nz + 0.4));
      B.box(ws, 0.7, 0.5, 0.9, bx, ny + 0.25, nz);
      colliders.push({ x: bx, z: nz, r: 0.5 });
    }
    add(scene, mergeGeometries(rails), whiteStone);
    B.build(scene);
  }
  // tam quan gate at the foot: three bays, curved roofs, the centre one higher
  {
    const g = new THREE.Group(), y = H(P.hill.x, 25.5), B = A.builder();
    const ochre = A.M.wall(0xe8c46a), red = A.M.flat(0xa3241a), cap = A.M.flat(0xf4efe4);
    for (const px of [-1.7, 1.7, -4.7, 4.7]) {
      const ph = Math.abs(px) < 2 ? 4.4 : 3.3;
      B.box(cap, 0.95, 0.35, 0.95, px, 0.18, 0); B.box(ochre, 0.7, ph, 0.7, px, ph / 2 + 0.3, 0); B.box(cap, 0.9, 0.25, 0.9, px, ph + 0.4, 0);
      circleCollider(P.hill.x + px, 25.5, 0.55);
    }
    B.box(red, 3.6, 0.55, 0.5, 0, 4.35, 0);                          // centre lintel
    A.pagodaRoof(B, 3.6, 1.3, 1.05, 4.75, { over: 0.65, lift: 0.5, dragons: true });
    for (const sx of [-1, 1]) {
      B.box(ochre, 2.6, 2.3, 0.4, sx * 3.2, 1.45, 0);                   // side bay walls with round windows
      B.cyl(A.M.flat(0x3a2a1e), 0.55, 0.55, 0.44, sx * 3.2, 1.7, 0, 16, Math.PI / 2);
      B.geo(gold_(), new THREE.TorusGeometry(0.6, 0.08, 6, 20).translate(sx * 3.2, 1.7, 0.23));
      B.geo(gold_(), new THREE.TorusGeometry(0.6, 0.08, 6, 20).translate(sx * 3.2, 1.7, -0.23));
      B.box(red, 3, 0.4, 0.45, sx * 3.2, 3.15, 0);
      A.pagodaRoof(B, 3, 1.1, 0.8, 3.5, { x: sx * 3.2, over: 0.55, lift: 0.4 });
      boxCollider(P.hill.x + sx * 3.2, 25.5, 2.6, 0.5);
    }
    const body = new THREE.Group(); g.add(body); B.build(body);   // shell only: an AI model can stand in (slot "gate"); sign, lanterns and colliders stay
    const plaque = sign(g, "LONG SƠN TỰ", 0, 4.35, 0.27, 3.2, 0.5, "#8a1f1a", "#ffd76a");
    const lamps = [-1, 1].map((sx) => { const m = add(g, new THREE.SphereGeometry(0.24, 10, 8), NIGHTLIGHTS.lantern, sx * 1.15, 3.7, 0.4); m.scale.y = 1.25; return m; });
    g.position.set(P.hill.x, y, 25.5); scene.add(g);
    // faces +z; the AI gate's archway is ±1.15 wide (= the inner edge of the post colliders) under a blank plaque at about 3.4–3.9 m, front z 0.85
    LANDMARK_SLOTS.gate = { x: P.hill.x, z: 25.5, y, r: 0, w: 10.4, d: 2.2, fallback: body,
      onModel: () => { plaque.position.set(0, 3.62, 0.9); plaque.scale.set(0.72, 1, 1); lamps.forEach((m, i) => m.position.set((i ? 1 : -1) * 1.55, 2.35, 0.95)); } };
  }
  // main hall (chánh điện): ochre walls, red lacquer columns, two tiers of curved roofs, dragons on the ridge
  {
    const g = new THREE.Group(), B = A.builder();
    const ochre = A.M.wall(0xf2cf6a), red = A.M.flat(0xa3241a), gold = gold_(), stone = stoneM;
    B.box(stone, 10.4, 0.5, 8, 0, 0.25, 0.1);
    B.box(stone, 3.6, 0.25, 0.8, 0, 0.12, 4.45);                     // front step
    B.box(ochre, 8.4, 3.4, 5.6, 0, 2.2, -0.4);
    for (let i = -2; i <= 2; i++) {                                    // veranda columns
      B.box(stone, 0.6, 0.25, 0.6, i * 2, 0.62, 2.85); B.cyl(red, 0.2, 0.22, 3.4, i * 2, 2.25, 2.85, 10); B.box(gold, 0.5, 0.18, 0.5, i * 2, 3.95, 2.85);
    }
    B.box(red, 9, 0.3, 0.35, 0, 4.0, 2.85);                           // eave beam
    [[0, 1.7], [-2.7, 1.1], [2.7, 1.1]].forEach(([dx, dw]) => {       // three lacquered doors with gold frames
      B.box(red, dw, 2.5, 0.1, dx, 1.75, 2.36); B.box(gold, dw + 0.2, 0.12, 0.14, dx, 3.05, 2.38);
      for (const sd of [-1, 1]) B.box(gold, 0.1, 2.5, 0.14, dx + sd * (dw / 2 + 0.05), 1.75, 2.38);
      B.box(gold, 0.05, 2.3, 0.12, dx, 1.75, 2.42);
    });
    for (const sx of [-1, 1]) {                                        // round windows on the side walls
      B.cyl(A.M.flat(0x3a2a1e), 0.6, 0.6, 0.12, sx * 4.22, 2.3, -0.4, 16, 0, Math.PI / 2);
      B.geo(gold, new THREE.TorusGeometry(0.65, 0.08, 6, 20).rotateY(Math.PI / 2).translate(sx * 4.25, 2.3, -0.4));
    }
    A.pagodaRoof(B, 9.4, 6.4, 1.9, 3.9, { z: -0.1, over: 1.05, lift: 0.85 });
    B.box(ochre, 5, 1.8, 3.4, 0, 5.75, -0.3);                         // upper storey (cổ diêm)
    for (let i = -1; i <= 1; i++) B.box(A.M.flat(0x3a2a1e), 0.7, 0.6, 0.06, i * 1.4, 5.85, 1.42);
    A.pagodaRoof(B, 5.4, 3.8, 1.55, 6.6, { z: -0.3, over: 0.85, lift: 0.65, dragons: true });
    const body = new THREE.Group(); g.add(body); B.build(body);   // shell only: an AI model can stand in (slot "hall"); sign, lanterns, light and colliders stay
    const hallSign = sign(g, "CHÁNH ĐIỆN", 0, 3.45, 2.45, 2.6, 0.48, "#8a1f1a", "#ffd76a");
    const hallLamps = [];
    nightLight(g, 0xff8a40, 18, 0, 2.6, 4.2, 10);
    for (let i = -2; i <= 2; i++) {   // red lanterns hanging between the columns
      if (i === 0) continue;
      const lx = i * 2 - Math.sign(i) * 1;
      const lamp = new THREE.Group(); lamp.position.set(lx, 0, 3.0); g.add(lamp); hallLamps.push(lamp);
      add(lamp, new THREE.CylinderGeometry(0.008, 0.008, 0.35, 3), stoneM, 0, 3.68, 0, { cast: false });
      add(lamp, new THREE.SphereGeometry(0.28, 10, 8), NIGHTLIGHTS.lantern, 0, 3.3, 0).scale.y = 1.25;
      add(lamp, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), gold, 0, 2.95, 0);
    }
    g.position.set(P.hall.x, top, P.hall.z); scene.add(g);
    boxCollider(P.hall.x, P.hall.z - 0.4, 8.8, 6.2);
    const hallCols = [];
    for (let i = -2; i <= 2; i++) { circleCollider(P.hall.x + i * 2, P.hall.z + 2.85, 0.3); hallCols.push(colliders[colliders.length - 1]); }
    // faces +z (towards the burner). The AI hall (10.4×8 m) has its front wall at z +1.52, four veranda columns at x ±1.6 / ±4.1, z +2.6,
    // and its lower eave about 3.3 m up there: the sign goes on the wall over the centre door, lanterns hang in the bays, the column colliders follow
    LANDMARK_SLOTS.hall = { x: P.hall.x, z: P.hall.z, y: top, r: 0, w: 10.4, d: 8, fallback: body,
      onModel: () => {
        hallSign.position.set(0, 2.75, 1.6); hallSign.scale.setScalar(0.75);
        hallLamps.forEach((l, i) => l.position.set([-2.85, -1.32, 1.32, 2.85][i], -0.45, 2.3));
        [-4.1, -1.6, 0, 1.6, 4.1].forEach((cx, i) => { const c = hallCols[i]; c.x = P.hall.x + cx; c.z = P.hall.z + (cx ? 2.6 : 0); c.r = cx ? 0.28 : 0.3; });
      } };
    shadeSpots.push([P.hall.x, P.hall.z + 2, 5]);
  }
  // bronze incense burner (lư hương)
  {
    const g = new THREE.Group(), bronze = mat(0x8a6a2a, { metalness: 0.75, roughness: 0.35 });
    add(g, new THREE.CylinderGeometry(0.9, 1.1, 0.4, 14), stoneM, 0, 0.2, 0);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.08, 0.12, 0.7, 6), bronze, Math.cos(a) * 0.55, 0.7, Math.sin(a) * 0.55); }
    const bowl = add(g, new THREE.SphereGeometry(0.85, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), bronze, 0, 1.55, 0); bowl.rotation.x = Math.PI;
    add(g, new THREE.TorusGeometry(0.85, 0.08, 6, 20), bronze, 0, 1.55, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.CircleGeometry(0.8, 18).rotateX(-Math.PI / 2), mat(0x9a9088), 0, 1.5, 0, { cast: false });
    for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.22, 0.05, 5, 10, Math.PI), bronze, s * 0.85, 1.55, 0).rotation.y = Math.PI / 2;
    // a few sticks always smouldering
    const sticks = new THREE.Group(); burner.sticks = sticks;
    for (let i = 0; i < 5; i++) {
      const st = add(sticks, new THREE.CylinderGeometry(0.015, 0.015, 0.8, 4), mat(0xc0392b), (rnd() - 0.5) * 0.6, 1.9, (rnd() - 0.5) * 0.6, { cast: false });
      add(st, new THREE.SphereGeometry(0.03, 5, 4), new THREE.MeshBasicMaterial({ color: 0xff7a2a }), 0, 0.4, 0, { cast: false });
    }
    const holder = new THREE.Group(); holder.add(g, sticks);
    holder.position.set(P.burner.x, top, P.burner.z); scene.add(holder);
    circleCollider(P.burner.x, P.burner.z, 1.15);
    // with the AI cauldron the ash lies lower/higher than the drawn one: onModel shifts the sticks onto it (ashY = sticks' base height)
    LANDMARK_SLOTS.burner = { x: P.burner.x, z: P.burner.z, y: top, r: 0, fallback: g, ashY: 1.36,
      onModel: () => { sticks.position.y = (LANDMARK_SLOTS.burner.ashY ?? 1.5) - 1.5; } };
  }
  // white Buddha on a lotus throne
  {
    const g = new THREE.Group(), w = whiteStone;
    add(g, new THREE.CylinderGeometry(3.6, 4, 1.6, 20), stoneM, 0, 0.8, 0);
    add(g, new THREE.CylinderGeometry(3, 3.4, 1.2, 16), mat(0xf1d9d2), 0, 2.2, 0);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const p = add(g, new THREE.ConeGeometry(0.9, 1.8, 4), mat(0xf4c6c6), Math.cos(a) * 3, 2.7, Math.sin(a) * 3);
      p.rotation.z = Math.cos(a) * -0.5; p.rotation.x = Math.sin(a) * 0.5;
    }
    add(g, new THREE.CylinderGeometry(2.6, 2.8, 1.4, 16), w, 0, 3.5, 0.2).scale.z = 0.8;
    add(g, new THREE.SphereGeometry(2, 16, 12), w, 0, 5.8, 0).scale.set(1, 1.35, 0.85);
    for (const s of [-1, 1]) add(g, new THREE.CapsuleGeometry(0.45, 1.6, 4, 8), w, s * 1.55, 5.3, 0.9).rotation.set(0.9, 0, s * 0.5);
    add(g, new THREE.SphereGeometry(0.6, 10, 8), w, 0, 4.4, 1.6);
    add(g, new THREE.SphereGeometry(1.05, 16, 12), w, 0, 8.9, 0);
    add(g, new THREE.SphereGeometry(0.45, 10, 8), w, 0, 9.95, 0);
    add(g, new THREE.TorusGeometry(1.7, 0.13, 6, 28), mat(0xffe3a6, { emissive: 0x664400 }), 0, 9, -0.6);
    g.position.set(P.buddha.x, top, P.buddha.z - 2); g.scale.setScalar(1.05); scene.add(g);
    circleCollider(P.buddha.x, P.buddha.z - 2, 4.3);
    LANDMARK_SLOTS.buddha = { x: P.buddha.x, z: P.buddha.z - 2, y: top, r: 4.3, height: 12, fallback: g };   // the statue faces +z (the offering table)
    // worship mat + offering table
    const m = add(scene, new THREE.BoxGeometry(1.6, 0.05, 2.2), mat(0xb3261e), P.prayMat.x, top + 0.03, P.prayMat.z, { cast: false });
    void m;
    const t = new THREE.Group();
    add(t, new THREE.BoxGeometry(2.4, 0.9, 0.9), mat(0x8a3a1e), 0, 0.45, 0);
    [0xff8c42, 0xffd166, 0xe2463a].forEach((c, i) => add(t, new THREE.SphereGeometry(0.16, 8, 6), mat(c), -0.6 + i * 0.6, 1.05, 0));
    for (const s of [-1, 1]) add(t, new THREE.CylinderGeometry(0.08, 0.1, 0.5, 8), mat(0xfff3d1, { emissive: 0xffaa44, emissiveIntensity: 0.6 }), s * 1, 1.15, 0);
    t.position.set(P.buddha.x, top, P.buddha.z + 3.2); scene.add(t);
    boxCollider(P.buddha.x, P.buddha.z + 3.2, 2.5, 1);
  }
  // plateau lanterns + a banyan
  for (const [x, z] of [[-35, -6], [-25, -6], [-43, -21], [-20, -26]]) {   // (the third used to stand inside the lotus throne)
    const y = Math.min(14, H(x, z));
    add(scene, new THREE.CylinderGeometry(0.15, 0.2, 2.2, 6), stoneM, x, y + 1.1, z);
    add(scene, new THREE.BoxGeometry(0.6, 0.6, 0.6), mat(0xfff0c0, { emissive: 0xffb040, emissiveIntensity: 0.2 }), x, y + 2.4, z).userData.lantern = true;
    circleCollider(x, z, 0.35);
  }
}

/* --- Po Nagar ---
   AI model slot "ponagar": the models replace the three towers (the hand-built ones become their fallback); the brick
   terrace, lamps, altar and mandapa pillars stay. */
{
  const { x: px, z: pz } = P.ponagar, y0 = 4.5;
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(19, 1.4, 10.5), brickDark, 0, -0.1, -1.25);   // terrace (reaches below the hill edge)
  for (let k = 0; k < 3; k++) add(g, new THREE.BoxGeometry(3.4, 0.3, 0.55), brickDark, 0, 0.45 - k * 0.3, 4.25 + k * 0.5);
  for (const [lx, lz] of [[-8, 3], [8, 3], [-8, -5], [8, -5], [-1.9, 3.4], [1.9, 3.4]]) {   // stone oil lamps
    add(g, new THREE.CylinderGeometry(0.18, 0.26, 0.7, 6), stoneM, lx, 0.95, lz);
    add(g, new THREE.ConeGeometry(0.1, 0.3, 6), NIGHTLIGHTS.lamp, lx, 1.45, lz, { cast: false });
  }
  nightLight(g, 0xffa860, 24, 0, 1.6, 6.5, 16);
  function chamTower(x, z, s) {
    // Cham kalan: brick body with pilasters and false doors, a porch on the east face,
    // three receding tiers each guarded by miniature corner towers, and a stone finial on top
    const t = new THREE.Group(), B = A.builder(), dk = brickDark, stoneT = A.M.flat(0xbcae98);
    B.box(dk, 5.8, 0.5, 5.8, 0, 0.25, 0);
    B.box(brick, 5, 6, 5, 0, 3, 0);
    for (let f = 0; f < 4; f++) {
      const ry = (f * Math.PI) / 2, c = Math.cos(ry), sn = Math.sin(ry);
      const at = (m, w, h, d, lx, ly, lz) => B.box(m, w, h, d, lx * c + lz * sn, ly, -lx * sn + lz * c, ry);
      for (const px of [-2.25, -1.2, 1.2, 2.25]) at(dk, 0.42, 5.8, 0.28, px, 2.95, 2.55);   // pilasters
      if (f !== 0) {   // false doors (cửa giả) with pointed hoods
        at(dk, 1.3, 2.6, 0.22, 0, 1.75, 2.58); at(A.M.flat(0x4a2414), 0.9, 2.2, 0.1, 0, 1.6, 2.66);
        for (let k = 0; k < 3; k++) at(dk, 1.6 - k * 0.45, 0.35, 0.3, 0, 3.25 + k * 0.35, 2.6);
      }
      at(dk, 5.9, 0.35, 0.35, 0, 6.05, 2.75 - 0.2);                   // cornice
    }
    // porch (tiền sảnh) with the real door
    B.box(brick, 2.3, 3.4, 1.4, 0, 1.7, 3.1); B.box(A.M.flat(0x2d140b), 1.1, 2.4, 0.1, 0, 1.3, 3.82);
    for (let k = 0; k < 4; k++) B.box(dk, 2.4 - k * 0.5, 0.4, 1.5 - k * 0.15, 0, 3.6 + k * 0.4, 3.1);
    B.box(dk, 5.9, 0.4, 5.9, 0, 6.25, 0); B.box(brick, 5.4, 0.3, 5.4, 0, 6.6, 0);
    const tier = (w, h, y, mini) => {
      B.box(brick, w, h, w, 0, y + h / 2, 0);
      for (let f = 0; f < 4; f++) { const ry = (f * Math.PI) / 2; B.box(dk, 0.9, h * 0.8, 0.2, Math.sin(ry) * (w / 2 + 0.05), y + h * 0.45, Math.cos(ry) * (w / 2 + 0.05), ry); }
      B.box(dk, w + 0.5, 0.35, w + 0.5, 0, y + h + 0.15, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cx = sx * (w / 2 + 0.05), cz = sz * (w / 2 + 0.05);
        B.box(brick, mini, mini * 1.3, mini, cx, y + h + 0.3 + mini * 0.65, cz);
        B.geo(dk, new THREE.ConeGeometry(mini * 0.72, mini * 1.3, 4).rotateY(Math.PI / 4).translate(cx, y + h + 0.3 + mini * 1.95, cz));
      }
    };
    tier(4, 2.2, 6.75, 0.6); tier(3.1, 1.8, 9.3, 0.45); tier(2.3, 1.3, 11.45, 0.35);
    B.geo(brick, new THREE.ConeGeometry(1.5, 2, 4).rotateY(Math.PI / 4).translate(0, 13.9, 0));
    B.cyl(stoneT, 0.18, 0.28, 0.8, 0, 15.2, 0, 8); B.sphere(stoneT, 0.3, 0, 15.75, 0);
    B.build(t);
    t.position.set(x, 0.6, z); t.scale.setScalar(s); towers.add(t);
  }
  const towers = new THREE.Group(); g.add(towers);
  chamTower(0, -2.5, 1.05); chamTower(-6, -1.5, 0.66); chamTower(6, -1.5, 0.7);
  const towerCols = [{ x: px, z: pz - 2.5, r: 3.4 }, { x: px - 6, z: pz - 1.5, r: 2.3 }, { x: px + 6, z: pz - 1.5, r: 2.4 }];
  LANDMARK_SLOTS.ponagar = { x: px, z: pz - 2, y: y0 + 0.6, r: 0, height: 17, fallback: towers, colliders: towerCols };
  g.position.set(px, y0, pz); scene.add(g);
  colliders.push(...towerCols);
  // stone altar with offerings
  const a = new THREE.Group();
  add(a, new THREE.BoxGeometry(2.2, 0.9, 1), mat(0x9a7a5a), 0, 0.45, 0);
  [0xff8c42, 0xffd166, 0xe2463a, 0x7fbf4a].forEach((c, i) => add(a, new THREE.SphereGeometry(0.15, 8, 6), mat(c), -0.6 + i * 0.4, 1.05, 0));
  a.position.set(P.altar.x, y0, P.altar.z - 1.2); scene.add(a);
  boxCollider(P.altar.x, P.altar.z - 1.2, 2.3, 1.1);
  LANDMARK_SLOTS.altar = { x: P.altar.x, z: P.altar.z - 1.2, y: y0, r: 0, w: 2.2, d: 1, fallback: a };   // an AI altar (2.2×1 m, faces +z) can stand in
  // mandapa: two rows of tall octagonal brick pillars on the lower terrace
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const cx = px + s * 3, cz = pz + 11.5 + i * 2.6, cy = H(cx, cz);
    add(scene, new THREE.BoxGeometry(1.1, 0.4, 1.1), brickDark, cx, cy + 0.2, cz);
    add(scene, new THREE.CylinderGeometry(0.42, 0.48, 4.6, 8), brick, cx, cy + 2.7, cz);
    add(scene, new THREE.BoxGeometry(1, 0.35, 1), brickDark, cx, cy + 5.15, cz);
    circleCollider(cx, cz, 0.6);
  }
}

/* --- Trầm Hương tower in the plaza ---
   The AI-made model (assets/models/models.json "landmarks" → slot "tramhuong") takes this spot when it loads;
   the hand-built tower below is only the fallback and hides itself then. Landmarks that already exist in the
   world are listed in LANDMARK_SLOTS: a new model of one of them must use its slot, never a second copy elsewhere. */
{
  const { x, z } = P.plaza, y = H(x, z);
  const g = new THREE.Group(), old = new THREE.Group(), ring = new THREE.Group();
  g.add(old, ring); ring.visible = false;
  // fallback: fountain ring, pedestal and a lotus of six tall petals hugging a slim column
  add(old, new THREE.TorusGeometry(4.2, 0.3, 6, 40), stoneM, 0, 0.3, 0).rotation.x = Math.PI / 2;
  add(old, new THREE.RingGeometry(3.1, 4, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4cc7dc, roughness: 0.1, metalness: 0.2 }), 0, 0.32, 0, { cast: false });
  add(old, new THREE.CylinderGeometry(2.6, 3, 0.8, 12), mat(0xcfc3a8), 0, 0.4, 0);
  {
    const B = A.builder(), cream = A.M.wall(0xefe6d6), petalM = NIGHTLIGHTS.lotus, tipM = A.M.flat(0xc7a27a);
    B.cyl(cream, 0.55, 1.0, 14, 0, 7.6, 0, 12);
    for (let i = 0; i < 4; i++) B.geo(A.M.flat(0xb08a5a), new THREE.TorusGeometry(0.92 - i * 0.1, 0.07, 5, 20).rotateX(Math.PI / 2).translate(0, 3 + i * 2.6, 0));
    const petal = (r, h, ww, tilt, y0, a, m) => {
      const pg = new THREE.SphereGeometry(1, 12, 10); pg.scale(ww, h, 0.32); pg.translate(0, h, 0); pg.rotateX(tilt); pg.rotateY(a + Math.PI / 2);
      pg.translate(Math.cos(a) * r, y0, -Math.sin(a) * r); B.geo(m, pg);
    };
    for (let i = 0; i < 6; i++) petal(1.3, 3.4, 1.15, 0.28, 0.8, (i / 6) * Math.PI * 2, petalM);
    for (let i = 0; i < 6; i++) petal(1.1, 1.3, 0.55, 0.4, 6.4, (i / 6) * Math.PI * 2 + Math.PI / 6, tipM);
    for (let i = 0; i < 8; i++) petal(0.7, 1.15, 0.55, 0.75, 13.8, (i / 8) * Math.PI * 2, petalM);
    B.build(old);
    add(old, new THREE.SphereGeometry(0.55, 14, 12), mat(0xffc35a, { emissive: 0xaa6a10, emissiveIntensity: 0.8 }), 0, 15.6, 0).scale.y = 1.5;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(old, new THREE.BoxGeometry(0.3, 0.14, 0.3), NIGHTLIGHTS.lamp, Math.cos(a) * 2.75, 0.86, Math.sin(a) * 2.75, { cast: false }); }
  }
  // with the model: a low granite kerb around its plinth and eight floodlights set in the paving
  add(ring, new THREE.TorusGeometry(4.65, 0.22, 6, 48), stoneM, 0, 0.12, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; add(ring, new THREE.BoxGeometry(0.34, 0.12, 0.34), NIGHTLIGHTS.lamp, Math.cos(a) * 4.95, 0.06, Math.sin(a) * 4.95, { cast: false }); }
  nightLight(g, 0xffe0b0, 22, 0, 1.4, 3.4, 14);
  g.position.set(x, y, z); scene.add(g);
  circleCollider(x, z, 4.6);   // the model's plinth (fits the fallback fountain ring too) — set now, before props are placed
  LANDMARK_SLOTS.tramhuong = { x, z, y, r: 4.6, height: 14, fallback: old, ring };
}

/* ============================================================
   VILLAGE
   ============================================================ */
house({ x: P.taphoa.x, z: P.taphoa.z, w: 7, d: 5.5, h: 3.4, wall: 0x9fd3c7, roof: "tin", sign: "TẠP HÓA CÔ LAN", signBg: "#0b6e8a" });
{
  // the guesthouse and the health station have no interior: their shells can be AI models (slots, see landmark.js); sign and collider stay
  const tro = house({ x: P.tro.x, z: P.tro.z, w: 8, d: 6, h: 6.2, wall: 0xf3d27a, floors: 2, sign: "NHÀ TRỌ HẢI ÂU", signBg: "#b5532f" });
  const yte = house({ x: P.yte.x, z: P.yte.z, w: 8, d: 5.5, h: 3.4, wall: 0xf4f4f0, roof: "flat", sign: "✚ TRẠM Y TẾ", signBg: "#d23c3c" });
  LANDMARK_SLOTS.tro = { x: P.tro.x, z: P.tro.z, y: tro.position.y, r: 0, w: 8, d: 6, fallback: tro.userData.body };
  LANDMARK_SLOTS.yte = { x: P.yte.x, z: P.yte.z, y: yte.position.y, r: 0, w: 8, d: 5.5, fallback: yte.userData.body };
}
// awning over the grocery
{
  const stripes = canvasTex(64, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#ffffff" : "#2ab3b1"; g.fillRect(i * 8, 0, 8, 64); } });
  const aw = add(scene, new THREE.PlaneGeometry(7, 2), new THREE.MeshStandardMaterial({ map: stripes, side: THREE.DoubleSide }), P.taphoa.x, H(P.taphoa.x, P.taphoa.z) + 2.9, P.taphoa.z + 3.6);
  aw.rotation.x = -1.1;
  // goods spilling out onto the sidewalk: stepped display stands, crates of fruit, eggs, drink crates, rice sacks,
  // snack bags hanging from the awning bar
  const shelves = new THREE.Group(), B = A.builder(), M = (c, e) => A.M.flat(c, e);
  const fruit = [0xf2b52e, 0xe2463a, 0x7fbf3a, 0xf08a24], crate = A.M.wood(0xc79a5a);
  for (let i = 0; i < 2; i++) {   // two stands on the left; Cô Lan stands on the right
    const x = -2.4 + i * 1.8;
    B.box(crate, 1.1, 0.5, 0.7, x, 0.25, 0.1); B.box(crate, 1.1, 0.4, 0.45, x, 0.7, -0.2);   // two steps
    for (let k = 0; k < 14; k++) B.sphere(M(fruit[(i + k) % 4]), 0.08 + (k % 3) * 0.015, x - 0.45 + (k % 7) * 0.15, 0.56, 0.0 + Math.floor(k / 7) * 0.2);
    for (let k = 0; k < 7; k++) B.box(M([0xe2463a, 0x2f6fd0, 0x3aa35a, 0xf2b52e][k % 4]), 0.1, 0.2 + (k % 2) * 0.06, 0.1, x - 0.42 + k * 0.14, 1.0, -0.2);   // bottles / packets
  }
  for (let k = 0; k < 12; k++) B.sphere(M(0xf1e6cf), 0.045, 2.75 + (k % 4) * 0.1, 0.38, 0.75 + Math.floor(k / 4) * 0.1, 1, 6);   // eggs in a tray
  B.box(M(0xb08b5a), 0.5, 0.04, 0.4, 2.9, 0.33, 0.85);
  for (let k = 0; k < 2; k++) { B.box(M(0xd23c3c), 0.5, 0.3, 0.35, -3.1, 0.15 + k * 0.3, 0.6); B.box(M(0x3a3a3a), 0.44, 0.02, 0.3, -3.1, 0.31 + k * 0.3, 0.6); }   // drink crates
  B.cyl(M(0xeee6d2), 0.26, 0.3, 0.7, 3.35, 0.35, 0.1, 10); B.cyl(M(0xeee6d2), 0.24, 0.28, 0.65, 3.5, 0.33, 0.62, 10);   // rice sacks
  B.box(A.M.flat(0x6f7478, { metalness: 0.6 }), 6.4, 0.04, 0.04, 0, 2.35, 0.75);
  for (let k = 0; k < 16; k++) B.box(M([0xf2b52e, 0xe2463a, 0x2f8fb5, 0x3aa35a, 0xf08bb5][k % 5]), 0.22, 0.32, 0.05, -3 + k * 0.4, 2.12 - (k % 3) * 0.05, 0.75);   // snack strips
  B.build(shelves);
  shelves.position.set(P.taphoa.x, H(P.taphoa.x, P.taphoa.z), P.taphoa.z + 3.6); scene.add(shelves);
}
// trạm y tế: glowing red-cross light box, a waiting bench, a wheelchair ramp and a notice board
{
  const g = new THREE.Group(), B = A.builder(), y = H(P.yte.x, P.yte.z);
  const cross = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff3b3b, emissiveIntensity: 0.35, roughness: 0.4 }), red = A.M.flat(0xd23c3c);
  B.box(A.M.flat(0xf4f4f0), 0.9, 0.9, 0.2, 3.0, 3.55, 2.85);   // light box above the door corner
  B.box(cross, 0.6, 0.18, 0.06, 3.0, 3.55, 2.98); B.box(cross, 0.18, 0.6, 0.06, 3.0, 3.55, 2.98);
  B.box(A.M.wood(0x8a5a3a), 1.8, 0.06, 0.45, -2.4, 0.62, 3.4);   // bench seat
  B.box(A.M.wood(0x8a5a3a), 1.8, 0.4, 0.05, -2.4, 0.95, 3.2);
  for (const dx of [-0.8, 0.8]) B.box(A.M.flat(0x4a4f55, { metalness: 0.5 }), 0.05, 0.6, 0.4, -2.4 + dx, 0.31, 3.4);
  B.soft = true;
  B.box(A.M.flat(0xcfc6b4), 1.6, 0.12, 1.2, 0, 0.06, 3.35, -0.08, 0, 0);   // ramp
  B.box(A.M.flat(0xe9e4da), 0.9, 0.7, 0.04, 2.2, 1.6, 2.79); B.box(red, 0.9, 0.12, 0.045, 2.2, 1.9, 2.8);   // notice board
  for (let k = 0; k < 3; k++) B.box(A.M.flat(0xffffff), 0.22, 0.28, 0.05, 1.95 + k * 0.25, 1.5, 2.8);
  B.build(g); g.position.set(P.yte.x, y, P.yte.z); scene.add(g);
}

/* --- Vựa ve chai (scrap yard) --- */
{
  const { x, z } = P.vua, y = H(x, z);
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(5, 3, 4), A.M.wood(0xc9b49a), -2, 1.5, -2);
  add(g, new THREE.BoxGeometry(5.6, 0.2, 4.6), tin, -2, 3.1, -2).rotation.x = 0.08;
  // piles of bottles and cans
  const bottle = new THREE.CylinderGeometry(0.12, 0.12, 0.45, 6);
  const n = 120, pile = new THREE.InstancedMesh(bottle, new THREE.MeshStandardMaterial({ color: 0x9fd8ea, transparent: true, opacity: 0.8, roughness: 0.2 }), n);
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, r = rnd() * 1.6, cx = i < 70 ? 2 : 2.5, cz = i < 70 ? -1 : 2;
    O.position.set(cx + Math.cos(a) * r, 0.2 + (1.6 - r) * 0.6 * rnd(), cz + Math.sin(a) * r); O.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); O.scale.setScalar(1); O.updateMatrix();
    pile.setMatrixAt(i, O.matrix); pile.setColorAt(i, col.setHex([0x9fd8ea, 0x7fc8a0, 0xd8d8d8, 0xe2463a][i % 4]));
  }
  g.add(pile);
  add(g, new THREE.BoxGeometry(0.8, 0.8, 0.8), mat(0x4a4f55, { metalness: 0.5 }), -0.5, 0.4, 1.2);   // scale
  add(g, new THREE.BoxGeometry(0.9, 0.06, 0.9), mat(0x9aa3aa, { metalness: 0.6 }), -0.5, 0.85, 1.2);
  sign(g, "VỰA VE CHAI CHÚ TƯ", -2, 2.6, 0.02, 4.4, 0.7, "#3c6e3a");
  {
    const B = A.builder(), card = A.M.flat(0xb08b5a), strap = A.M.flat(0x2f6fd0), sack = A.M.flat(0xe9e4d6), rust = A.M.flat(0x8a4b2a, { metalness: 0.3 });
    for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) {   // bales of flattened cardboard
      const bx = -4.2 + j * 1.15, by = 0.25 + k * 0.5;
      B.box(card, 1.1, 0.48, 0.8, bx, by, 1.4, (k % 2) * 0.06); B.box(strap, 1.12, 0.05, 0.05, bx, by + 0.18, 1.4); B.box(strap, 1.12, 0.05, 0.05, bx, by - 0.18, 1.4);
    }
    for (let k = 0; k < 5; k++) B.sphere(sack, 0.42, -0.4 + k * 0.6, 0.35, -4.8 + (k % 2) * 0.25, 0.8);   // white sacks along the fence
    for (let k = 0; k < 2; k++) B.cyl(rust, 0.32, 0.32, 0.9, 0.6 + k * 0.7, 0.45, 3.4, 12);
    B.box(A.M.flat(0xe8eaec), 0.7, 1.5, 0.65, -4.6, 0.75, -0.2, 0.2); B.box(A.M.flat(0x9aa0a6), 0.05, 0.5, 0.05, -4.3, 1.0, 0.1, 0.2);   // dead fridge
    // xe ba gác: three-wheeled cargo bike
    const cx = 0.6, cz = 4.6;
    B.box(A.M.flat(0x3b6fa0), 1.6, 0.08, 1.1, cx, 0.62, cz); for (const sd of [-1, 1]) B.box(A.M.flat(0x3b6fa0), 1.6, 0.3, 0.05, cx, 0.8, cz + sd * 0.55);
    for (const sd of [-1, 1]) B.geo(A.M.flat(0x151515), new THREE.TorusGeometry(0.3, 0.05, 6, 14).translate(cx - 0.2, 0.32, cz + sd * 0.62));
    B.geo(A.M.flat(0x151515), new THREE.TorusGeometry(0.3, 0.05, 6, 14).translate(cx + 1.4, 0.32, cz));
    B.box(A.M.flat(0x2a2f35), 0.9, 0.05, 0.05, cx + 1.0, 0.6, cz); B.box(A.M.flat(0x2a2f35), 0.05, 0.7, 0.05, cx + 1.35, 0.85, cz); B.box(A.M.flat(0x2a2f35), 0.05, 0.05, 0.6, cx + 1.35, 1.2, cz);
    for (let k = 0; k < 6; k++) B.box(card, 0.4, 0.3, 0.4, cx - 0.4 + (k % 3) * 0.42, 0.82 + Math.floor(k / 3) * 0.3, cz - 0.2 + (k % 2) * 0.4);
    B.build(g);
    colliders.push({ x: x - 3.6, z: z + 1.4, r: 1.1 }, { x: x + 1.1, z: z + 4.6, r: 1.0 }, { x: x + 1, z: z + 3.4, r: 0.7 });
  }
  for (let i = -3; i <= 3; i++) add(g, new THREE.BoxGeometry(0.1, 1.2, 0.1), wood, i * 1.4 - 1, 0.6, -4.3);
  g.position.set(x, y, z); scene.add(g);
  boxCollider(x - 2, z - 2, 5.2, 4.2); circleCollider(x + 2, z - 1, 1.6); circleCollider(x + 2.5, z + 2, 1.6); circleCollider(x - 0.5, z + 1.2, 0.6);
  shadeSpots.push([x - 2, z - 2, 3]);
}

/* --- Quán bún chả cá (open-air eatery) --- */
export const QUAN = { stations: [], tables: [], eatSeat: null, owner: null, sign: null };
{
  const { x: qx, z: qz } = P.quan, y = H(qx, qz);
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(11, 0.25, 8), mat(0xbdb3a3), 0, 0.12, 0);
  for (const [px, pz] of [[-5.2, -3.7], [5.2, -3.7], [-5.2, 3.7], [5.2, 3.7]]) { add(g, new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6), mat(0x55606a, { metalness: 0.5 }), px, 1.6, pz); circleCollider(qx + px, qz + pz, 0.25); }
  const roof = add(g, new THREE.BoxGeometry(11.6, 0.12, 8.6), tin, 0, 3.25, 0); roof.rotation.x = 0.06;
  sign(g, "BÚN CHẢ CÁ DÌ NĂM", 0, 2.22, 4.3, 5.0, 0.62, "#e2463a", "#fff6d6");
  {
    const B = A.builder(), red = A.M.flat(0xd8342c), white = A.M.flat(0xf4efe4), tarp = A.M.flat(0x2a6fb0);
    for (let i = 0; i < 22; i++) {   // scalloped valance along the front and sides of the roof
      const xx = -5.5 + i * 0.524;
      B.box(i % 2 ? red : white, 0.52, 0.32, 0.04, xx + 0.26, 3.02, 4.32);
      B.geo(i % 2 ? red : white, new THREE.CircleGeometry(0.26, 10, Math.PI, Math.PI).translate(xx + 0.26, 2.86, 4.34));
    }
    for (const sd of [-1, 1]) for (let i = 0; i < 16; i++) B.box(i % 2 ? red : white, 0.04, 0.32, 0.53, sd * 5.82, 3.02, -4 + i * 0.53 + 0.26);
    B.box(tarp, 11, 2.6, 0.05, 0, 1.9, -4.15);                                  // blue tarp back wall
    for (let i = 0; i < 6; i++) B.box(A.M.flat(0x1f5a92), 0.05, 2.6, 0.06, -5 + i * 2, 1.9, -4.12);
    // styrofoam cooler, gas bottle, beer crates, a bin
    B.box(white, 0.9, 0.6, 0.6, 4.6, 0.55, -2.4); B.box(A.M.flat(0x3a8fd0), 0.92, 0.08, 0.62, 4.6, 0.88, -2.4);
    B.cyl(A.M.flat(0xc0392b, { metalness: 0.3 }), 0.22, 0.22, 0.75, -4.6, 0.62, -3.2, 12); B.cyl(A.M.flat(0x9aa0a6, { metalness: 0.6 }), 0.06, 0.06, 0.15, -4.6, 1.07, -3.2, 6);
    for (let k = 0; k < 3; k++) B.box(A.M.flat(0x2e7d32), 0.55, 0.3, 0.4, -4.7, 0.4 + k * 0.31, -1.6);
    B.cyl(A.M.flat(0x3a7d44), 0.25, 0.22, 0.7, 5.2, 0.6, 2.4, 10);
    B.build(g);
    // string of bare bulbs under the roof (glow at night via the shared lamp material)
    for (let i = 0; i < 7; i++) add(g, new THREE.SphereGeometry(0.09, 8, 6), NIGHTLIGHTS.lamp, -4.5 + i * 1.5, 2.95, 2.5, { cast: false });
  }
  // counter at the back
  add(g, new THREE.BoxGeometry(8.6, 1, 1.1), mat(0x2f8fb5), 0, 0.6, -3);
  add(g, new THREE.BoxGeometry(8.8, 0.08, 1.2), mat(0xd9dde0, { metalness: 0.6, roughness: 0.3 }), 0, 1.14, -3);
  // stations
  const pot = add(g, new THREE.CylinderGeometry(0.5, 0.45, 0.6, 14), mat(0xb9c0c6, { metalness: 0.8, roughness: 0.3 }), -2.8, 1.48, -3);
  void pot;
  const grill = new THREE.Group(); g.add(grill); grill.position.set(0, 1.18, -3);
  add(grill, new THREE.BoxGeometry(1.2, 0.2, 0.5), mat(0x333333), 0, 0.1, 0);
  add(grill, new THREE.BoxGeometry(1.1, 0.04, 0.45), mat(0xff5a1f, { emissive: 0xff4a10, emissiveIntensity: 1.2 }), 0, 0.21, 0, { cast: false });
  for (let i = 0; i < 4; i++) add(grill, new THREE.CapsuleGeometry(0.06, 0.3, 3, 6), mat(0x9b4a25), -0.35 + i * 0.23, 0.3, 0).rotation.z = Math.PI / 2;
  add(g, new THREE.CylinderGeometry(0.25, 0.25, 0.6, 12), mat(0x6fbf73, { transparent: true, opacity: 0.8 }), 2.8, 1.48, -3);
  for (let i = 0; i < 4; i++) add(g, new THREE.CylinderGeometry(0.07, 0.06, 0.16, 8), mat(0xffffff, { transparent: true, opacity: 0.6 }), 3.3 + (i % 2) * 0.2, 1.26, -3.2 + Math.floor(i / 2) * 0.2);
  boxCollider(qx, qz - 3, 8.8, 1.2);
  [["bun", "🍜", "Bún chả cá", -2.8], ["nem", "🍢", "Nem nướng", 0], ["tra", "🥤", "Trà đá", 2.8]].forEach(([id, icon, name, sx]) =>
    QUAN.stations.push({ id, icon, name, x: qx + sx, z: qz - 1.75, y: y + 0.25 }));
  QUAN.owner = { x: qx - 1.2, z: qz - 3.85, y: y + 0.25 };   // between the counter and the tarp back wall
  QUAN.potPos = new THREE.Vector3(qx - 2.8, y + 1.9, qz - 3);
  QUAN.grillPos = new THREE.Vector3(qx, y + 1.6, qz - 3);
  // tables & stools
  const stoolG = new THREE.CylinderGeometry(0.2, 0.25, 0.45, 10).translate(0, 0.22, 0);
  const stoolMats = [mat(0xd8342c, { roughness: 0.5 }), mat(0x2f6fd0, { roughness: 0.5 })];
  [[-3.4, 0.4], [0.2, 0.4], [3.8, 0.4], [-1.6, 2.7]].forEach(([tx, tz], ti) => {
    add(g, new THREE.BoxGeometry(1.6, 0.06, 0.9), mat(0xd9dde0, { metalness: 0.6, roughness: 0.3 }), tx, 0.72, tz);
    for (const [lx, lz] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]]) add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.6, 4), mat(0x888888), tx + lx, 0.42, tz + lz);
    const seats = [];
    for (const [sx, sz, rot] of [[-0.45, -0.85, 0], [0.45, -0.85, 0], [-0.45, 0.85, Math.PI], [0.45, 0.85, Math.PI]]) {
      add(g, stoolG, stoolMats[(ti + seats.length) % 2], tx + sx, 0.12, tz + sz);
      seats.push({ x: qx + tx + sx, z: qz + tz + sz, y: y + 0.25, rot, taken: false });
    }
    QUAN.tables.push({ x: qx + tx, z: qz + tz, y: y + 0.25, seats, top: y + 0.78 });
    boxCollider(qx + tx, qz + tz, 1.6, 0.9);
  });
  PLATFORMS.push({ cx: qx, cz: qz, hw: 5.5, hd: 4, y: y + 0.25 });
  QUAN.eatSeat = QUAN.tables[3].seats[3];   // front table, facing back (towards the counter)
  QUAN.eatTable = QUAN.tables[3];
  g.position.set(qx, y, qz); scene.add(g);
  shadeSpots.push([qx, qz, 6]);
  // menu board
  const board = add(scene, new THREE.PlaneGeometry(1.4, 1.8), new THREE.MeshStandardMaterial({
    map: canvasTex(140, 180, (c) => {
      c.fillStyle = "#1f2a24"; c.fillRect(0, 0, 140, 180); c.fillStyle = "#fff"; c.font = "800 16px Manrope"; c.textAlign = "center";
      c.fillText("THỰC ĐƠN", 70, 26); c.font = "600 13px Manrope";
      ["Bún chả cá 25k", "Nem nướng 20k", "Trà đá 5k"].forEach((t, i) => c.fillText(t, 70, 62 + i * 30));
    }), side: THREE.DoubleSide,
  }), qx + 5.8, y + 1.2, qz + 3.2);
  board.rotation.y = -0.6;
}

/* --- benches (sit / rest / sleep) --- */
export const benches = [];
function bench(x, z, rot, tag) {
  const y = H(x, z), g = new THREE.Group();
  add(g, new THREE.BoxGeometry(2.4, 0.14, 0.7), mat(0xcfc6b5), 0, 0.5, 0);
  add(g, new THREE.BoxGeometry(2.4, 0.5, 0.12), mat(0xcfc6b5), 0, 0.85, -0.32);
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.16, 0.5, 0.6), mat(0x9a9388), s * 1.0, 0.24, 0);
  g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  const fx = Math.sin(rot), fz = Math.cos(rot);
  colliders.push({ x: x + Math.cos(rot) * 0.6, z: z - Math.sin(rot) * 0.6, r: 0.55, h: y + 1 }, { x: x - Math.cos(rot) * 0.6, z: z + Math.sin(rot) * 0.6, r: 0.55, h: y + 1 });
  benches.push({ x, z, y: y + 0.56, rot, front: { x: x + fx * 0.95, z: z + fz * 0.95 }, tag });
}
// benches face what you would want to look at: the sea (outward from the bay's centre) on the beach and the lookouts,
// the street on the plaza, the stream in the forest
const seaward = (x, z) => Math.atan2(x, z);
// along the outer edge of the beach road's sea-side sidewalk, backs to the traffic (clear of the zebra crossings at x -12.5 / 13)
[[-30, 82.1], [-17, 82.3], [18, 82.3], [31, 81.7]].forEach(([x, z]) => bench(x, z, seaward(x, z), "beach"));
bench(P.plaza.x - 7, P.plaza.z + 1.5, Math.PI / 2, "plaza"); bench(P.plaza.x + 7, P.plaza.z + 1.5, -Math.PI / 2, "plaza");
bench(-36, -6.5, seaward(-36, -6.5), "hill"); bench(P.ponagar.x + 6, P.ponagar.z + 7, seaward(P.ponagar.x + 6, P.ponagar.z + 7), "ponagar");
{ const sp = STREAM.reduce((b, p) => (Math.hypot(p.x + 8, p.z + 82) < Math.hypot(b.x + 8, b.z + 82) ? p : b)); bench(-8, -82, Math.atan2(sp.x + 8, sp.z + 82), "forest"); }

/* --- fishing huts, nets, basket boats, pier --- */
export const floaters = [];
{
  const weaveTex = canvasTex(128, 128, (g, w, h) => {   // phên tre: woven bamboo strips
    g.fillStyle = "#8f6d43"; g.fillRect(0, 0, w, h);
    const s = 16;
    for (let j = 0; j < h / s; j++) for (let i = 0; i < w / s; i++) {
      const over = (i + j) % 2, v = 0.85 + Math.random() * 0.25;
      g.fillStyle = over ? `rgb(${200 * v | 0},${165 * v | 0},${110 * v | 0})` : `rgb(${176 * v | 0},${140 * v | 0},${92 * v | 0})`;
      if (over) g.fillRect(i * s + 1, j * s + 3, s - 2, s - 6); else g.fillRect(i * s + 3, j * s + 1, s - 6, s - 2);
    }
  });
  weaveTex.repeat.set(2, 1.2);
  const thatchTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = "#b48f52"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const x = Math.random() * w, y = Math.random() * h, v = 150 + Math.random() * 80; g.strokeStyle = `rgb(${v},${v * 0.8 | 0},${v * 0.5 | 0})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 3, y + 10 + Math.random() * 12); g.stroke(); }
    for (let y = 0; y < h; y += 32) { g.fillStyle = "rgba(70,50,25,.45)"; g.fillRect(0, y, w, 3); }
  });
  thatchTex.repeat.set(3, 2);
  const wall = new THREE.MeshStandardMaterial({ map: weaveTex, roughness: 0.9 }), stilt = mat(0x6b4a2a);
  const thatchM = new THREE.MeshStandardMaterial({ map: thatchTex, roughness: 1, side: THREE.DoubleSide });
  [[-51, 71.5, 0.4], [-57, 68, 0.8], [-62, 78, 1.1]].forEach(([x, z, rot], hi) => {   // the first hut stands clear of Trần Phú west
    const y = H(x, z), g = new THREE.Group();
    for (const [sx, sz] of [[-1.6, -1.4], [1.6, -1.4], [-1.6, 1.4], [1.6, 1.4]]) add(g, new THREE.CylinderGeometry(0.12, 0.12, 1.4, 5), stilt, sx, 0.5, sz);
    add(g, new THREE.BoxGeometry(4, 0.2, 3.6), stilt, 0, 1.2, 0);
    add(g, new THREE.BoxGeometry(3.6, 2, 3.2), wall, 0, 2.3, 0);
    add(g, new THREE.BoxGeometry(0.9, 1.4, 0.1), mat(0x3b2614), 0, 2, 1.65);
    const roof = add(g, new THREE.ConeGeometry(3.6, 2, 4, 1, true), thatchM, 0, 4.3, 0); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.9;
    const roof2 = add(g, new THREE.ConeGeometry(3.9, 0.7, 4, 1, true), thatchM, 0, 3.55, 0); roof2.rotation.y = Math.PI / 4; roof2.scale.z = 0.9;   // fringe
    add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.5, 6), darkWood, 0, 5.4, 0);
    for (let k = 0; k < 4; k++) add(g, new THREE.BoxGeometry(0.7, 0.06, 0.08), wood, 0, 0.3 + k * 0.28, 2.05 + k * 0.02).rotation.x = -0.3;   // ladder rungs
    for (const sd of [-1, 1]) add(g, new THREE.BoxGeometry(0.07, 1.3, 0.07), wood, sd * 0.38, 0.65, 2.1).rotation.x = -0.3;
    // drying rack with split fish (khô cá)
    const rack = new THREE.Group(); rack.position.set(hi === 0 ? -3.4 : 3.4, 0, 0.6); g.add(rack);   // on the side away from the road
    for (const sd of [-0.8, 0.8]) add(rack, new THREE.BoxGeometry(0.07, 1, 0.07), wood, sd, 0.5, 0);
    add(rack, new THREE.BoxGeometry(1.8, 0.04, 0.9), mat(0x8a7350), 0, 0.95, 0);
    for (let k = 0; k < 8; k++) add(rack, new THREE.SphereGeometry(0.16, 6, 4), mat(0xc7c2b4, { metalness: 0.3, roughness: 0.5 }), -0.65 + (k % 4) * 0.43, 1.0, -0.2 + Math.floor(k / 4) * 0.4, { cast: false }).scale.set(0.6, 0.15, 1.3);
    g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
    circleCollider(x, z, 2.7); shadeSpots.push([x, z, 3.4]);
  });
  const net = new THREE.MeshStandardMaterial({ color: 0x4c6f7a, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
  [[-52, 80, 0.9], [-46.5, 84.5, 0.2]].forEach(([x, z, r]) => {   // net frames on the sand, off the road's end
    const y = H(x, z);
    const n = add(scene, new THREE.PlaneGeometry(3, 1.6, 6, 3), net, x, y + 1, z); n.rotation.y = r;
    for (const s of [-1.5, 1.5]) { add(scene, new THREE.CylinderGeometry(0.06, 0.06, 2, 4), stilt, x + Math.cos(r) * s, y + 1, z - Math.sin(r) * s); circleCollider(x + Math.cos(r) * s, z - Math.sin(r) * s, 0.2); }
  });
  const basket = mat(0x6e4f2c, { side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * 0.58 + i * 0.07, r = (100 + 7 * Math.sin(3 * a + 0.5) + 4 * Math.sin(5 * a + 2.1) + 2 * Math.sin(11 * a + 0.7)) + (i < 4 ? -2 : 6 + i);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, b = new THREE.Group();
    add(b, new THREE.SphereGeometry(1.2, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), basket, 0, 0.72, 0).scale.y = 0.6;
    add(b, new THREE.TorusGeometry(1.2, 0.07, 5, 18), wood, 0, 0.72, 0).rotation.x = Math.PI / 2;
    b.position.set(x, Math.max(H(x, z), 0) - (i < 4 ? 0.3 : 0.75), z);
    b.userData = { base: b.position.y, ph: rnd() * 6, float: i >= 4 };
    scene.add(b); floaters.push(b);
    if (i < 4) circleCollider(x, z, 1.2, b.position.y + 0.8);
  }
  // pier (walkable)
  const pz0 = 83, pz1 = 108, deckY = 1.1;   // starts at the edge of the beach-road promenade
  const planks = [];
  for (let z = pz0; z < pz1; z += 0.55) planks.push(new THREE.BoxGeometry(2.8, 0.12, 0.48).translate((rnd() - 0.5) * 0.06, deckY - 0.06, z));
  add(scene, mergeGeometries(planks), mat(0x8a6a45));
  const posts = [];
  for (let z = pz0 + 1; z < pz1; z += 3.2) for (const s of [-1.4, 1.4]) posts.push(new THREE.CylinderGeometry(0.14, 0.16, 4, 6).translate(s, deckY - 2, z));
  add(scene, mergeGeometries(posts), darkWood);
  PLATFORMS.push({ cx: 0, cz: (pz0 + pz1) / 2, hw: 1.45, hd: (pz1 - pz0) / 2, y: deckY });
  // ferry moored at the pier end
  const ferry = new THREE.Group(), ferryBody = new THREE.Group(); ferry.add(ferryBody);
  add(ferryBody, new THREE.BoxGeometry(3.2, 1.2, 9), mat(0xf2efe6), 0, 0.3, 0);
  add(ferryBody, new THREE.BoxGeometry(3.3, 0.3, 9.1), mat(0x2b6fa8), 0, 0.95, 0);
  add(ferryBody, new THREE.BoxGeometry(2.6, 1.6, 4), mat(0xf2efe6), 0, 1.9, -0.8);
  add(ferryBody, new THREE.BoxGeometry(2.7, 0.5, 4.1), windowMat, 0, 2.2, -0.8);
  ferry.position.set(3.6, 0, 103); ferry.userData = { base: 0, ph: 0, float: true };
  scene.add(ferry); floaters.push(ferry);
  // an AI boat can replace the box hull (slot "ferry"): it is moved into the ferry group so it keeps bobbing with the swell
  LANDMARK_SLOTS.ferry = { x: 3.6, z: 103, y: 0, r: 0, fallback: ferryBody,
    onModel: (holder) => { ferry.add(holder); holder.position.set(0, -0.6, 0); } };
}

/* --- street lamps --- */
export const lampLights = [];
const lampHead = new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffd27a, emissiveIntensity: 0 });
{
  const spots = [];
  // road lamps stand on the sidewalk, 0.45 m in from the kerb, at least 11 m apart and clear of palms/poles
  ROADS.forEach((r, ri) => { if (ri === 4) return; for (let i = 2; i < r.length; i += 6) {
    const p = r[i], q = r[Math.min(r.length - 1, i + 1)];
    const nx = -(q.z - p.z), nz = q.x - p.x, l = Math.hypot(nx, nz) || 1, off = ROAD_HALF[ri] + 0.45;
    const x = p.x + (nx / l) * off, z = p.z + (nz / l) * off;
    if (roadEdge(x, z)[0] < 0.3 || Math.hypot(x - P.plaza.x, z - P.plaza.z) < 11) continue;
    if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.8) || near(x, z, spots, 11) || near(x, z, palms, 2.4)) continue;
    spots.push({ x, z, dx: -nx / l, dz: -nz / l });   // dx,dz: towards the road centre
  } });
  TRAILS.slice(0, 2).forEach((t) => { for (let i = 6; i < t.length; i += 9) { const p = t[i]; const x = p.x + 2.5, z = p.z; if (!near(x, z, spots, 6) && roadEdge(x, z)[0] > 1 && !near(x, z, palms, 2) && !colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.6)) spots.push({ x, z }); } });
  // road lamps: tapered pole, a curved arm reaching over the road, a flat cobra head;
  // trail lamps: short post with an old-style four-sided lantern
  const B = A.builder(), pole = A.M.flat(0x3a454c, { metalness: 0.55, roughness: 0.45 }), cap = A.M.flat(0x2a3136, { metalness: 0.5 });
  const heads = [];
  spots.forEach(({ x, z, dx, dz }) => {
    const y = H(x, z);
    if (dx !== undefined) {
      B.cyl(pole, 0.07, 0.13, 5.2, x, y + 2.6, z, 8); B.cyl(cap, 0.2, 0.2, 0.35, x, y + 0.18, z, 8);
      const arm = new THREE.CatmullRomCurve3([new THREE.Vector3(x, y + 4.9, z), new THREE.Vector3(x + dx * 0.4, y + 5.45, z + dz * 0.4), new THREE.Vector3(x + dx * 1.3, y + 5.6, z + dz * 1.3)]);
      B.geo(pole, new THREE.TubeGeometry(arm, 8, 0.055, 6, false));
      const hx = x + dx * 1.45, hz = z + dz * 1.45, ry = Math.atan2(dx, dz);
      B.box(cap, 0.34, 0.14, 0.62, hx, y + 5.58, hz, ry);
      heads.push(new THREE.Matrix4().compose(new THREE.Vector3(hx, y + 5.49, hz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(0.9, 0.25, 1.5)));
    } else {
      B.cyl(pole, 0.07, 0.1, 2.9, x, y + 1.45, z, 8); B.box(cap, 0.36, 0.3, 0.36, x, y + 0.15, z);
      B.box(cap, 0.42, 0.06, 0.42, x, y + 2.95, z); B.geo(cap, new THREE.ConeGeometry(0.34, 0.3, 4).rotateY(Math.PI / 4).translate(x, y + 3.72, z));
      for (const [ox, oz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) B.box(cap, 0.04, 0.6, 0.04, x + ox, y + 3.27, z + oz);
      heads.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + 3.27, z), new THREE.Quaternion(), new THREE.Vector3(1.3, 2.4, 1.3)));
    }
    circleCollider(x, z, 0.25);
  });
  B.build(scene);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), lampHead, heads.length);
  heads.forEach((m, i) => bulbs.setMatrixAt(i, m));
  scene.add(bulbs);
  // a few real point lights in the village
  const lit = [[0, 66], [19, 60], [-12.5, 67], [38, 60], [-3, 50], [-36, 62]].slice(0, LOW ? 3 : 6);
  lit.forEach(([x, z]) => { const L = new THREE.PointLight(0xffc56b, 0, 24, 1.5); L.position.set(x, H(x, z) + 4.6, z); scene.add(L); lampLights.push(L); });
}

/* --- monkey bridge (cầu khỉ) over the stream gorge --- */
export const bridgeGroup = new THREE.Group();
{
  const B = BRIDGE, ang = Math.atan2(B.b.x - B.a.x, B.b.z - B.a.z);
  // real cầu khỉ: bundled bamboo walkway, bamboo handrails, X-shaped bamboo trestles standing in the gorge, rope lashings
  const bambooTex = canvasTex(64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#8a7a3a"); gr.addColorStop(0.5, "#cdbb6a"); gr.addColorStop(1, "#8a7a3a");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let y = 30; y < h; y += 64) { g.fillStyle = "rgba(80,60,20,.7)"; g.fillRect(0, y, w, 4); g.fillStyle = "rgba(255,240,180,.35)"; g.fillRect(0, y + 4, w, 2); }   // nodes
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,70,30,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 6 + Math.random() * 20); }
  });
  const bamboo = new THREE.MeshStandardMaterial({ map: bambooTex, roughness: 0.6 }), rope = mat(0x6e5a3a);
  const geos = [], ropes = [];
  const pole = (a, b, r) => {   // a bamboo culm between two points, UVs along its length so the nodes repeat
    const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r, r * 1.08, L, 7, 1);
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * L * 1.2);
    g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z);
    geos.push(g);
  };
  bambooTex.wrapT = THREE.RepeatWrapping;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // walkway: three culms side by side, then short cross slats every ~0.5 m
  for (let i = 0; i < 20; i++) {
    const t0 = i / 20, t1 = (i + 1) / 20;
    for (const x of [-0.32, 0, 0.32]) pole(V3(x, B.deckY(t0) - 0.08, t0 * B.len), V3(x, B.deckY(t1) - 0.08, t1 * B.len), 0.07);
  }
  for (let i = 0; i <= 40; i++) { const t = i / 40, y = B.deckY(t), z = t * B.len; pole(V3(-0.55, y - 0.02, z), V3(0.55, y - 0.02, z), 0.04); }
  // world height of the gorge floor under a local point
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const floorY = (lx, lz) => H(B.a.x + lx * ca + lz * sa, B.a.z - lx * sa + lz * ca);
  // handrails on bamboo posts; X-braced trestles where the gorge is deepest
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const t0 = i / 10, t1 = (i + 1) / 10;
      pole(V3(s * 0.62, B.deckY(t0) + 0.95, t0 * B.len), V3(s * 0.62, B.deckY(t1) + 0.95, t1 * B.len), 0.045);
      pole(V3(s * 0.6, B.deckY(t0) - 0.1, t0 * B.len), V3(s * 0.62, B.deckY(t0) + 1.0, t0 * B.len), 0.04);
      ropes.push(new THREE.TorusGeometry(0.07, 0.02, 4, 8).rotateX(Math.PI / 2).translate(s * 0.62, B.deckY(t0) + 0.95, t0 * B.len));
    }
    for (let i = 0; i < 20; i++) { const t0 = i / 20; ropes.push(beamGeo(V3(s * 0.6, B.deckY(t0), t0 * B.len), V3(s * 0.62, B.deckY(t0 + 0.05) + 0.95, (t0 + 0.05) * B.len), 0.012, 3)); }
  }
  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    const z = t * B.len, y = B.deckY(t) - 0.15;
    const fl = Math.min(floorY(-1.6, z), floorY(1.6, z));
    pole(V3(-1.6, fl - 0.3, z), V3(0.75, y + 1.2, z), 0.065);   // the X
    pole(V3(1.6, fl - 0.3, z), V3(-0.75, y + 1.2, z), 0.065);
    pole(V3(-0.9, y, z), V3(0.9, y, z), 0.06);                    // cross-beam the walkway rests on
    ropes.push(new THREE.TorusGeometry(0.1, 0.025, 4, 8).rotateY(Math.PI / 2).translate(0, y + 0.06, z));
  }
  for (const t of [0, 1]) for (const s of [-1, 1]) pole(V3(s * 0.7, B.deckY(t) - 1.0, t * B.len), V3(s * 0.7, B.deckY(t) + 1.6, t * B.len), 0.1);
  bridgeGroup.add(new THREE.Mesh(mergeGeometries(geos), bamboo), new THREE.Mesh(mergeGeometries(ropes.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute("uv"); return g; })), rope));
  bridgeGroup.children.forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  bridgeGroup.position.set(B.a.x, 0, B.a.z); bridgeGroup.rotation.y = ang;
  scene.add(bridgeGroup);
  // warning sign
  const y = H(B.a.x + 1.6, B.a.z + 1.5);
  const sg = new THREE.Group(); add(sg, new THREE.CylinderGeometry(0.05, 0.05, 1.6, 4), wood, 0, 0.8, 0);
  sign(sg, "⚠ CẦU KHỈ", 0, 1.5, 0.03, 1.3, 0.4, "#f2b52e", "#3b2614");
  sg.position.set(B.a.x + 1.6, y, B.a.z + 1.5); scene.add(sg);
}

/* --- Hòn Chồng boulders, rocky shore, sea stack cave --- */
export const urchinSpots = [];
export const cave = { x: P.cave.x, z: P.cave.z, y: H(P.cave.x, P.cave.z) };
{
  const rockM = mat(0x948c80), rockD = mat(0x7d766c);
  const hx = P.headland.x, hz = P.headland.z;
  [[-4, 4, 3], [-1, 7, 2.2], [-6, 0, 2.4], [1, 3, 1.6], [-4, 4, 1.8, 3.2], [3, 8, 1.4], [-8, 6, 2]].forEach(([dx, dz, r, dy], i) => {
    const x = hx + dx, z = hz + dz, y = H(x, z);
    const rock = add(scene, new THREE.DodecahedronGeometry(r, 1), i % 2 ? rockM : rockD, x, y + (dy ?? r * 0.45), z);
    rock.rotation.set(rnd(), rnd(), rnd()); rock.scale.y = 0.8;
    if (dy === undefined) circleCollider(x, z, r * 0.9);
  });
  // rocky shore south of the headland (sea urchins live here)
  const rr = rand(7);
  for (let i = 0; i < 400 && urchinSpots.length < 14; i++) {
    const x = -96 + rr() * 22, z = 22 + rr() * 22, h = H(x, z);
    if (h < -0.7 || h > 0.9) continue;
    if (rr() < 0.5) {
      const s = 0.6 + rr() * 1.3;
      const r = add(scene, new THREE.DodecahedronGeometry(s, 0), rr() < 0.5 ? rockM : rockD, x, h + s * 0.2, z);
      r.rotation.set(rr(), rr(), rr()); r.scale.y = 0.55;
      if (s > 1.1) circleCollider(x, z, s * 0.8, h + s * 0.5);
    } else if (!near(x, z, urchinSpots, 2.2)) urchinSpots.push({ x, z, y: Math.max(h, -0.2) });
  }
  // the yến cave: a rock arch on the sea stack, opening toward the headland
  const g = new THREE.Group();
  const dome = add(g, new THREE.SphereGeometry(2.6, 14, 10, 0.9, Math.PI * 2 - 1.8, 0, Math.PI / 2), mat(0x6b6259, { side: THREE.DoubleSide, flatShading: true }), 0, 0, 0);
  dome.rotation.y = Math.PI; dome.scale.y = 1.1;
  add(g, new THREE.CircleGeometry(2.4, 14).rotateX(-Math.PI / 2), mat(0x3a352f), 0, 0.03, 0, { cast: false });
  for (let i = 0; i < 6; i++) add(g, new THREE.DodecahedronGeometry(0.6 + rnd() * 0.5, 0), mat(0x7d766c), Math.cos(i) * 2.6, 0.3, Math.sin(i) * 2.6);
  g.position.set(cave.x, cave.y, cave.z); scene.add(g);
  for (let i = 0; i < 10; i++) { const a = Math.PI + 0.9 + (i / 9) * (Math.PI * 2 - 1.8); colliders.push({ x: cave.x - Math.cos(a) * 2.6, z: cave.z + Math.sin(a) * 2.6, r: 0.5 }); }
  // swiftlets circling the cave
  cave.birds = new THREE.Group();
  const bm = mat(0x2a2a30, { side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.6, 3).rotateX(Math.PI / 2), bm);
    b.userData = { r: 3 + rnd() * 3, sp: 1.2 + rnd(), ph: rnd() * 6, y: 2 + rnd() * 3 };
    cave.birds.add(b);
  }
  cave.birds.position.set(cave.x, cave.y, cave.z); scene.add(cave.birds);
}

/* --- rice terraces: scarecrow + egrets --- */
{
  const x = P.paddy.x + 3, z = P.paddy.z - 2, y = H(x, z), g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.06, 0.06, 2.4, 4), wood, 0, 1.2, 0);
  add(g, new THREE.CylinderGeometry(0.05, 0.05, 1.8, 4), wood, 0, 1.7, 0).rotation.z = Math.PI / 2;
  add(g, new THREE.BoxGeometry(0.7, 0.8, 0.3), mat(0x3d6fa8), 0, 1.6, 0);
  add(g, new THREE.SphereGeometry(0.25, 8, 6), mat(0xd8c08a), 0, 2.25, 0);
  add(g, new THREE.ConeGeometry(0.5, 0.3, 14), mat(0xf0dca6), 0, 2.5, 0);
  g.position.set(x, y, z); scene.add(g);
  circleCollider(x, z, 0.4);
  for (let i = 0; i < 5; i++) {
    const ex = P.paddy.x + (rnd() - 0.5) * 24, ez = P.paddy.z + (rnd() - 0.5) * 24, ey = H(ex, ez);
    const e = new THREE.Group();
    add(e, new THREE.CapsuleGeometry(0.16, 0.35, 3, 6), mat(0xffffff), 0, 0.75, 0).rotation.x = 1.2;
    add(e, new THREE.CylinderGeometry(0.03, 0.03, 0.55, 4), mat(0xffffff), 0, 1.05, 0.2);
    add(e, new THREE.ConeGeometry(0.03, 0.25, 4), mat(0xf2b52e), 0, 1.3, 0.32).rotation.x = Math.PI / 2;
    for (const s of [-0.06, 0.06]) add(e, new THREE.CylinderGeometry(0.015, 0.015, 0.6, 3), mat(0x222222), s, 0.3, 0);
    e.position.set(ex, ey, ez); e.rotation.y = rnd() * 6; scene.add(e);
  }
}

/* ============================================================
   SKY LIFE: clouds, gulls, distant islands, boats, stars
   ============================================================ */
export const clouds = [];
{
  const ctex = canvasTex(256, 128, (g) => {
    for (let i = 0; i < 22; i++) {
      const x = 40 + rnd() * 176, y = 52 + rnd() * 36, r = 18 + rnd() * 30;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, "rgba(255,255,255,.7)"); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  });
  for (let i = 0; i < 18; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex, transparent: true, depthWrite: false, fog: false, opacity: 0.9 }));
    const a = rnd() * 6.28, r = 260 + rnd() * 420;
    s.position.set(Math.cos(a) * r, 90 + rnd() * 80, Math.sin(a) * r);
    const sc = 140 + rnd() * 180; s.scale.set(sc, sc * 0.42, 1);
    s.userData.speed = 1.5 + rnd() * 2;
    scene.add(s); clouds.push(s);
  }
}
{
  const green = mat(0x4f8a52), sandM = mat(0xe8d3a5);
  [[-240, -180, 50, 36], [220, -230, 60, 44], [300, 60, 38, 24], [-300, 110, 36, 22], [60, 330, 46, 20], [-120, 320, 40, 26]].forEach(([x, z, r, h], i) => {
    const geo = new THREE.ConeGeometry(r, h, 18, 6), p = geo.attributes.position, rr = rand(7 + i);
    const bumps = Array.from({ length: 5 }, () => rr() * 6.28);
    for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), m = 1 + bumps.reduce((s, b, j) => s + Math.sin(a * (j + 2) + b) * 0.06, 0); p.setXYZ(k, p.getX(k) * m, p.getY(k) * (0.85 + 0.25 * Math.sin(a * 3 + bumps[0])), p.getZ(k) * m); }
    geo.computeVertexNormals();
    add(scene, geo, green, x, h / 2 - 1.5, z, { cast: false, receive: false }).scale.z = 0.7;
    add(scene, new THREE.CylinderGeometry(r * 1.02, r * 1.08, 1, 24), sandM, x, -0.3, z, { cast: false, receive: false }).scale.z = 0.7;
  });
}
export const gulls = new THREE.Group();
{
  const m = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, side: THREE.DoubleSide, roughness: 0.8 });
  const wing = new THREE.PlaneGeometry(1.2, 0.35).translate(0.6, 0, 0);
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Group(), l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m);
    l.rotation.x = r.rotation.x = -Math.PI / 2; r.scale.x = -1;
    b.add(l, r, new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.4, 3, 6).rotateX(Math.PI / 2), m));
    b.userData = { l, r, rad: 30 + rnd() * 60, sp: 0.1 + rnd() * 0.12, ph: rnd() * 6, y: 18 + rnd() * 12, cx: (rnd() - 0.5) * 60, cz: 40 + rnd() * 40 };
    gulls.add(b);
  }
  scene.add(gulls);
}
export const stars = (() => {
  const pts = [];
  for (let i = 0; i < 900; i++) {
    const a = rnd() * Math.PI * 2, e = Math.asin(0.05 + rnd() * 0.95), r = 1500;
    pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const s = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(s);
  return s;
})();

/* --- smoke / steam emitters --- */
const puffMat = new THREE.SpriteMaterial({ map: softTex, color: 0xe8e8e8, transparent: true, depthWrite: false, opacity: 0.4 });
export function emitter(pos, { color = 0xe8e8e8, count = 10, rise = 1.4, size = 0.5, spread = 0.2, life = 2.5 } = {}) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(puffMat.clone()); s.material.color.setHex(color);
    s.userData.t = (i / count) * life; scene.add(s); parts.push(s);
  }
  return {
    pos, on: true,
    update(dt) {
      for (const s of parts) {
        s.userData.t += dt;
        if (s.userData.t > life) { s.userData.t = 0; s.userData.ox = (Math.random() - 0.5) * spread; s.userData.oz = (Math.random() - 0.5) * spread; }
        const k = s.userData.t / life;
        s.visible = this.on;
        s.position.set(this.pos.x + (s.userData.ox || 0) + Math.sin(k * 5 + s.id) * 0.12 * k, this.pos.y + k * rise, this.pos.z + (s.userData.oz || 0));
        s.scale.setScalar(size * (0.4 + k));
        s.material.opacity = Math.sin(k * Math.PI) * 0.35;
      }
    },
  };
}
export const emitters = [
  emitter(QUAN.potPos, { count: 8, rise: 1.6, size: 0.7 }),
  emitter(QUAN.grillPos, { color: 0xbdbdbd, count: 8, rise: 1.8, size: 0.6 }),
  emitter(new THREE.Vector3(P.burner.x, 15.8, P.burner.z), { color: 0xd8d0c8, count: 8, rise: 2.6, size: 0.45, life: 3.5 }),
];

/* ============================================================
   per-frame world update
   ============================================================ */
export function updateWorld(dt, t, night) {
  clouds.forEach((c) => { c.position.x += dt * c.userData.speed; if (c.position.x > 700) c.position.x = -700; });
  floaters.forEach((b) => {
    const ph = b.userData.ph;
    if (b.userData.float) b.position.y = b.userData.base + Math.sin(t * 1.2 + ph) * 0.15;
    b.rotation.z = Math.sin(t * 0.9 + ph) * 0.05; b.rotation.x = Math.cos(t * 0.8 + ph) * 0.03;
  });
  gulls.visible = night < 0.6;
  gulls.children.forEach((g) => {
    const d = g.userData, a = t * d.sp + d.ph;
    g.position.set(d.cx + Math.cos(a) * d.rad, d.y + Math.sin(a * 2) * 1.5, d.cz + Math.sin(a) * d.rad);
    g.rotation.y = -a;
    const flap = Math.sin(t * 7 + d.ph) * 0.5; d.l.rotation.y = flap; d.r.rotation.y = -flap;
  });
  cave.birds.children.forEach((b) => {
    const d = b.userData, a = t * d.sp + d.ph;
    b.position.set(Math.cos(a) * d.r, d.y + Math.sin(a * 3) * 0.4, Math.sin(a) * d.r);
    b.rotation.y = -a;
  });
  bridgeGroup.rotation.z = Math.sin(t * 1.3) * 0.012;
  emitters.forEach((e) => e.update(dt));
  windowMat.emissiveIntensity = night * 1.4;
  A.updateWindows(night, t, NIGHTLIGHTS.hour);
  NIGHTLIGHTS.lantern.emissiveIntensity = 0.25 + night * 1.5;
  NIGHTLIGHTS.lotus.emissiveIntensity = night * 0.32;
  NIGHTLIGHTS.lamp.emissiveIntensity = night * 3;
  NIGHTLIGHTS.lights.forEach(([L, k]) => (L.intensity = night * k));
  lampHead.emissiveIntensity = night * 2.2;
  lampLights.forEach((L) => (L.intensity = night * 18));
  signs.forEach((m) => (m.emissiveIntensity = night * 0.35));
  stars.material.opacity = Math.max(0, night - 0.2) * 1.1;
}

/* walls, pillars, counters… of everything built above become solid for walking */
bakeSolids([scene, ...scene.children.slice(CHILD0)]);
