/* Street & beach dressing: beach umbrellas with deck chairs, kayaks and float rings on the sand, zebra crossings,
   street bins and a bánh mì cart. Every piece is placed by rule (off the asphalt, on dry sand, clear of other
   solids and of the spots the game uses) so nothing overlaps; all of it is merged by material. */
import { THREE, scene, rand, LOW, canvasTex, colliders } from "./core.js";
import { H, ROADS, ROAD_HALF, SIDEWALK, ROAD_NAMES, polyDist, coastDist, roadEdge, PLACES as P, TRAILS, JUNCTIONS } from "./terrain.js";
import { VROWS } from "./village.js";
import * as A from "./arch.js";
import { bakeSolids, nearSolids } from "./solids.js";

const R = rand(4242);
let QLOW = LOW; try { QLOW = QLOW || JSON.parse(localStorage.getItem("nt-settings") || "{}").q === "low"; } catch (e) {}
const root = new THREE.Group(); root.name = "props"; scene.add(root);
const B = A.builder();
const M = (c, o) => A.M.flat(c, o);
const white = M(0xf4f1ea), wood = M(0x9a6a3e), alu = M(0xc9ced3, { metalness: 0.6, roughness: 0.35 }), dark = M(0x2a2a2a);
const CANOPY = [[0xe2463a, 0xf4f1ea], [0x2f6fd0, 0xf4f1ea], [0xf2b52e, 0x2fa36b], [0x2ab3b1, 0xf4f1ea]];
const taken = [];   // our own footprints, so two props never land on each other
const KEEP = [{ x: -47, z: 80, r: 5 }, { x: 0, z: 85, r: 4 }, { x: 7.5, z: 65, r: 3 }, { x: 5.2, z: 63, r: 3.2 }, { x: 30, z: 64, r: 4 }, { x: 44, z: 46, r: 5 }, { x: P.fishing?.x ?? -45, z: P.fishing?.z ?? 76, r: 7 }];
function clear(x, z, r) {
  if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)) return false;
  if (KEEP.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + r)) return false;
  if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + 0.3)) return false;   // palm trunks, posts, NPC spots
  return !nearSolids(x, z, r + 0.4).some((b) => {
    const dx = x - b.x, dz = z - b.z, lx = Math.abs(dx * b.c - dz * b.s), lz = Math.abs(dx * b.s + dz * b.c);
    return lx < b.hw + r && lz < b.hd + r;
  });
}
const mark = (x, z, r) => taken.push({ x, z, r });

/* ---------- beach: umbrella + two deck chairs ---------- */
function canopyGeo(r, h, seg, odd) {   // alternate wedges of a cone, so two materials give the stripes
  const g = new THREE.ConeGeometry(r, h, seg, 1, true), pos = g.attributes.position, idx = [];
  const src = g.index.array;
  for (let i = 0; i < src.length; i += 3) { const a = Math.atan2(pos.getZ(src[i]) + pos.getZ(src[i + 1]) + pos.getZ(src[i + 2]), pos.getX(src[i]) + pos.getX(src[i + 1]) + pos.getX(src[i + 2]));
    const k = Math.floor(((a + Math.PI) / (Math.PI * 2)) * seg) % 2; if (k === odd) idx.push(src[i], src[i + 1], src[i + 2]); }
  g.setIndex(idx); return g;
}
const canM = CANOPY.map(([a, b]) => [M(a, { side: THREE.DoubleSide }), M(b, { side: THREE.DoubleSide })]);
function umbrellaSet(x, z, rot, k) {
  const y = H(x, z), c = Math.cos(rot), s = Math.sin(rot);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  B.cyl(wood, 0.04, 0.05, 2.5, x, y + 1.25, z, 6);
  for (const odd of [0, 1]) { const g = canopyGeo(1.5, 0.55, 12, odd); g.translate(x, y + 2.55, z); B.geo(canM[k % canM.length][odd], g); }
  B.soft = true; B.cyl(dark, 0.06, 0.06, 0.08, x, y + 2.86, z, 6); B.soft = false;
  for (const side of [-1, 1]) {   // two loungers, backs up, facing the sea
    const [cx, cz] = at(side * 0.85, 0.3);
    B.box(alu, 0.62, 0.05, 1.7, cx, y + 0.32, cz, rot);
    for (const [fx, fz] of [[-0.28, -0.75], [0.28, -0.75], [-0.28, 0.75], [0.28, 0.75]]) { const [px, pz] = [cx + fx * c + fz * s, cz - fx * s + fz * c]; B.soft = true; B.box(alu, 0.04, 0.3, 0.04, px, y + 0.15, pz, rot); B.soft = false; }
    const cush = M([0xf4f1ea, 0x2f6fd0, 0xe2463a, 0x2ab3b1][(k + side + 2) % 4]);
    B.soft = true;
    B.box(cush, 0.56, 0.07, 1.1, cx + 0.32 * s, y + 0.38, cz + 0.32 * c, rot);
    const [bx, bz] = [cx - 0.55 * s, cz - 0.55 * c];
    B.box(cush, 0.56, 0.07, 0.7, bx, y + 0.6, bz, rot, -0.75);
    B.soft = false;
  }
  if (R() < 0.6) { const [tx, tz] = at(0, 1.4); B.soft = true; B.box(M(0xffffff), 0.5, 0.03, 0.9, tx, y + 0.02, tz, rot + 0.3); B.soft = false; }   // towel on the sand
}
let sets = 0;
for (let x = -30; x <= 40 && sets < (QLOW ? 4 : 8); x += 4 + R() * 2) {
  if (Math.abs(x) < 4) continue;   // keep the pier walk open
  let best = null;
  for (let z = 74; z < 100; z += 0.4) { const cd = coastDist(x, z); if (cd < 5.4 && cd > 3.6) { best = z; break; } }
  if (best == null) continue;
  const z = best;
  if (roadEdge(x, z)[0] < 3 || H(x, z) < 0.3 || !clear(x, z, 1.9)) { x -= 2.5; continue; }   // try again a little further on
  const rot = Math.atan2(x, z);   // the shore is roughly a circle round the origin, so outward = towards the sea
  umbrellaSet(x, z, rot, sets); mark(x, z, 1.9); sets++;   // loungers' seats face local +z = straight out to sea
}

/* ---------- kayaks and float rings near the waterline ---------- */
const hullM = [M(0xf2b52e), M(0xe2463a), M(0x2ab3b1)];
function kayak(x, z, rot, m) {
  const y = H(x, z) + 0.17;
  const g = new THREE.SphereGeometry(0.5, 14, 8); g.scale(0.7, 0.36, 3.2); g.rotateY(rot); g.translate(x, y, z); B.geo(m, g);
  const ck = new THREE.CylinderGeometry(0.26, 0.26, 0.06, 12); ck.scale(1, 1, 1.6); ck.rotateY(rot); ck.translate(x, y + 0.17, z); B.geo(dark, ck);
  B.soft = true; const pd = new THREE.CylinderGeometry(0.025, 0.025, 2.1, 5); pd.rotateZ(Math.PI / 2); pd.rotateY(rot + 0.4); pd.translate(x, y + 0.24, z); B.geo(M(0x3a3a3a), pd); B.soft = false;
}
const ringM = [M(0xe2463a), M(0xf4f1ea)];
function ring(x, z, tilt) {
  const y = H(x, z);
  for (let i = 0; i < 4; i++) { const g = new THREE.TorusGeometry(0.34, 0.1, 8, 6, Math.PI / 2); g.rotateZ((i * Math.PI) / 2); g.rotateX(Math.PI / 2 - tilt); g.translate(x, y + 0.12 + Math.sin(tilt) * 0.3, z); B.geo(ringM[i % 2], g); }
}
let ky = 0;
for (const x of [-24, -9, 18, 31, -16, 26, -28, 9, 36, -5, 22]) {
  if (ky >= 4) break;
  let z0 = null; for (let z = 76; z < 100; z += 0.3) { const cd = coastDist(x, z); if (cd < 2.2 && cd > 0.9) { z0 = z; break; } }
  if (z0 == null || !clear(x, z0, 0.6) || H(x, z0) < 0.1) continue;
  kayak(x, z0, Math.atan2(x, z0) + Math.PI / 2 + 0.12, hullM[ky % 3]); mark(x, z0, 1.7); ky++;   // lies along the shore, below the umbrellas
  const rx = x + 1.3, rz = z0 - 0.4; if (clear(rx, rz, 0.5)) { ring(rx, rz, 0.2); mark(rx, rz, 0.5); }
}

/* ---------- zebra crossings on the beach road ---------- */
const zebra = new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
function crossing(x) {
  const pts = ROADS[0]; let i = 0; while (i < pts.length - 2 && pts[i + 1].x < x) i++;
  const a = pts[i], b = pts[i + 1], t = (x - a.x) / (b.x - a.x || 1), cz = a.z + (b.z - a.z) * t, ang = Math.atan2(b.z - a.z, b.x - a.x);
  const n = Math.floor((ROAD_HALF[0] - 0.3) / 0.72);
  for (let k = -n; k <= n; k++) {   // stripes run along the road, spaced across it (the median opens at the crossing)
    const off = k * 0.72, sx = x - Math.sin(ang) * off, sz = cz + Math.cos(ang) * off;
    const g = new THREE.PlaneGeometry(1.6, 0.38); g.rotateX(-Math.PI / 2); g.rotateY(-ang); g.translate(sx, H(sx, sz) + 0.085, sz); B.geo(zebra, g);
  }
}
for (const x of [-12.5, 13]) crossing(x);

/* ---------- street bins along the beach-road sidewalk (land side) ---------- */
const binM = [M(0x2f8f4e), M(0xf2a12e)];
let bins = 0;
for (let x = -32; x <= 40; x += 11) {
  const pts = ROADS[0]; let i = 0; while (i < pts.length - 2 && pts[i + 1].x < x) i++;
  const a = pts[i], b = pts[i + 1], t = (x - a.x) / (b.x - a.x || 1), cz = a.z + (b.z - a.z) * t - (ROAD_HALF[0] + 0.9);
  if (Math.abs(x) < 3 || !clear(x, cz, 0.45)) continue;
  const [re] = roadEdge(x, cz); if (re < 0.6 || re > 2.2) continue;
  const y = H(x, cz), m = binM[bins % 2];
  B.box(m, 0.55, 0.8, 0.5, x, y + 0.42, cz); B.box(A.M.flat(0x1f5a32), 0.6, 0.07, 0.56, x, y + 0.86, cz);
  B.soft = true; B.cyl(dark, 0.09, 0.09, 0.03, x - 0.2, y + 0.1, cz + 0.26, 8, Math.PI / 2); B.cyl(dark, 0.09, 0.09, 0.03, x + 0.2, y + 0.1, cz + 0.26, 8, Math.PI / 2); B.soft = false;
  mark(x, cz, 0.45); bins++;
}

/* ---------- bánh mì cart at the plaza edge ---------- */
export const PCART = { x: null, z: null };
const signTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = "#d9822b"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = "900 34px Manrope, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("BÁNH MÌ", w / 2, h / 2 + 2); });
function cart(x, z, rot) {
  const y = H(x, z), c = Math.cos(rot), s = Math.sin(rot), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const body = M(0x2f6fd0), glass = new THREE.MeshStandardMaterial({ color: 0xcfe8f2, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 });
  B.box(body, 1.5, 0.7, 0.75, x, y + 0.65, z, rot);
  B.soft = true;
  B.box(glass, 1.4, 0.6, 0.65, x, y + 1.3, z, rot);
  B.box(alu, 1.46, 0.04, 0.7, x, y + 1.62, z, rot);
  for (let i = 0; i < 6; i++) { const [bx, bz] = at(-0.5 + i * 0.2, 0); B.cyl(M(0xd9a05b), 0.06, 0.06, 0.4, bx, y + 1.1, bz, 7, Math.PI / 2, rot); }
  for (const sd of [-1, 1]) { const [wx, wz] = at(sd * 0.5, 0.4); B.cyl(dark, 0.22, 0.22, 0.08, wx, y + 0.22, wz, 12, Math.PI / 2, 0); }
  B.soft = false;
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }));
  const [sx, sz] = at(0, 0.385); sg.position.set(sx, y + 0.75, sz); sg.rotation.y = rot; root.add(sg);
  // a small parasol over it
  const [ux, uz] = at(0.85, -0.2); B.cyl(wood, 0.03, 0.03, 2.3, ux, y + 1.15, uz, 6);
  for (const odd of [0, 1]) { const g = canopyGeo(1.1, 0.4, 10, odd); g.translate(ux, y + 2.35, uz); B.geo(canM[2][odd], g); }
}
for (const [dx, dz] of [[-4, -6.5], [9.5, 5.5], [8, 4], [-8.5, 7]]) {
  const cx = P.plaza.x + dx, cz = P.plaza.z + dz;
  if (clear(cx, cz, 1.3) && roadEdge(cx, cz)[0] > 0.8) { cart(cx, cz, 0); mark(cx, cz, 1.3); PCART.x = cx; PCART.z = cz; break; }
}

/* ---------- places for the "making a life" systems: ward office, clothes stall, public shower, pull-up bars, book cabinet ---------- */
export const LIFE = {};
const txtTex = (text, bg, fg, w = 512, h = 96) => canvasTex(w, h, (g, cw, ch) => { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); g.fillStyle = fg; g.font = `900 ${Math.min(ch * 0.5, (cw * 1.6) / text.length)}px Manrope, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, cw / 2, ch / 2 + 2); });
function signAt(text, bg, fg, x, y, z, ry, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: txtTex(text, bg, fg), roughness: 0.6 }));
  m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
}
const place = (x, z, ry) => { const y = H(x, z); B.matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1)); return y; };
const front = (x, z, ry, d) => ({ x: x + Math.sin(ry) * d, z: z + Math.cos(ry) * d });
// ward office (UBND phường): yellow walls, red tile roof, flag, steps; faces the east street from behind its north sidewalk
{
  const x = 20.5, z = 44.6, ry = 0, y = place(x, z, ry), wall = A.M.wall(0xf2d16b), trim2 = M(0xf4efe4);
  B.box(M(0xcfc6b4), 8.2, 0.9, 6.2, 0, -0.2, 0);                         // plinth
  B.box(wall, 7.6, 3.4, 5.4, 0, 1.95, 0);
  for (const sx of [-3.55, -1.2, 1.2, 3.55]) B.box(trim2, 0.4, 3.4, 0.4, sx, 1.95, 2.75);   // pilasters on the front
  B.box(trim2, 8, 0.3, 0.6, 0, 3.75, 2.75);                              // cornice
  A.tileRoof(B, 7.6, 5.4, 1.6, 3.65, { color: 0xc8553a, wall });
  A.doorAt(B, 0, 0.25, 2.72, 1.5, 2.3);
  for (const wx of [-2.4, 2.4]) A.windowAt(B, wx, 1.95, 2.72, 1.1, 1.2, { shutters: false });
  for (let i = 0; i < 3; i++) B.box(M(0xd9d2c4), 2.6 - i * 0.3, 0.16, 0.45, 0, 0.17 - i * 0.16 + 0.32, 3.45 - i * 0.4);   // steps
  B.cyl(alu, 0.05, 0.06, 7, 3.4, 3.5, 4.2, 8);                           // flag pole in front
  B.matrix = null;
  const fp = front(x, z, ry, 2.95);
  signAt("UBND PHƯỜNG LỘC THỌ", "#b3261e", "#ffe14d", fp.x, y + 3.15, fp.z, ry, 4.6, 0.55);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: canvasTex(96, 64, (g, w, h) => { g.fillStyle = "#da251d"; g.fillRect(0, 0, w, h); g.fillStyle = "#ffcd00"; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 9 : 22; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill(); }) }));
  const fl = front(x + 3.4, z, ry, 4.2); flag.position.set(fl.x + 0.75, y + 6.4, fl.z); root.add(flag);
  // a glass-fronted notice board for job ads next to the door
  place(x, z, ry); B.box(M(0x2f3a40), 1.6, 1.1, 0.12, -1.8, 1.25, 3.05); B.cyl(M(0x2f3a40), 0.04, 0.04, 0.8, -2.5, 0.4, 3.05, 6); B.cyl(M(0x2f3a40), 0.04, 0.04, 0.8, -1.1, 0.4, 3.05, 6); B.matrix = null;
  const nb = front(x - 1.8, z, ry, 3.12); signAt("TIN TUYỂN DỤNG", "#ffffff", "#1f6fb5", nb.x, y + 1.25, nb.z, ry, 1.45, 0.95);
  LIFE.office = { ...front(x, z, ry, 4.3), y: y + 0.3, board: { ...front(x - 1.8, z, ry, 3.9) } };
  mark(x, z, 4.4);
}
// clothes stall (sạp quần áo) at the south end of the plaza axis, opening onto the road
{
  const x = 4.2, z = 48, ry = -Math.PI / 2, y = place(x, z, ry), pole = M(0x4a4f55, { metalness: 0.4 });
  for (const [px, pz] of [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]]) B.cyl(pole, 0.04, 0.04, 2.5, px, 1.25, pz, 6);
  B.soft = true;
  B.box(M(0x2f6fd0, { side: THREE.DoubleSide }), 3.2, 0.05, 2.4, 0, 2.55, 0.1, 0, 0.12);
  B.box(M(0x9a9388), 2.8, 0.04, 0.04, 0, 1.9, -0.6);
  const SH = [0xe2463a, 0xffffff, 0x2ab3b1, 0xf2b52e, 0x2f6fd0, 0x7a8f5a, 0xff8fb1, 0x1f2a36];
  for (let i = 0; i < 8; i++) { const sx = -1.2 + i * 0.34; B.box(M(SH[i]), 0.3, 0.55, 0.05, sx, 1.58, -0.6); B.box(M(SH[i]), 0.42, 0.14, 0.05, sx, 1.78, -0.6); }
  B.soft = false;
  B.box(M(0x8a6a4a), 2.6, 0.75, 0.8, 0, 0.4, 0.55);                       // folding table with folded shirts
  B.soft = true; for (let i = 0; i < 6; i++) B.box(M(SH[(i + 3) % 8]), 0.32, 0.12, 0.28, -1 + i * 0.4, 0.83, 0.55); B.soft = false;
  B.matrix = null;
  const sp = front(x, z, ry, 1.25); signAt("QUẦN ÁO GIÁ RẺ", "#2f6fd0", "#ffffff", sp.x, y + 2.25, sp.z, ry, 2.2, 0.36);
  LIFE.stall = { ...front(x, z, ry, 2.1), y };
  mark(x, z, 1.8);
}
// public fresh-water shower on the beach, west of the pier
{
  const x = -5, z = 86.6, ry = Math.atan2(x, z) + Math.PI, y = place(x, z, ry), tile = M(0x9fd3e0);
  B.box(tile, 2.2, 0.15, 1.6, 0, 0.08, 0);
  B.soft = true; B.box(M(0xf4f1ea), 0.1, 1.7, 1.6, -1.05, 0.95, 0); B.box(M(0xf4f1ea), 0.1, 1.7, 1.6, 1.05, 0.95, 0); B.soft = false;
  for (const sx of [-0.5, 0.5]) { B.cyl(alu, 0.035, 0.035, 2.3, sx, 1.15, -0.6, 6); B.soft = true; B.box(alu, 0.04, 0.04, 0.4, sx, 2.28, -0.42); B.cyl(alu, 0.1, 0.06, 0.06, sx, 2.24, -0.24, 8); B.soft = false; }
  B.matrix = null;
  const sp = front(x, z, ry, -0.65); signAt("TẮM NƯỚC NGỌT · 5.000Đ", "#0b6e8a", "#ffffff", sp.x, y + 2.05, sp.z, ry, 1.7, 0.3);
  LIFE.shower = { ...front(x, z, ry, 1.3), y };
  mark(x, z, 1.4);
}
// pull-up bars and parallel bars east of the pier
{
  const x = 5.5, z = 86.6, ry = Math.atan2(x, z), y = place(x, z, ry), steel = M(0x3a6f8a, { metalness: 0.5, roughness: 0.4 });
  for (const sx of [-0.8, 0.8]) B.cyl(steel, 0.05, 0.05, 2.3, sx, 1.15, 0, 8);
  B.soft = true; B.cyl(steel, 0.025, 0.025, 1.6, 0, 2.2, 0, 8, 0, Math.PI / 2); B.soft = false;
  for (const sz of [-0.25, 0.25]) for (const sx of [0.45, 1.35]) B.cyl(steel, 0.035, 0.035, 1.1, sx + 0.6, 0.55, sz + 1.2, 6);
  B.soft = true; for (const sz of [-0.25, 0.25]) B.cyl(steel, 0.025, 0.025, 1.1, 1.5, 1.1, sz + 1.2, 6, 0, Math.PI / 2); B.soft = false;
  B.matrix = null;
  LIFE.bar = { ...front(x, z, ry, 1.0), y, rot: ry };
  mark(x, z, 1.6);
}
// a community book cabinet on the plaza axis
{
  const x = -3.6, z = 51, ry = Math.PI / 2, y = place(x, z, ry), woodD = M(0x7a4a2a);
  B.box(woodD, 1.2, 1.7, 0.5, 0, 0.95, 0);
  B.soft = true;
  const BK = [0xd8342c, 0x2f6fd0, 0xf2b52e, 0x2fa36b, 0xf4f1ea, 0x6c4ab6];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) B.box(M(BK[(i + r * 2) % 6]), 0.12, 0.3 + ((i * 7 + r) % 3) * 0.04, 0.3, -0.42 + i * 0.14, 0.45 + r * 0.48, 0.12);
  B.box(new THREE.MeshStandardMaterial({ color: 0xcfe8f2, transparent: true, opacity: 0.3, roughness: 0.05 }), 1.1, 1.5, 0.02, 0, 0.95, 0.27);
  B.box(woodD, 1.4, 0.12, 0.65, 0, 1.86, 0.05);
  B.soft = false;
  B.matrix = null;
  const sp = front(x, z, ry, 0.29); signAt("TỦ SÁCH CỘNG ĐỒNG", "#2f8f4e", "#ffffff", sp.x, y + 2.05, sp.z, ry, 1.3, 0.24);
  LIFE.books = { ...front(x, z, ry, 1.2), y };
  mark(x, z, 1.0);
}

// a small bank branch with an ATM, on the east street
{
  const x = 47, z = 61.2, ry = 0, y = place(x, z, ry), white = A.M.wall(0xf1f3f2), teal = M(0x0f6e6a), glassM = new THREE.MeshStandardMaterial({ color: 0x9fc7d6, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.55 });
  B.box(M(0xbfc4c2), 5.6, 0.7, 4.6, 0, -0.1, 0);
  B.box(white, 5.2, 3.6, 4.2, 0, 2, 0);
  B.box(teal, 5.6, 0.7, 4.6, 0, 4.1, 0);                                    // flat roof band
  B.box(teal, 0.35, 3.6, 0.3, -2.45, 2, 2.15); B.box(teal, 0.35, 3.6, 0.3, 2.45, 2, 2.15);
  B.soft = true; B.box(glassM, 3.2, 2.5, 0.06, -0.4, 1.5, 2.12); B.soft = false;   // glass shopfront
  B.box(M(0x2f3a40, { metalness: 0.5 }), 3.3, 0.08, 0.1, -0.4, 2.78, 2.14);
  B.box(M(0x2f3a40, { metalness: 0.5 }), 0.06, 2.5, 0.1, 0.4, 1.5, 2.14);
  for (let i = 0; i < 2; i++) B.box(M(0xd9d2c4), 2 - i * 0.3, 0.14, 0.4, -0.4, 0.3 - i * 0.14, 2.45 + i * 0.35);
  // ATM booth on the right
  B.box(M(0xdfe4e6), 0.9, 1.7, 0.5, 1.85, 1.1, 2.42); B.box(M(0x1d2a33), 0.5, 0.36, 0.04, 1.85, 1.45, 2.68); B.box(M(0x0f6e6a), 0.9, 0.18, 0.52, 1.85, 2.02, 2.42);
  B.matrix = null;
  const sp = front(x, z, ry, 2.42); signAt("NGÂN HÀNG · TIẾT KIỆM", "#0f6e6a", "#ffffff", sp.x, y + 4.1, sp.z, ry, 4.6, 0.6);
  const at = front(x + 1.85, z, ry, 2.71); signAt("ATM 24/7", "#0f6e6a", "#ffe14d", at.x, y + 2.02, at.z, ry, 0.85, 0.16);
  LIFE.bank = { ...front(x - 0.4, z, ry, 3.6), y };
  mark(x, z, 3.1);
}

// open-air fighting ring on the sand of the west beach, below the promenade: low wooden stage, rope on the sea side, banners, a drum
{
  const x = -20, z = 89, y = place(x, z, 0), wood = M(0x9a6b3c), red = M(0xc8322b), gold = M(0xf2c14e), post = M(0x5a3a22);
  B.soft = true;
  B.box(wood, 12.4, 0.2, 5.2, 0, 0.1, 0);                                    // stage
  B.box(M(0xb0412f), 11.6, 0.02, 4.4, 0, 0.21, 0);                           // red mat
  B.box(M(0xf2e3c0), 11.6, 0.025, 0.08, 0, 0.215, 2.1); B.box(M(0xf2e3c0), 11.6, 0.025, 0.08, 0, 0.215, -2.1);
  for (const sx of [-6, 6]) for (const sz of [-2.5, 2.5]) B.cyl(post, 0.08, 0.09, 1.4, sx, 0.9, sz, 8);
  for (const h of [0.75, 1.15]) { B.box(red, 12, 0.04, 0.04, 0, h, -2.5); B.box(red, 0.04, 0.04, 5, -6, h, 0); B.box(red, 0.04, 0.04, 5, 6, h, 0); }
  // banner poles at both ends, with a cloth between them
  for (const sx of [-6.6, 6.6]) { B.cyl(post, 0.07, 0.08, 4.6, sx, 2.3, -2.9, 8); B.cyl(gold, 0.13, 0.13, 0.22, sx, 4.68, -2.9, 10); }
  B.box(red, 12.8, 0.9, 0.05, 0, 3.9, -2.9);
  // drum on its stand
  B.cyl(M(0x8a2a1e), 0.42, 0.42, 0.6, 6.9, 0.9, -1.2, 14, 0, Math.PI / 2); B.cyl(M(0xe9d7b0), 0.4, 0.4, 0.62, 6.9, 0.9, -1.2, 14, 0, Math.PI / 2);
  B.box(post, 0.08, 0.7, 0.08, 6.9, 0.35, -1.55); B.box(post, 0.08, 0.7, 0.08, 6.9, 0.35, -0.85);
  B.soft = false;
  B.matrix = null;
  const bn = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 0.8), new THREE.MeshStandardMaterial({ map: txtTex("VÕ ĐÀI TRẦM HƯƠNG · GIAO LƯU VÕ CỔ TRUYỀN", "#c8322b", "#ffe14d", 1024, 64), roughness: 0.7 }));
  bn.position.set(x, y + 3.9, z - 2.86); root.add(bn);
  LIFE.dojo = { x, z, y: y + 0.22, ang: Math.PI / 2, gate: { x: x + 7.6, z: z - 1.2 } };
  mark(x, z, 5);
}

/* ---------- road furniture on the beach road: bus shelters, keep-right bollards on the median noses,
   pedestrian-crossing signs, a street-name sign at the plaza junction (traffic lights live in traffic.js) ---------- */
export const BUS_STOPS = [];
function roadAt(x) {
  const pts = ROADS[0]; let i = 0; while (i < pts.length - 2 && pts[i + 1].x < x) i++;
  const a = pts[i], b = pts[i + 1], t = (x - a.x) / (b.x - a.x || 1);
  return { z: a.z + (b.z - a.z) * t, ang: Math.atan2(b.z - a.z, b.x - a.x) };
}
const plateGeo = (w, h, x, y, z, ry) => { const g = new THREE.PlaneGeometry(w, h); g.rotateY(ry); g.translate(x, y, z); return g; };
const discGeo = (r, x, y, z, ry) => { const g = new THREE.CircleGeometry(r, 20); g.rotateY(ry); g.translate(x, y, z); return g; };
const texM = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, side: THREE.DoubleSide });
const busTex = canvasTex(128, 160, (g, w, h) => {
  g.fillStyle = "#1d5fb4"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.fillRect(6, 6, w - 12, h - 12); g.fillStyle = "#1d5fb4"; g.fillRect(12, 12, w - 24, h - 24);
  g.fillStyle = "#fff"; g.beginPath(); g.roundRect(30, 26, 68, 58, 10); g.fill(); g.fillStyle = "#1d5fb4"; g.fillRect(38, 34, 52, 22);
  g.fillStyle = "#fff"; g.beginPath(); g.arc(44, 88, 8, 0, 7); g.arc(84, 88, 8, 0, 7); g.fill();
  g.font = "900 22px Manrope, sans-serif"; g.textAlign = "center"; g.fillText("XE BUÝT", w / 2, 128);
});
const posterTex = canvasTex(128, 192, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#2ab3b1"); gr.addColorStop(1, "#f6a84b"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(w / 2, 70, 30, 0, 7); g.fill();
  g.fillStyle = "#0b6e8a"; g.fillRect(0, 118, w, 74); g.fillStyle = "#fff"; g.font = "900 19px Manrope, sans-serif"; g.textAlign = "center";
  g.fillText("NHA TRANG", w / 2, 146); g.font = "700 13px Manrope, sans-serif"; g.fillText("Biển xanh · Nắng vàng", w / 2, 170);
});
const routeTex = canvasTex(256, 96, (g, w, h) => {
  g.fillStyle = "#f4f1ea"; g.fillRect(0, 0, w, h); g.fillStyle = "#1d5fb4"; g.fillRect(0, 0, w, 30);
  g.fillStyle = "#fff"; g.font = "900 20px Manrope, sans-serif"; g.textAlign = "center"; g.fillText("TUYẾN 4 · 5:30 – 20:00", w / 2, 22);
  g.fillStyle = "#1f2a36"; g.font = "700 16px Manrope, sans-serif"; g.fillText("Chợ Đầm · Quảng trường · Hòn Chồng", w / 2, 58); g.fillText("10–15 phút/chuyến", w / 2, 82);
});
const pedTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = "#1d5fb4"; g.fillRect(0, 0, w, h); g.strokeStyle = "#fff"; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(64, 16); g.lineTo(114, 110); g.lineTo(14, 110); g.closePath(); g.fill();
  g.fillStyle = "#1f2a36"; g.fillRect(28, 96, 72, 5); for (let i = 0; i < 4; i++) g.fillRect(34 + i * 17, 103, 9, 4);
  g.beginPath(); g.arc(66, 42, 7, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = "#1f2a36"; g.lineCap = "round";
  g.beginPath(); g.moveTo(64, 52); g.lineTo(60, 72); g.lineTo(50, 92); g.moveTo(60, 72); g.lineTo(72, 92); g.moveTo(54, 62); g.lineTo(74, 64); g.stroke();
});
const keepTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = "#fff"; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill(); g.fillStyle = "#1d5fb4"; g.beginPath(); g.arc(64, 64, 57, 0, 7); g.fill();
  g.strokeStyle = "#fff"; g.lineWidth = 12; g.lineCap = "round"; g.beginPath(); g.moveTo(44, 44); g.lineTo(80, 80); g.stroke();
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(90, 90); g.lineTo(58, 88); g.lineTo(88, 58); g.closePath(); g.fill();
});
const streetTex = (name) => canvasTex(512, 96, (g, w, h) => {
  g.fillStyle = "#1f6b3a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#fff"; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = "#fff"; g.font = `900 ${Math.min(44, 760 / name.length)}px Manrope, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name.toUpperCase(), w / 2, h / 2 + 2);
});
const streetMs = {};
const streetMat = (name) => (streetMs[name] ||= texM(streetTex(name)));
const busM = texM(busTex), posterM = texM(posterTex), routeM = texM(routeTex), pedM = texM(pedTex), keepM = texM(keepTex), streetM = streetMat("Trần Phú");
const poleM = M(0x9aa1a8, { metalness: 0.5, roughness: 0.4 }), tealM = M(0x0f6e6a), yellowM = M(0xf2c12e), blackM = M(0x1f1f1f);
const glassM2 = new THREE.MeshStandardMaterial({ color: 0xbfe0ea, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35 });
const at = (x, z, ry, lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];

// a bus shelter on a sidewalk, its open side facing the road (side -1: land sidewalk, +1: sea promenade)
function shelter(x0, side) {
  for (let k = 0; k < 9; k++) {   // nearest free stretch of sidewalk within 6 m: 0, +1.5, -1.5, +3, …
    const dx = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 1.5;
    const x = x0 + dx, r = roadAt(x), z = r.z + side * (ROAD_HALF[0] + 2.1);
    if (x < -35 || x > 40) continue;
    // the footprint is a 4.4 × 1.8 strip along the kerb: test it as three overlapping circles, plus the sign pole
    if (![-1.6, 0, 1.6].every((lx) => clear(x + lx, z, 1.0)) || !clear(x + side * 2.6, z - side * 0.95, 0.3)) continue;
    const ry = side < 0 ? 0 : Math.PI, y = place(x, z, ry);
    for (const px of [-1.95, 1.95]) { B.cyl(poleM, 0.05, 0.05, 2.5, px, 1.25, -0.62, 8); B.cyl(poleM, 0.05, 0.05, 2.5, px, 1.25, 0.62, 8); }
    B.soft = true;
    B.box(tealM, 4.4, 0.1, 1.8, 0, 2.55, 0.05);                         // roof
    B.box(tealM, 4.4, 0.28, 0.06, 0, 2.38, 0.95);                       // fascia
    B.soft = false;
    B.box(glassM2, 3.8, 1.7, 0.04, 0, 1.2, -0.64);                      // glass back
    B.box(poleM, 0.06, 1.9, 1.2, 1.95, 1.2, 0);                         // side frame with the poster
    B.box(wood, 2.8, 0.08, 0.42, -0.3, 0.48, -0.34);                    // bench
    B.box(poleM, 0.06, 0.45, 0.36, -1.5, 0.24, -0.34); B.box(poleM, 0.06, 0.45, 0.36, 0.9, 0.24, -0.34);
    B.matrix = null;
    const [ax, az] = at(x, z, ry, 1.89, 0), [bx, bz] = at(x, z, ry, 2.01, 0);
    B.geo(posterM, plateGeo(1.1, 1.7, ax, y + 1.2, az, ry - Math.PI / 2)); B.geo(posterM, plateGeo(1.1, 1.7, bx, y + 1.2, bz, ry + Math.PI / 2));
    const [rx, rz] = at(x, z, ry, -0.4, -0.61); B.geo(routeM, plateGeo(1.5, 0.56, rx, y + 1.65, rz, ry));
    // the stop's sign on its own pole at the kerb end
    const [sx, sz] = at(x, z, ry, -2.6, 0.95);
    place(sx, sz, ry); B.cyl(poleM, 0.045, 0.045, 2.9, 0, 1.45, 0, 8); B.matrix = null;
    B.geo(busM, plateGeo(0.48, 0.6, sx, y + 2.55, sz, ry + Math.PI / 2)); B.geo(busM, plateGeo(0.48, 0.6, sx, y + 2.55, sz, ry - Math.PI / 2));
    mark(x, z, 2.6); mark(sx, sz, 0.4);
    BUS_STOPS.push({ x, z, ry, y, wait: at(x, z, ry, -0.3, -0.05) });
    return;
  }
}
shelter(-33, -1);   // the open stretch of land sidewalk west of the shops (never in front of a shop door)
shelter(26, 1);

// the median: a yellow-and-black bollard and a keep-right sign on each nose, facing the traffic that meets it
for (const [nx, face] of [[-33, -1], [-14.9, 1], [-10.1, -1], [-5, 1], [5, -1], [10.6, 1], [15.4, -1], [40, 1]]) {
  const x = nx - face * 0.55, r = roadAt(x), z = r.z, y = H(x, z) + 0.24;
  for (let k = 0; k < 4; k++) B.cyl(k % 2 ? blackM : yellowM, 0.11, 0.11, 0.2, x + face * 0.2, y + 0.1 + k * 0.2, z, 10);
  B.soft = true; B.cyl(poleM, 0.035, 0.035, 1.7, x - face * 0.15, y + 0.85, z, 6); B.soft = false;
  const ry = face < 0 ? -Math.PI / 2 : Math.PI / 2;
  B.geo(keepM, discGeo(0.3, x - face * 0.15 + face * 0.04, y + 1.55, z, ry));
}

// pedestrian-crossing signs at the kerb ends of the two zebra crossings
for (const xc of [-12.5, 13]) {
  const r = roadAt(xc);
  for (const [dx, side] of [[1.4, 1], [-1.4, -1]]) {
    const x = xc + dx, z = r.z + side * (ROAD_HALF[0] + 0.45), y = H(x, z);
    if (!clear(x, z, 0.25)) continue;
    B.cyl(poleM, 0.045, 0.045, 2.6, x, y + 1.3, z, 8);
    B.geo(pedM, plateGeo(0.6, 0.6, x - 0.05, y + 2.3, z, -Math.PI / 2)); B.geo(pedM, plateGeo(0.6, 0.6, x + 0.05, y + 2.3, z, Math.PI / 2));
    mark(x, z, 0.35);
  }
}

// the street-name sign on the corner of the plaza junction
{
  const x = -5.8, r = roadAt(x), z = r.z - (ROAD_HALF[0] + 0.5), y = H(x, z);
  if (clear(x, z, 0.3)) {
    B.cyl(M(0x2a2f33), 0.06, 0.07, 3.4, x, y + 1.7, z, 8);
    B.box(M(0x2a2f33), 0.06, 0.06, 1.5, x, y + 3.2, z + 0.2, 0, 0, 0);
    B.geo(streetM, plateGeo(1.6, 0.3, x, y + 3.05, z + 0.02, 0));
    mark(x, z, 0.35);
  }
}

// street-name signs where each town street begins (and where Yersin meets 2/4): a green blade parallel to the street
function nameSign(ri, fromEnd) {
  const r = ROADS[ri], n = r.length, i0 = fromEnd ? n - 1 : 0, step = fromEnd ? -1 : 1;
  for (let k = 3; k < 9; k++) for (const sd of [1, -1]) {
    const p = r[i0 + step * k], q = r[i0 + step * (k + 1)];
    if (!p || !q) continue;
    const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, off = ROAD_HALF[ri] + 0.55;
    const x = p.x + nx * off * sd, z = p.z + nz * off * sd;
    if (roadEdge(x, z)[0] < 0.4 || !clear(x, z, 0.35)) continue;
    const y = H(x, z), ry = Math.atan2(nx, nz);
    B.cyl(M(0x2a2f33), 0.06, 0.07, 3.4, x, y + 1.7, z, 8);
    const m = streetMat(ROAD_NAMES[ri]);
    B.geo(m, plateGeo(1.6, 0.3, x + nx * 0.03, y + 3.05, z + nz * 0.03, ry)); B.geo(m, plateGeo(1.6, 0.3, x - nx * 0.03, y + 3.05, z - nz * 0.03, ry + Math.PI));
    mark(x, z, 0.4);
    return true;
  }
  return false;
}
for (const ri of [5, 6, 7, 8]) nameSign(ri, false);
nameSign(7, true); nameSign(5, true); nameSign(6, true);

/* ---------- pocket gardens on the leftover grass between the town streets ----------
   Nha Trang's blocks are full of little planted corners: a round flower bed with a brick rim, a frangipani (hoa sứ)
   with a bench in its shade, a clipped bougainvillea with a low hedge. A 6.5 m grid over the town; a cell is used
   when it is grass (not road, sidewalk, house, trail or landmark) with room around it. The kind is picked by a hash
   of the cell, so the layout stays put. */
const GARDENS = { beds: 0, trees: 0, hedges: 0 };
{
  const hash = (i, j) => { const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); };
  const brick = M(0xb5532f), soil = M(0x5a3d26), leaf = M(0x3f8a3a), leaf2 = M(0x2f6e30), bark = M(0x8f7f6a);
  const FLW = [0xe2463a, 0xf2b52e, 0xf08bb5, 0xffffff, 0xc04bd8].map((c) => M(c));
  const pink = M(0xe0458f), sua = M(0xfff6e0), suaC = M(0xf6c84a);
  const roadAway = (x, z) => ROADS.every((r, k) => k === 4 || polyDist(x, z, r, 14) > (ROAD_HALF[k] ?? 1.8) + (SIDEWALK[k] || 0) + 0.9);
  const nearestRoadDir = (x, z) => {   // yaw that faces the nearest street (benches look at the passing life)
    let best = 1e9, ang = 0;
    ROADS.forEach((r, k) => { if (k === 4) return; for (const p of r) { const d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; ang = Math.atan2(p.x - x, p.z - z); } } });
    return ang;
  };
  const STEP = 4.5, TRY = [[0, 0], [1.4, 0.8], [-1.2, 1.3], [0.9, -1.4], [-1.5, -0.9]];
  for (let i = Math.floor(-46 / STEP); i <= Math.ceil(64 / STEP); i++) for (let j = Math.floor(22 / STEP); j <= Math.ceil(70 / STEP); j++) {
    const hj = hash(i, j);
    if (QLOW && hj < 0.4) continue;
    for (const [ox, oz] of TRY) {
    const x = i * STEP + ox, z = j * STEP + oz, y = H(x, z);
    if (y < 0.7 || coastDist(x, z) < 8 || Math.hypot(x - P.plaza.x, z - P.plaza.z) < 12) continue;
    if (!roadAway(x, z) || TRAILS.some((t) => polyDist(x, z, t, 4) < 2.8)) continue;
    if (VROWS.some((r) => x > r.x0 - 0.7 && x < r.x1 + 0.7 && z > r.z0 - 0.7 && z < r.z1 + 0.7)) continue;
    if (Object.values(P).some((p) => p && p.x != null && Math.hypot(p.x - x, p.z - z) < 6) || Math.hypot(P.vua.x - x, P.vua.z - z) < 9.5) continue;   // the scrap yard's piles are not colliders: keep gardens clear of the whole yard
    if (Math.hypot(x - P.ponagar.x, z - P.ponagar.z) < 22 || JUNCTIONS.some((jn) => Math.hypot(jn.x - x, jn.z - z) < 9)) continue;
    if (!clear(x, z, 1.9)) continue;
    const ry = nearestRoadDir(x, z), kind = hj < 0.38 ? "bed" : hj < 0.75 ? "tree" : "hedge";
    if (kind === "bed") {   // round raised bed: brick rim, dark soil, a palm-like cordyline in the middle, flowers in rings
      B.cyl(brick, 1.6, 1.65, 0.38, x, y + 0.19, z, 20);
      B.soft = true;
      B.cyl(soil, 1.5, 1.5, 0.06, x, y + 0.37, z, 20);
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, rr = k % 2 ? 1.2 : 0.8; B.sphere(FLW[(((i + j + (k >> 1)) % FLW.length) + FLW.length) % FLW.length], 0.17, x + Math.cos(a) * rr, y + 0.5, z + Math.sin(a) * rr, 0.7, 6); }
      B.sphere(leaf, 0.55, x, y + 0.75, z, 1.1, 8); B.sphere(leaf2, 0.4, x, y + 1.25, z, 1.3, 7);
      B.soft = false;
      GARDENS.beds++;
    } else if (kind === "tree") {   // hoa sứ: a squat grey trunk forking into thick limbs, leaf tufts with cream flowers; a bench in its shade
      B.cyl(bark, 0.16, 0.22, 1.4, x, y + 0.7, z, 8);
      B.soft = true;
      for (let k = 0; k < 4; k++) {
        const a = ry + k * 1.57 + 0.4, lx = x + Math.cos(a) * 0.75, lz = z + Math.sin(a) * 0.75;
        B.cyl(bark, 0.07, 0.11, 1.2, (x + lx) / 2, y + 1.85, (z + lz) / 2, 6, Math.cos(a) * 0.6, -Math.sin(a) * 0.6);
        B.sphere(leaf, 0.5, lx, y + 2.5, lz, 0.6, 7);
        for (let f = 0; f < 4; f++) B.sphere(f % 2 ? sua : suaC, 0.09, lx + Math.cos(f * 1.7) * 0.35, y + 2.75, lz + Math.sin(f * 1.7) * 0.35, 0.6, 5);
      }
      B.soft = false;
      const bx = x + Math.sin(ry) * 1.3, bz = z + Math.cos(ry) * 1.3;
      if (clear(bx, bz, 0.6)) {
        const by = H(bx, bz), cx = Math.cos(ry), sx = Math.sin(ry);
        const at = (u, v) => [bx + cx * u + sx * v, bz - sx * u + cx * v];
        B.box(wood, 1.6, 0.06, 0.42, bx, by + 0.46, bz, ry);
        { const [px, pz] = at(0, -0.2); B.box(wood, 1.6, 0.36, 0.05, px, by + 0.72, pz, ry); }
        for (const u of [-0.65, 0.65]) { const [px, pz] = at(u, 0); B.box(dark, 0.06, 0.44, 0.42, px, by + 0.22, pz, ry); }
      }
      GARDENS.trees++;
    } else {   // clipped bougainvillea on a pole + a low L of hedge
      B.cyl(bark, 0.06, 0.08, 1.3, x, y + 0.65, z, 6);
      B.soft = true;
      B.sphere(leaf2, 0.75, x, y + 1.7, z, 0.85, 8);
      for (let k = 0; k < 9; k++) B.sphere(pink, 0.24, x + Math.cos(k * 0.7) * 0.6, y + 1.55 + (k % 3) * 0.2, z + Math.sin(k * 0.7) * 0.6, 0.8, 5);
      B.soft = false;
      const cx = Math.cos(ry), sx = Math.sin(ry);
      B.box(leaf, 3.2, 0.6, 0.5, x + sx * 1.4, y + 0.3, z + cx * 1.4, ry);
      B.box(leaf, 0.5, 0.6, 2.2, x + sx * 0.3 + cx * 1.35, y + 0.3, z + cx * 0.3 - sx * 1.35, ry);
      GARDENS.hedges++;
    }
    mark(x, z, 2.1);
    break;
    }
  }
}

B.build(root);
root.updateMatrixWorld(true);
bakeSolids([root]);
export const PROPS_STATS = { sets, kayaks: ky, bins, taken, busStops: BUS_STOPS.length, gardens: GARDENS };
