/* Articulated characters (two-segment limbs), pose blending, props, monkey */
import { THREE, scene, mat, add, lerp, labelSprite } from "./core.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/* ---------------- poses ---------------- */
const KEYS = ["bodyY", "bodyRX", "bodyRZ", "hipsDrop", "torsoX", "torsoY", "torsoZ", "headX", "headY",
  "lhx", "lhz", "lk", "rhx", "rhz", "rk", "lax", "laz", "le", "rax", "raz", "re"];
export const STAND = { bodyY: 0, bodyRX: 0, bodyRZ: 0, hipsDrop: 0, torsoX: 0, torsoY: 0, torsoZ: 0, headX: 0, headY: 0,
  lhx: 0, lhz: 0, lk: 0, rhx: 0, rhz: 0, rk: 0, lax: 0, laz: -0.1, le: -0.15, rax: 0, raz: 0.1, re: -0.15 };
export const pose = (p = {}) => ({ ...STAND, ...p });
export function mix(a, b, t) { const o = {}; for (const k of KEYS) o[k] = lerp(a[k], b[k], t); return o; }
export const POSES = {
  sitStool: pose({ hipsDrop: 0.36, lhx: -1.45, rhx: -1.45, lk: 1.5, rk: 1.5, lhz: -0.12, rhz: 0.12, torsoX: 0.1, lax: -0.35, rax: -0.35, le: -0.9, re: -0.9 }),
  sitBench: pose({ hipsDrop: 0.27, lhx: -1.5, rhx: -1.5, lk: 1.45, rk: 1.45, torsoX: -0.12, lax: -0.15, rax: -0.15, laz: -0.25, raz: 0.25, le: -0.5, re: -0.5 }),
  kneel: pose({ hipsDrop: 0.42, lhx: 0, rhx: 0, lk: 1.6, rk: 1.6, torsoX: 0.05 }),
  prayHands: { lax: -0.95, laz: 0.55, le: -1.45, rax: -0.95, raz: -0.55, re: -1.45 },
  incense: { lax: -1.2, laz: 0.42, le: -1.0, rax: -1.2, raz: -0.42, re: -1.0 },
  crouch: pose({ hipsDrop: 0.42, lhx: -1.1, rhx: -0.6, lk: 1.9, rk: 1.4, torsoX: 0.7, rax: -1.0, re: -0.3, lax: -0.3 }),
  hold: { lax: -0.9, laz: 0.32, le: -0.9, rax: -0.9, raz: -0.32, re: -0.9 },
  lie: pose({ lhx: -0.05, rhx: 0.05, lax: 0.1, laz: -0.25, raz: 0.25, le: -0.6, re: -0.2 }),
};

/* ---------------- rig ----------------
   Each bone is ONE mesh: its parts are merged with per-vertex colours and share a single material, so a person
   costs ~11 draw calls (was ~24) while having far more detail: tapered torso, shoulders, neck, hands with
   thumbs, shoes, eyes with whites/irises/lids, brows, nose, mouth, fringe. */
function seg(parent, len, r, material, y = 0, x = 0, z = 0) {   // still used by the monkey
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  add(pivot, new THREE.CapsuleGeometry(r, Math.max(0.01, len - r * 2), 3, 8), material, 0, -len / 2, 0);
  parent.add(pivot);
  return pivot;
}
export const PERSON_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
const LID_MAT = PERSON_MAT;
const _c = new THREE.Color();
function tint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute("uv"); if (g.attributes.uv1) g.deleteAttribute("uv1");
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  _c.set(hex);   // Color.set already converts the sRGB hex into the linear working space
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}
const _o = new THREE.Object3D();
/** a part placed in bone space: geometry, colour, position, rotation (x,y,z), scale (x,y,z) */
function P(list, geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.scale.set(sx, sy, sz); _o.updateMatrix();
  list.push(tint(geo.applyMatrix4(_o.matrix), hex));
}
function boneMesh(bone, list, cast = true) {
  if (!list.length) return null;
  const m = new THREE.Mesh(mergeGeometries(list), PERSON_MAT);
  m.castShadow = cast; m.receiveShadow = true; bone.add(m); return m;
}
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const torsoProfile = [[0.0, -0.06], [0.27, -0.06], [0.285, 0.06], [0.27, 0.2], [0.3, 0.38], [0.34, 0.52], [0.33, 0.64], [0.24, 0.72], [0.12, 0.76], [0.0, 0.77]].map(([r, y]) => new THREE.Vector2(r, y));
const torsoR = (y) => { const pr = torsoProfile; for (let i = 1; i < pr.length; i++) if (y <= pr[i].y) { const a = pr[i - 1], b = pr[i]; return a.x + ((y - a.y) / (b.y - a.y || 1)) * (b.x - a.x); } return 0; };
/**
 * person({ shirt, pants, skin, hair, hat, outfit, long, capColor, backpack, apron, sleeves }) → rig
 * hat: "nonla" | "cap" | "bald" | "bun" | "nurse" | null ; outfit: "baba" | "robe" | "aodai" | "apron" | "nurse" | "shirt"
 */
export function person(o = {}) {
  const skin = o.skin ?? 0xf1c27d, shirt = o.shirt ?? 0xf4efe2, pants = o.pants ?? 0x2b3a55, hair = o.hair ?? 0x1d1a18;
  const leg = o.outfit === "robe" ? shirt : pants, shoe = o.shoe ?? 0x3a2a1e, sole = 0x1b1410;
  const old = o.age === "old", hairC = old && o.hair === undefined ? 0xb9b5ae : hair;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hips = new THREE.Group(); hips.position.y = 0.82; body.add(hips);
  const pivot = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  /* legs: thigh (pivot at hip), shin + shoe (pivot at knee) */
  const legL = pivot(hips, -0.14, 0, 0), legR = pivot(hips, 0.14, 0, 0);
  const kneeL = pivot(legL, 0, -0.42, 0), kneeR = pivot(legR, 0, -0.42, 0);
  for (const [th, sh] of [[legL, kneeL], [legR, kneeR]]) {
    const a = [], b = [];
    P(a, new THREE.CapsuleGeometry(0.125, 0.2, 4, 10), leg, 0, -0.2, 0, 0, 0, 0, 1, 1, 1.05);
    P(b, new THREE.CapsuleGeometry(0.1, 0.22, 4, 10), leg, 0, -0.18, 0);
    P(b, new THREE.CylinderGeometry(0.105, 0.1, 0.05, 10), shade(leg, 0.8), 0, -0.33, 0);      // trouser hem
    if (o.feet === "sandal") {   // dép tổ ong / dép lào: bare foot, thin sole, a coloured strap
      P(b, new THREE.BoxGeometry(0.15, 0.07, 0.27), skin, 0, -0.42, 0.05);
      P(b, new THREE.SphereGeometry(0.075, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), skin, 0, -0.43, 0.17, Math.PI / 2, 0, 0, 1, 1, 0.5);
      P(b, new THREE.BoxGeometry(0.19, 0.035, 0.34), o.sandal ?? 0x2f6fd0, 0, -0.47, 0.06);
      P(b, new THREE.BoxGeometry(0.17, 0.035, 0.05), o.sandal ?? 0x2f6fd0, 0, -0.4, 0.1, 0.3);
    } else {
      P(b, new THREE.BoxGeometry(0.17, 0.1, 0.3), shoe, 0, -0.41, 0.05);
      P(b, new THREE.SphereGeometry(0.085, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), shoe, 0, -0.41, 0.19, Math.PI / 2, 0, 0, 1, 1, 0.6);
      P(b, new THREE.BoxGeometry(0.18, 0.03, 0.33), sole, 0, -0.465, 0.06);
    }
    boneMesh(th, a); boneMesh(sh, b);
  }

  /* torso: lathe-shaped trunk, collar, belt, outfit details */
  const torso = pivot(hips, 0, 0, 0), t = [];
  P(t, new THREE.LatheGeometry(torsoProfile, 14), shirt, 0, 0.02, 0, 0, 0, 0, 1, 1, 0.74);
  P(t, new THREE.CylinderGeometry(0.29, 0.3, 0.13, 14), leg, 0, 0.0, 0, 0, 0, 0, 1, 1, 0.78);         // waistband
  P(t, new THREE.TorusGeometry(0.115, 0.03, 6, 14), shade(shirt, 0.88), 0, 0.76, 0, Math.PI / 2);      // collar
  if (o.outfit === "baba") for (let i = 0; i < 4; i++) P(t, new THREE.SphereGeometry(0.022, 6, 4), 0x8a7a5a, 0, 0.66 - i * 0.14, 0.25);
  else for (let i = 0; i < 3; i++) P(t, new THREE.SphereGeometry(0.016, 6, 4), shade(shirt, 0.7), 0, 0.64 - i * 0.14, 0.255);
  if (o.outfit !== "robe" && o.outfit !== "aodai") P(t, new THREE.BoxGeometry(0.05, 0.05, 0.02), 0xc9a465, 0, 0.0, 0.23);   // belt buckle
  if (o.outfit === "robe") P(t, new THREE.CylinderGeometry(0.31, 0.5, 0.95, 14), shirt, 0, -0.38, 0, 0, 0, 0, 1, 1, 0.85);
  if (o.outfit === "aodai") { P(t, new THREE.BoxGeometry(0.46, 0.95, 0.03), shirt, 0, -0.4, 0.17, 0.08); P(t, new THREE.BoxGeometry(0.46, 0.95, 0.03), shirt, 0, -0.4, -0.17, -0.08); }
  if (o.outfit === "apron") { P(t, new THREE.BoxGeometry(0.44, 0.7, 0.03), o.apron ?? 0xffffff, 0, 0.12, 0.235); P(t, new THREE.BoxGeometry(0.03, 0.4, 0.03), o.apron ?? 0xffffff, -0.15, 0.6, 0.2); P(t, new THREE.BoxGeometry(0.03, 0.4, 0.03), o.apron ?? 0xffffff, 0.15, 0.6, 0.2); }
  if (o.outfit === "nurse") { P(t, new THREE.BoxGeometry(0.14, 0.04, 0.02), 0xd23c3c, 0.12, 0.55, 0.255); P(t, new THREE.BoxGeometry(0.04, 0.14, 0.02), 0xd23c3c, 0.12, 0.55, 0.255); }
  // shirt patterns: stripes / plaid / flowers, laid on the trunk's surface
  const pc = o.patternColor ?? shade(shirt, 0.62);
  if (o.pattern === "stripe" || o.pattern === "check") {
    for (let i = 0; i < 6; i++) { const y = 0.1 + i * 0.1, r = torsoR(y) + 0.006; P(t, new THREE.CylinderGeometry(r, r, 0.035, 14, 1, true), pc, 0, y + 0.02, 0, 0, 0, 0, 1, 1, 0.74); }
  }
  if (o.pattern === "check") for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; P(t, new THREE.BoxGeometry(0.03, 0.6, 0.02), pc, Math.sin(a) * 0.3, 0.38, Math.cos(a) * 0.235, 0, a, 0); }
  if (o.pattern === "floral") {
    let k = 7; const rr = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
    for (let i = 0; i < 16; i++) { const y = 0.12 + rr() * 0.56, a = (rr() - 0.5) * 2.4 + (i % 2 ? Math.PI : 0), r = torsoR(y);
      P(t, new THREE.SphereGeometry(0.03, 6, 4), i % 3 ? pc : 0xfff3c4, Math.sin(a) * r, y, Math.cos(a) * r * 0.74, 0, 0, 0, 1, 1, 0.4); }
  }
  if (o.scarf) {   // khăn rằn: black-and-white checked scarf around the neck, one tail on the chest
    P(t, new THREE.TorusGeometry(0.15, 0.05, 6, 14), 0x2a2a2a, 0, 0.74, 0.01, Math.PI / 2 - 0.15);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; P(t, new THREE.BoxGeometry(0.025, 0.025, 0.025), 0xf2efe6, Math.sin(a) * 0.15, 0.76 + Math.cos(a) * 0.02, Math.cos(a) * 0.15); }
  }
  if (o.backpack) {
    P(t, new THREE.BoxGeometry(0.42, 0.5, 0.2), o.backpack, 0, 0.42, -0.33);
    P(t, new THREE.BoxGeometry(0.34, 0.18, 0.06), shade(o.backpack, 0.8), 0, 0.3, -0.45);
    for (const sx of [-0.13, 0.13]) P(t, new THREE.BoxGeometry(0.05, 0.62, 0.03), shade(o.backpack, 0.7), sx, 0.42, 0.24);
  }
  boneMesh(torso, t);

  /* arms: upper arm (pivot at shoulder) with a shoulder ball, forearm + hand with a thumb */
  const sleeve = o.sleeves === false ? skin : shirt;
  const armL = pivot(torso, -0.38, 0.64, 0), armR = pivot(torso, 0.38, 0.64, 0);
  if (o.scarf) { const tail = []; for (let i = 0; i < 3; i++) P(tail, new THREE.BoxGeometry(0.11, 0.12, 0.025), i % 2 ? 0xf2efe6 : 0x2a2a2a, 0, -0.06 - i * 0.12, 0); 
    const sc = pivot(torso, 0.08, 0.72, 0.2); sc.rotation.x = -0.25; boneMesh(sc, tail, false); var scarfTail = sc; }
  const elbowL = pivot(armL, 0, -0.34, 0), elbowR = pivot(armR, 0, -0.34, 0);
  const handL = pivot(elbowL, 0, -0.33, 0), handR = pivot(elbowR, 0, -0.33, 0);
  for (const [ua, fa, sd] of [[armL, elbowL, -1], [armR, elbowR, 1]]) {
    const a = [], b = [];
    P(a, new THREE.SphereGeometry(0.1, 10, 8), shirt, 0, -0.01, 0);
    P(a, new THREE.CapsuleGeometry(0.09, 0.2, 4, 10), shirt, 0, -0.17, 0);
    P(b, new THREE.CapsuleGeometry(0.078, 0.2, 4, 10), sleeve, 0, -0.15, 0);
    if (o.sleeves !== false) P(b, new THREE.CylinderGeometry(0.083, 0.083, 0.04, 10), shade(shirt, 0.85), 0, -0.27, 0);   // cuff
    P(b, new THREE.BoxGeometry(0.1, 0.13, 0.06), skin, 0, -0.34, 0.0, 0, 0, 0);
    P(b, new THREE.CapsuleGeometry(0.03, 0.06, 3, 6), skin, -sd * 0.05, -0.32, 0.035, 0.3, 0, sd * 0.4);   // thumb
    P(b, new THREE.BoxGeometry(0.09, 0.05, 0.055), skin, 0, -0.42, 0.005);                                 // fingers
    boneMesh(ua, a); boneMesh(fa, b);
  }

  /* head: neck, skull, ears, eyes (white + iris + lids), brows, nose, mouth, hair, hat */
  const head = pivot(torso, 0, 0.8, 0), h = [], lids = [];
  P(h, new THREE.CylinderGeometry(0.085, 0.1, 0.16, 10), skin, 0, 0.04, 0);
  P(h, new THREE.SphereGeometry(0.28, 18, 14), skin, 0, 0.33, 0, 0, 0, 0, 0.95, 1.04, 1);
  P(h, new THREE.SphereGeometry(0.17, 12, 8), skin, 0, 0.2, 0.08, 0, 0, 0, 1.1, 0.8, 1);                   // jaw / chin
  for (const sx of [-1, 1]) {
    P(h, new THREE.SphereGeometry(0.055, 8, 6), shade(skin, 0.93), sx * 0.27, 0.31, 0, 0, 0, 0, 0.6, 1, 1);  // ears
    P(h, new THREE.SphereGeometry(0.052, 10, 8), 0xfbfbf7, sx * 0.1, 0.35, 0.235, 0, 0, 0, 1.15, 1, 0.55);  // eye white
    P(h, new THREE.SphereGeometry(0.032, 10, 8), 0x3a2416, sx * 0.1, 0.348, 0.258, 0, 0, 0, 1, 1, 0.5);   // iris
    P(h, new THREE.SphereGeometry(0.012, 6, 4), 0xffffff, sx * 0.09 + 0.01, 0.36, 0.272);                // catch light
    if (!o.faceRig) P(h, new THREE.BoxGeometry(0.1, 0.022, 0.03), shade(hairC, 1.1), sx * 0.1, 0.425, 0.245, 0, 0, -sx * 0.12);   // brow
    P(h, new THREE.CircleGeometry(0.045, 10), 0xf29b8f, sx * 0.17, 0.26, 0.235, 0, sx * 0.5, 0);           // cheek blush
    P(lids, new THREE.SphereGeometry(0.058, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), shade(skin, 0.95), sx * 0.1, 0.0, 0.0, 0, 0, 0, 1.15, 1, 0.62);
  }
  P(h, new THREE.ConeGeometry(0.035, 0.09, 8), shade(skin, 0.95), 0, 0.3, 0.29, Math.PI / 2 - 0.25, 0, 0);    // nose
  if (!o.faceRig) P(h, new THREE.TorusGeometry(0.045, 0.011, 4, 10, Math.PI), 0x9a3c36, 0, 0.22, 0.262, Math.PI, 0, 0);       // smile
  const sways = [];   // hair / scarf pieces that swing with the body (secondary motion)
  if (o.hat !== "bald") {
    const hc = hairC;
    P(h, new THREE.SphereGeometry(0.295, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.05), hc, 0, 0.345, -0.02, -0.12, 0, 0, 1, 1.02, 1.03);
    if (o.hairStyle === "spiky") for (let i = 0; i < 7; i++) P(h, new THREE.ConeGeometry(0.06, 0.13, 5), hc, (i - 3) * 0.06, 0.6 - Math.abs(i - 3) * 0.015, 0.08 - Math.abs(i - 3) * 0.02, 0.3, 0, (i - 3) * 0.12);
    else P(h, new THREE.BoxGeometry(0.42, 0.08, 0.08), hc, 0, 0.47, 0.21, -0.35, 0, 0);                         // fringe
    for (const sx of [-1, 1]) P(h, new THREE.BoxGeometry(0.06, 0.2, 0.12), hc, sx * 0.25, 0.36, 0.08);      // sideburns
    if (o.long && o.hairStyle !== "ponytail") { const lg = []; P(lg, new THREE.CapsuleGeometry(0.17, 0.32, 4, 10), hc, 0, -0.2, 0, 0, 0, 0, 1.35, 1, 0.55);
      const g = pivot(head, 0, 0.32, -0.2); boneMesh(g, lg); sways.push({ g, k: 0.5 }); }
    if (o.hairStyle === "ponytail") { const pt = []; P(pt, new THREE.SphereGeometry(0.05, 8, 6), o.tie ?? 0xe2463a, 0, 0, 0);
      P(pt, new THREE.CapsuleGeometry(0.075, 0.3, 4, 8), hc, 0, -0.2, -0.02, 0, 0, 0, 1, 1, 0.8);
      const g = pivot(head, 0, 0.47, -0.27); boneMesh(g, pt); sways.push({ g, k: 1 }); }
    if (o.hat === "bun") P(h, new THREE.SphereGeometry(0.13, 10, 8), hc, 0, 0.52, -0.2);
  }
  if (scarfTail) sways.push({ g: scarfTail, k: 0.6, base: -0.25 });
  if (old) {   // wrinkles at the eyes, a little stubble-grey brow
    for (const sx of [-1, 1]) P(h, new THREE.BoxGeometry(0.05, 0.008, 0.01), shade(skin, 0.75), sx * 0.19, 0.33, 0.215, 0, sx * 0.6, sx * 0.3);
    P(h, new THREE.BoxGeometry(0.14, 0.008, 0.01), shade(skin, 0.8), 0, 0.5, 0.235, -0.3, 0, 0);
  }
  if (o.glasses) for (const sx of [-1, 1]) P(h, new THREE.TorusGeometry(0.06, 0.009, 4, 12), 0x2a2a2a, sx * 0.1, 0.35, 0.27);
  if (o.hat === "nonla") {
    P(h, new THREE.ConeGeometry(0.7, 0.42, 28, 3), 0xf0dca6, 0, 0.74, 0);
    P(h, new THREE.TorusGeometry(0.66, 0.02, 4, 32), 0xc9a465, 0, 0.54, 0, Math.PI / 2);
    for (const r of [0.48, 0.3]) P(h, new THREE.TorusGeometry(r, 0.008, 3, 28), 0xd9c38c, 0, 0.74 + (0.42 * (0.7 - r)) / 0.7 - 0.21, 0, Math.PI / 2);   // rib rings
    P(h, new THREE.TorusGeometry(0.2, 0.007, 3, 16, Math.PI), 0x8a5a3a, 0, 0.3, 0.03, 0, Math.PI / 2, 0);          // chin strap
  } else if (o.hat === "cap") {
    P(h, new THREE.SphereGeometry(0.31, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), o.capColor ?? 0xe2463a, 0, 0.37, 0);
    P(h, new THREE.CylinderGeometry(0.2, 0.2, 0.025, 16, 1, false, -Math.PI / 2, Math.PI), o.capColor ?? 0xe2463a, 0, 0.42, 0.16, 0.1);
    P(h, new THREE.SphereGeometry(0.03, 6, 4), shade(o.capColor ?? 0xe2463a, 0.7), 0, 0.68, 0);
  } else if (o.hat === "nurse") {
    P(h, new THREE.BoxGeometry(0.4, 0.13, 0.22), 0xffffff, 0, 0.62, 0.02);
    P(h, new THREE.BoxGeometry(0.08, 0.025, 0.01), 0xd23c3c, 0, 0.62, 0.135); P(h, new THREE.BoxGeometry(0.025, 0.08, 0.01), 0xd23c3c, 0, 0.62, 0.135);
  }
  boneMesh(head, h);
  const lidG = new THREE.Group(); lidG.position.set(0, 0.35, 0.235); head.add(lidG);
  const lidMesh = boneMesh(lidG, lids, false); void LID_MAT;
  lidG.scale.y = 0.08;   // open; blink scales to 1
  const face = o.faceRig ? faceParts(head, shade(hairC, 1.1)) : null;

  // build: height and girth; children get a bigger head for their size; old people stoop
  const hgt = o.kid ? 0.64 : o.height ?? 1, wid = o.wide ?? 1;
  body.scale.set(hgt * wid, hgt, hgt * Math.sqrt(wid));
  if (o.kid) head.scale.setScalar(1.22);
  if (o.cane) { const c = []; P(c, new THREE.CylinderGeometry(0.022, 0.022, 0.86, 6), 0x6b4a2a, 0, -0.5, 0.05); P(c, new THREE.TorusGeometry(0.06, 0.02, 5, 10, Math.PI), 0x6b4a2a, -0.06, -0.07, 0.05); boneMesh(handR, c); }
  const rig = { face, squint: 0.08, root, body, hips, torso, head, legL, legR, kneeL, kneeR, armL, armR, elbowL, elbowR, handL, handR, lids: lidG, lidMesh, cur: pose(), seed: Math.random() * 100,
    sways, stoop: old ? 0.32 : 0, swayV: 0, swayA: 0 };
  rig.lod = 0;
  PEOPLE.push(rig);
  return rig;
}

/* ---------- people level-of-detail ----------
   Each person is ~24 separate meshes, all casting shadows; 34 people were half the draw calls.
   Far people stop casting shadows, very far ones are not drawn (their root stays visible for game logic). */
export const PEOPLE = [];
const _pp = new THREE.Vector3();
export const LOD_DIST = { shadow: 32, hide: 95 };
export function peopleLOD(camPos) {
  for (const r of PEOPLE) {
    r.root.getWorldPosition(_pp);
    const d = _pp.distanceTo(camPos);
    const lod = d > LOD_DIST.hide ? 2 : d > LOD_DIST.shadow ? 1 : 0;
    if (lod === r.lod) continue;
    if ((lod === 0) !== (r.lod === 0)) r.body.traverse((m) => {
      if (!m.isMesh) return;
      if (lod === 0) { if (m.userData.cast0 !== undefined) m.castShadow = m.userData.cast0; }
      else { if (m.userData.cast0 === undefined) m.userData.cast0 = m.castShadow; m.castShadow = false; }
    });
    r.body.visible = lod < 2;
    r.lod = lod;
  }
}
export function applyPose(rig, target, k = 1) {
  const c = rig.cur;
  for (const key of KEYS) c[key] = lerp(c[key], target[key] ?? STAND[key], k);
  rig.body.position.y = c.bodyY;
  rig.body.rotation.set(c.bodyRX, 0, c.bodyRZ);
  rig.hips.position.y = 0.82 - c.hipsDrop;
  rig.torso.rotation.set(c.torsoX + rig.stoop, c.torsoY, c.torsoZ);
  rig.head.rotation.set(c.headX - rig.stoop * 0.8, c.headY, 0);
  if (rig.sways.length && rig.lod === 0) {   // springy hair / scarf: driven by the gait and the torso's lean
    const now = performance.now() / 1000, dt = Math.min(0.05, now - (rig.swayT || now)); rig.swayT = now;
    const gait = Math.abs(c.lhx - c.rhx), target = gait * 0.45 + c.torsoX * 0.6 + Math.sin(now * 2 + rig.seed) * 0.04;
    rig.swayV += ((target - rig.swayA) * 60 - rig.swayV * 7) * dt; rig.swayA += rig.swayV * dt;
    const side = Math.sin(now * 5.5 + rig.seed) * gait * 0.2;
    for (const w of rig.sways) w.g.rotation.set((w.base || 0) + rig.swayA * w.k, 0, (side + c.torsoZ) * w.k);
  }
  rig.legL.rotation.set(c.lhx, 0, c.lhz); rig.legR.rotation.set(c.rhx, 0, c.rhz);
  rig.kneeL.rotation.x = c.lk; rig.kneeR.rotation.x = c.rk;
  rig.armL.rotation.set(c.lax, 0, c.laz); rig.armR.rotation.set(c.rax, 0, c.raz);
  rig.elbowL.rotation.x = c.le; rig.elbowR.rotation.x = c.re;
  if (rig.stoop) { rig.hips.position.y -= rig.stoop * 0.12; rig.kneeL.rotation.x += rig.stoop * 0.35; rig.kneeR.rotation.x += rig.stoop * 0.35; rig.legL.rotation.x -= rig.stoop * 0.25; rig.legR.rotation.x -= rig.stoop * 0.25; }
  // life: breathing, blinking (cheap, every person)
  if (rig.lids && rig.lod === 0) {
    const now = performance.now() / 1000 + rig.seed;
    rig.torso.scale.set(1 + Math.sin(now * 1.7) * 0.008, 1 + Math.sin(now * 1.7) * 0.014, 1 + Math.sin(now * 1.7) * 0.012);
    const b = (now * 0.27) % 1;   // a blink every ~3.7 s, plus a quick double blink now and then
    if (rig.face && rig.face.swirls[0].visible) for (const s of rig.face.swirls) s.rotation.z = -now * 9;
    rig.lids.scale.y = b > 0.965 || (rig.seed % 3 < 1 && b > 0.91 && b < 0.925) ? 1 : rig.squint;
  }
  if (rig.afterPose) rig.afterPose(rig);
}
/* ---------- expressive face (fighters): brows and mouth are their own meshes so they can move ----------
   All of it lives in one group on the head (rig.face.g), so an AI skin can hide it in one go. */
let swirlTex = null;
function faceParts(head, browHex) {
  const g = new THREE.Group(); g.userData.face = true; head.add(g);
  const brows = [-1, 1].map((sx) => { const l = []; P(l, new THREE.BoxGeometry(0.11, 0.026, 0.03), browHex, 0, 0, 0);
    const b = new THREE.Group(); b.position.set(sx * 0.1, 0.425, 0.247); b.userData.sx = sx; g.add(b); boneMesh(b, l, false); return b; });
  const mouth = new THREE.Group(); mouth.position.set(0, 0.22, 0.262); g.add(mouth);
  const shape = (fn) => { const l = []; fn(l); const s = new THREE.Group(); mouth.add(s); boneMesh(s, l, false); s.visible = false; return s; };
  const shapes = {
    smile: shape((l) => P(l, new THREE.TorusGeometry(0.045, 0.011, 4, 10, Math.PI), 0x9a3c36, 0, 0, 0, Math.PI, 0, 0)),
    grin: shape((l) => { P(l, new THREE.SphereGeometry(0.06, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0x5a1a16, 0, 0.012, 0, 0, 0, 0, 1, 0.8, 0.35);
      P(l, new THREE.BoxGeometry(0.09, 0.016, 0.012), 0xffffff, 0, 0.0, 0.008); }),
    grit: shape((l) => { P(l, new THREE.BoxGeometry(0.1, 0.04, 0.012), 0x4a1814, 0, 0, 0); P(l, new THREE.BoxGeometry(0.09, 0.028, 0.012), 0xfbfaf4, 0, 0, 0.004);
      P(l, new THREE.BoxGeometry(0.09, 0.004, 0.012), 0x9a8f86, 0, 0, 0.008); }),
    open: shape((l) => { P(l, new THREE.SphereGeometry(0.036, 10, 8), 0x4a1814, 0, -0.005, 0, 0, 0, 0, 0.9, 1.15, 0.35); }),
    flat: shape((l) => P(l, new THREE.BoxGeometry(0.075, 0.013, 0.012), 0x8a3a34, 0, 0.01, 0)),
    frown: shape((l) => P(l, new THREE.TorusGeometry(0.04, 0.011, 4, 10, Math.PI), 0x9a3c36, 0, -0.02, 0)),
  };
  shapes.smile.visible = true;
  if (!swirlTex) {
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
    x.fillStyle = "#fbfbf7"; x.beginPath(); x.arc(32, 32, 30, 0, Math.PI * 2); x.fill();
    x.strokeStyle = "#2a1a12"; x.lineWidth = 4; x.beginPath();
    for (let a = 0; a < Math.PI * 6; a += 0.2) { const r = 2 + a * 1.45; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    x.stroke(); swirlTex = new THREE.CanvasTexture(c); swirlTex.colorSpace = THREE.SRGBColorSpace;
  }
  const swirlMat = new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, alphaTest: 0.5 });
  const swirls = [-1, 1].map((sx) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), swirlMat); m.position.set(sx * 0.1, 0.35, 0.285); m.visible = false; g.add(m); return m; });
  return { g, brows, mouth, shapes, swirls, kind: "neutral" };
}
/** brow angle (+ = inner end down, angry), brow lift, mouth shape, lids (0.08 open … 1 shut), swirly eyes */
const FACES = {
  neutral: [-0.12, 0, "smile", 0.08], focus: [0.22, -0.006, "flat", 0.2], grit: [0.42, -0.012, "grit", 0.34], block: [0.32, -0.01, "flat", 0.3],
  pain: [-0.45, 0.018, "open", 0.62], ko: [-0.3, 0.02, "open", 0.08, true], win: [-0.2, 0.016, "grin", 0.14], sad: [-0.38, 0.012, "frown", 0.3],
  cheer: [-0.25, 0.02, "open", 0.08], shock: [-0.3, 0.03, "open", 0.04],
};
export function setFace(rig, kind) {
  const f = rig.face; if (!f || f.kind === kind) return;
  const d = FACES[kind] || FACES.neutral; f.kind = kind;
  for (const b of f.brows) { b.rotation.z = d[0] * b.userData.sx; b.position.y = 0.425 + d[1]; }
  for (const k in f.shapes) f.shapes[k].visible = k === d[2];
  rig.squint = d[3];
  for (const s of f.swirls) s.visible = !!d[4];
}

/** procedural locomotion pose: phase (radians), amt 0..1, run bool */
export function walkPose(phase, amt, run) {
  // hips sway and twist, shoulders counter-rotate, head stays level, arms swing from the shoulder with a soft
  // elbow, the swing leg lifts its knee; running leans forward with pumping arms
  const s = Math.sin(phase), c = Math.cos(phase), a = amt * (run ? 1.25 : 0.85);
  const lift = (v) => Math.max(0, v);
  return pose({
    bodyY: (Math.abs(c) * (run ? 0.09 : 0.05) - 0.02) * amt, bodyRZ: s * 0.035 * a,
    hipsDrop: (run ? 0.06 : 0.02) * amt,
    torsoX: (run ? 0.26 : 0.05) * amt, torsoY: -s * (run ? 0.16 : 0.1) * a, torsoZ: -s * 0.025 * a,
    headX: (run ? -0.16 : -0.02) * amt, headY: s * 0.07 * a,
    lhx: s * 0.72 * a - (run ? 0.12 : 0), rhx: -s * 0.72 * a - (run ? 0.12 : 0),
    lk: lift(-s) * 1.15 * a + lift(c) * 0.25 * a + 0.08 * amt, rk: lift(s) * 1.15 * a + lift(-c) * 0.25 * a + 0.08 * amt,
    lax: -s * 0.66 * a, rax: s * 0.66 * a, laz: -0.12 - 0.05 * amt, raz: 0.12 + 0.05 * amt,
    le: -0.25 - (run ? 1.2 : 0.25) * amt - lift(s) * 0.25 * a, re: -0.25 - (run ? 1.2 : 0.25) * amt - lift(-s) * 0.25 * a,
  });
}
export function nameTag(rig, text, color = "rgba(6,50,74,.85)") {
  const s = labelSprite(text, { bg: color, size: 0.9 });
  s.position.y = 2.75;
  rig.root.add(s);
  return s;
}

/* ---------------- props (attach to hands) ---------------- */
export const PROPS = {
  fan() {   // quạt giấy: a fan of paper ribs on a short handle
    const g = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12, Math.PI * 0.2, Math.PI * 0.6), new THREE.MeshStandardMaterial({ color: 0xe2463a, side: THREE.DoubleSide, roughness: 0.8 }));
    paper.position.set(0, -0.12, 0.06); paper.rotation.set(Math.PI, 0, 0); g.add(paper);
    add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.12, 5), mat(0x6b4a2a), 0, -0.06, 0.06, { cast: false });
    return g;
  },
  incense() {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const st = add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.75, 4), mat(0xc0392b), (i - 1) * 0.035, -0.05 + 0.28, 0.08, { cast: false });
      add(st, new THREE.SphereGeometry(0.025, 5, 4), new THREE.MeshBasicMaterial({ color: 0xff7a2a }), 0, 0.38, 0, { cast: false });
    }
    g.rotation.x = 0.2;
    return g;
  },
  bowl() {
    const g = new THREE.Group();
    add(g, new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xf6f4ee, { side: THREE.DoubleSide }), 0, 0.12, 0).rotation.x = Math.PI;
    add(g, new THREE.CircleGeometry(0.18, 14).rotateX(-Math.PI / 2), mat(0xe8b07a), 0, 0.1, 0, { cast: false });
    for (let i = 0; i < 4; i++) add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8), mat(0xe9d9b0), Math.cos(i * 1.6) * 0.08, 0.11, Math.sin(i * 1.6) * 0.08, { cast: false });
    add(g, new THREE.BoxGeometry(0.12, 0.01, 0.04), mat(0x5cae4a), 0.02, 0.115, -0.05, { cast: false });
    return g;
  },
  chopsticks() {
    const g = new THREE.Group();
    for (const s of [-0.02, 0.02]) add(g, new THREE.CylinderGeometry(0.008, 0.01, 0.42, 4), mat(0x9a6b3a), s, 0, 0.12, { cast: false }).rotation.x = Math.PI / 2 - 0.3;
    return g;
  },
  coconut() {
    const g = new THREE.Group();
    add(g, new THREE.SphereGeometry(0.2, 10, 8), mat(0x6aa33a), 0, 0, 0.12);
    add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 4), mat(0xff6f91), 0.04, 0.2, 0.12).rotation.z = -0.3;
    return g;
  },
  bottle() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.28, 8), mat(0x9fd8ea, { transparent: true, opacity: 0.8, roughness: 0.1 }), 0, 0, 0.1);
    add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.06, 6), mat(0x2f8fb5), 0, 0.17, 0.1);
    return g;
  },
  bread() {
    const g = new THREE.Group();
    add(g, new THREE.CapsuleGeometry(0.07, 0.3, 4, 8), mat(0xd9a05b), 0, 0, 0.12).rotation.z = Math.PI / 2;
    return g;
  },
  flowers() {
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.35, 3), mat(0x3e8a33), (i - 2) * 0.03, 0.15, 0.1, { cast: false });
      add(g, new THREE.IcosahedronGeometry(0.055, 0), mat([0xff6f91, 0xffd166, 0xffffff, 0xff8c42, 0xc77dff][i]), (i - 2) * 0.03, 0.34, 0.1, { cast: false });
    }
    return g;
  },
  tray(icon) {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.32, 0.32, 0.03, 18), mat(0xc9ced2, { metalness: 0.7, roughness: 0.3 }), 0, 0, 0.25);
    if (icon === "🍜") g.add(PROPS.bowl().translateZ(0.25));
    else if (icon === "🍢") for (let i = 0; i < 3; i++) add(g, new THREE.CapsuleGeometry(0.04, 0.16, 3, 6), mat(0x9b4a25), (i - 1) * 0.09, 0.05, 0.25).rotation.x = Math.PI / 2;
    else { add(g, new THREE.CylinderGeometry(0.07, 0.06, 0.18, 10), mat(0xc98a3a, { transparent: true, opacity: 0.85 }), 0, 0.1, 0.25); }
    return g;
  },
};
/** attach a prop to a hand (replaces any prop on that hand) */
export function hold(rig, hand, prop) {
  const h = hand === "L" ? rig.handL : rig.handR;
  if (h.userData.prop) { h.remove(h.userData.prop); h.userData.prop = null; }
  if (prop) { prop.traverse((m) => { if (m.isMesh) m.castShadow = true; }); h.add(prop); h.userData.prop = prop; }
}

/* ---------------- monkey (phase 2 companion; wanders for now) ---------------- */
export function buildMonkey() {
  const root = new THREE.Group(), ph = new THREE.Group(); root.add(ph);
  const fur = mat(0x7b4a2a), face = mat(0xe8bf95), dark = mat(0x111111);
  add(ph, new THREE.SphereGeometry(0.5, 12, 10), fur, 0, 0.85, 0).scale.set(0.95, 1.1, 0.85);
  add(ph, new THREE.SphereGeometry(0.3, 10, 8), face, 0, 0.8, 0.26).scale.set(1, 1.2, 0.6);
  const head = new THREE.Group(); head.position.set(0, 1.55, 0.05); ph.add(head);
  add(head, new THREE.SphereGeometry(0.4, 12, 10), fur);
  add(head, new THREE.SphereGeometry(0.28, 12, 10), face, 0, -0.05, 0.2).scale.set(1.1, 0.95, 0.8);
  for (const s of [-1, 1]) { add(head, new THREE.SphereGeometry(0.15, 8, 6), face, s * 0.4, 0.08, 0); add(head, new THREE.SphereGeometry(0.06, 6, 5), dark, s * 0.11, 0.06, 0.4); }
  const limb = (x, y, len) => seg(ph, len, 0.09, fur, y, x, 0.05);
  const u = { head, armL: limb(-0.42, 1.15, 0.75), armR: limb(0.42, 1.15, 0.75), legL: limb(-0.22, 0.55, 0.55), legR: limb(0.22, 0.55, 0.55), tail: [] };
  let parent = ph, y = 0.6, z = -0.4;
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Group(); s.position.set(0, y, z); parent.add(s);
    add(s, new THREE.CapsuleGeometry(0.05, 0.22, 3, 6), fur, 0, 0.13, 0);
    u.tail.push(s); parent = s; y = 0.26; z = 0;
  }
  u.tail[0].rotation.x = -1.2;
  root.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  root.scale.setScalar(0.8);
  scene.add(root);
  return { root, ph, u };
}
export function animateMonkey(m, t, speed) {
  const run = speed > 0.1, s = Math.sin(t * (run ? 15 : 3));
  m.ph.position.y = run ? Math.abs(s) * 0.25 : 0;
  m.u.armL.rotation.x = run ? -1 + s * 0.9 : 0.1; m.u.armR.rotation.x = run ? -1 - s * 0.9 : 0.1;
  m.u.legL.rotation.x = run ? -s * 0.9 : 0; m.u.legR.rotation.x = run ? s * 0.9 : 0;
  m.u.tail.forEach((seg, i) => { if (i) seg.rotation.x = Math.sin(t * (run ? 9 : 2) - i * 0.6) * 0.35 + 0.15; seg.rotation.z = Math.sin(t * 1.7 - i * 0.5) * 0.25; });
}
