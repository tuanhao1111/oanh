/* Village life: a row of tube houses (nhà ống) along the beach road, power poles with tangled wires,
   parked motorbikes, plastic stools, flags, bougainvillea and strings of lanterns. */
import { THREE, scene, colliders, shadeSpots, canvasTex, rand, LOW } from "./core.js";
import { H, ROADS, polyDist, coastDist, ROAD_HALF, SIDEWALK, roadEdge, pointAt, polyLen, JUNCTIONS, PLACES, LOT_DEPTH } from "./terrain.js";
import * as A from "./arch.js";
import { bakeSolids } from "./solids.js";
const CHILD0 = scene.children.length;

const R = rand(9090);
// fewer small props on weak devices or when the player picked "Thấp"
let QLOW = LOW; try { QLOW = QLOW || JSON.parse(localStorage.getItem("nt-settings") || "{}").q === "low"; } catch (e) {}
const detail = (p) => !QLOW && R() < p;
const pick = (a) => a[Math.floor(R() * a.length)];
const mtx = new THREE.Matrix4(), O = new THREE.Object3D();
function boxCol(x, z, w, d, rot) {   // same idea as world.js: a row of circles along the long side
  const long = Math.max(w, d), short = Math.min(w, d), along = w >= d ? 0 : Math.PI / 2, n = Math.max(1, Math.round(long / short)), step = long / n;
  for (let i = 0; i < n; i++) { const o = -long / 2 + step * (i + 0.5); colliders.push({ x: x + Math.cos(rot + along) * o, z: z - Math.sin(rot + along) * o, r: short / 2 + 0.15 }); }
}
function signMesh(text, bg, fg, w, h) {
  const tex = canvasTex(512, Math.round(512 * h / w), (g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 5; g.strokeRect(5, 5, cw - 10, ch - 10);
    g.fillStyle = fg; g.font = `800 ${Math.min(ch * 0.55, (cw * 1.5) / text.length)}px Manrope, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, cw / 2, ch / 2 + 3);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 }));
}
export const VSIGNS = [];

/* ---------- materials ---------- */
const grey = A.M.wall(0xb9b4aa), dark = A.M.flat(0x1e1a17), trim = A.M.flat(0xf4efe4), floorM = A.M.flat(0xcfc6b4);
const FACADES = [0xf3d27a, 0x9fd3c7, 0xf4b6a6, 0xa9c8f0, 0xf6efe0, 0xc9e29a, 0xf2a65a, 0xe7c6f0];
const SHOPS = [["CÀ PHÊ MUỐI", "#6b3e26"], ["BÁNH MÌ", "#d9822b"], ["SỬA XE MÁY", "#2f5d8a"], ["HẢI SẢN TƯƠI", "#0b6e8a"], ["THUỐC TÂY", "#2f8f4e"],
  ["NHÀ NGHỈ BIỂN XANH", "#1f6fb5"], ["ĐỒ LƯU NIỆM", "#a13d63"], ["BÁNH CĂN", "#b5532f"], ["NEM NƯỚNG", "#c0392b"], ["TIỆM MAY", "#7a4fd1"],
  ["NƯỚC MÍA", "#4f8f3a"], ["PHOTO · IN ẢNH", "#3c4a5a"], ["CƠM GÀ", "#e2a72e"], ["KEM DỪA", "#2ab3b1"]];
const STOOL = [A.M.flat(0xd8342c), A.M.flat(0x2f6fd0), A.M.flat(0x3aa35a)];
const BIKE = [0xd8342c, 0x1f2a36, 0xf2f2f2, 0x2f6fd0, 0x8a8f96].map((c) => A.M.flat(c, { metalness: 0.3, roughness: 0.45 }));
const tyre = A.M.flat(0x151515), chrome = A.M.flat(0xc7ccd1, { metalness: 0.8, roughness: 0.3 });
/* parked street bikes: drawn into BP (group PARKED_FB); PARKED keeps each one's matrix (front = +x, leaning on its stand) and colour */
export const PARKED = [], PARKED_FB = new THREE.Group(), BIKE_COLS = [0xd8342c, 0x1f2a36, 0xf2f2f2, 0x2f6fd0, 0x8a8f96];
const BP = A.builder();

/* ---------- street clutter on the house fronts: meters, posters, AC drip stains ---------- */
const meterM = A.M.flat(0xd6d8d2), meterWin = A.M.flat(0x26323a), stainM = new THREE.MeshBasicMaterial({ color: 0x1a1a14, transparent: true, opacity: 0.18, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
stainM.userData.noCast = true;
const POSTERS = [["CHO THUÊ", "#ffffff", "#d23c3c"], ["KHOAN CẮT\nBÊ TÔNG", "#ffe14d", "#1a1a1a"], ["HÚT HẦM\nCẦU", "#2f6fd0", "#ffffff"], ["DẠY KÈM\nTOÁN·ANH", "#ffffff", "#2f8f4e"], ["SỬA ỐNG\nNƯỚC", "#f2a12e", "#1a1a1a"]]
  .map(([t, bg, fg]) => new THREE.MeshStandardMaterial({ roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(64, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = "900 13px Manrope, sans-serif"; g.textAlign = "center";
    t.split("\n").forEach((ln, i, all) => g.fillText(ln, w / 2, h / 2 - (all.length - 1) * 8 + i * 16 + 4));
    g.font = "700 9px Manrope, sans-serif"; g.fillText("09xx.xxx.xxx", w / 2, h - 10);
  }) }));
function houseClutter(B, w, d, floors, fh, seed) {
  const front = d / 2, pil = w / 2 - 0.125;
  B.soft = true;
  // electricity meters: a little grey cluster on the left pillar, wires running up
  for (let i = 0; i < 1 + (seed % 3); i++) { const y = 1.55 + i * 0.34; B.box(meterM, 0.18, 0.26, 0.09, -pil, y, front + 0.05); B.box(meterWin, 0.1, 0.07, 0.01, -pil, y + 0.05, front + 0.1); }
  B.box(dark, 0.02, fh - 1.5, 0.02, -pil + 0.06, 1.5 + (fh - 1.5) / 2, front + 0.06);
  // a stuck-on advert on the right pillar
  if (seed % 2 === 0) { const g = new THREE.PlaneGeometry(0.2, 0.3); g.translate(pil, 1.45 + (seed % 5) * 0.06, front + 0.006); B.geo(POSTERS[seed % POSTERS.length], g); }
  // drip stains under the AC units, dark streaks down the upper facades
  for (let f = 1; f < floors; f++) {
    const fy = 0.15 + fh * f, len = 1.2 + ((seed * 7 + f) % 5) * 0.12;
    const g = new THREE.PlaneGeometry(0.22, len); g.translate(w / 2 - 0.55, fy + 2.12 - len / 2, d / 2 - 1.19); B.geo(stainM, g);
  }
  // potted plants at the pillar feet
  if (seed % 3 !== 1) A.potPlant(B, -pil + 0.05, 0.15, front - 0.35, seed % 2 ? "green" : "pink");
  B.soft = false;
}

/* ---------- parts ---------- */
function motorbike(B, x, z, ry, col = true, local = false) {
  // local = inside a building being built with B.matrix (x, z in the building's space, standing on its floor)
  const y = local ? 0.15 : H(x, z), prev = B.matrix;
  let base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, local ? 0 : 0.12)), new THREE.Vector3(1, 1, 1));
  if (local && prev) base = prev.clone().multiply(base);
  const T = local ? B : BP, prevT = T.matrix;   // street bikes go to their own group, so the AI model can stand in for them
  T.matrix = base;
  const body = pick(BIKE);
  if (!local) PARKED.push({ m: base.clone(), col: BIKE.indexOf(body) });
  for (const wx of [-0.62, 0.62]) T.geo(tyre, new THREE.TorusGeometry(0.27, 0.075, 6, 14).translate(wx, 0.33, 0));
  T.box(body, 0.95, 0.32, 0.3, 0, 0.62, 0); T.box(body, 0.35, 0.5, 0.32, 0.5, 0.78, 0, 0, 0, -0.35);
  T.box(dark, 0.62, 0.11, 0.3, -0.12, 0.86, 0); T.box(chrome, 0.06, 0.06, 0.66, 0.68, 1.08, 0);
  T.box(chrome, 0.05, 0.6, 0.05, 0.62, 0.72, 0, 0, 0, -0.35); T.sphere(chrome, 0.08, 0.76, 0.95, 0);
  T.box(chrome, 0.5, 0.06, 0.06, -0.35, 0.42, 0.18);   // exhaust
  T.matrix = prevT;
  if (col) colliders.push({ x, z, r: 0.55 });
}
function stools(B, x, z) {
  const y = H(x, z);
  B.box(A.M.flat(0x9aa0a6, { metalness: 0.5 }), 0.8, 0.04, 0.6, x, y + 0.62, z);
  for (const [dx, dz] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]]) B.box(A.M.flat(0x6f7478), 0.03, 0.6, 0.03, x + dx, y + 0.31, z + dz);
  for (const [dx, dz] of [[-0.75, 0], [0.75, 0], [0, 0.65]]) B.cyl(pick(STOOL), 0.17, 0.2, 0.38, x + dx, y + 0.19, z + dz, 8);
  colliders.push({ x, z, r: 0.6 });
}
function laundry(B, w, y, z) {
  B.box(A.M.flat(0x555555), w * 0.7, 0.015, 0.015, 0, y, z);
  const cols = [0xff6f91, 0xffffff, 0x2f6fd0, 0xffd23f, 0x3aa35a];
  for (let i = 0; i < 4; i++) B.box(A.M.flat(pick(cols)), 0.35, 0.45 + R() * 0.2, 0.02, -w * 0.3 + i * w * 0.2, y - 0.28, z);
}
/* ---------- shop interiors: each kind of shop shows what it sells ---------- */
const glassM = new THREE.MeshStandardMaterial({ color: 0xcfeaf2, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.32 });
const steelM = A.M.flat(0xc7ccd1, { metalness: 0.7, roughness: 0.35 }), woodM = A.M.wood(0xb98a5a), shelfM = A.M.flat(0xe9e4da);
const GOODS = [0xe2463a, 0x2f6fd0, 0xf2b52e, 0x3aa35a, 0xffffff, 0xf08bb5, 0x8a5a3a].map((c) => A.M.flat(c));
const crossM = new THREE.MeshStandardMaterial({ color: 0x2fbf5a, emissive: 0x22ff66, emissiveIntensity: 0.55, roughness: 0.4 });
const iceM = A.M.flat(0xeaf6fb, { roughness: 0.3 }), foamM = A.M.flat(0xf7f7f2), tubM = A.M.flat(0x2f6fd0), fishM = A.M.flat(0x9fb3c0, { metalness: 0.4, roughness: 0.35 });
function shelves(B, w, z, h = 2.2, rows = 4, goods = true) {
  const sw = w - 0.8;
  B.box(shelfM, sw, h, 0.06, 0, 0.15 + h / 2, z - 0.18);
  for (let r = 0; r < rows; r++) {
    const y = 0.35 + r * (h - 0.3) / (rows - 1);
    B.box(shelfM, sw, 0.04, 0.36, 0, y, z);
    if (goods) for (let x = -sw / 2 + 0.12; x < sw / 2 - 0.1; x += 0.16 + R() * 0.08) {
      const gh = 0.12 + R() * 0.2; B.box(pick(GOODS), 0.1 + R() * 0.06, gh, 0.18, x, y + 0.02 + gh / 2, z + (R() - 0.5) * 0.08);
    }
  }
}
function counter(B, w, z, len, glass = false) {
  B.soft = false;
  B.box(glass ? steelM : woodM, len, 0.08, 0.6, 0, 0.98, z);
  if (glass) { B.box(glassM, len - 0.05, 0.75, 0.55, 0, 0.56, z); B.box(steelM, len, 0.1, 0.6, 0, 0.2, z); }
  else B.box(A.M.flat(0x8a6a4a), len - 0.05, 0.85, 0.55, 0, 0.58, z);
  B.soft = true;
}
function plasticSet(B, x, z) {
  B.box(steelM, 0.7, 0.04, 0.5, x, 0.62, z);
  for (const [dx, dz] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]]) B.box(A.M.flat(0x6f7478), 0.03, 0.47, 0.03, x + dx, 0.38, z + dz);
  for (const [dx, dz] of [[-0.62, 0], [0.62, 0]]) B.cyl(pick(STOOL), 0.15, 0.18, 0.34, x + dx, 0.32, z + dz, 8);
}
function hungTyre(B, x, y, z, ry = 0) { B.geo(tyreM2, new THREE.TorusGeometry(0.28, 0.08, 6, 14).rotateY(ry).translate(x, y, z)); }
const tyreM2 = A.M.flat(0x1b1b1b);
function shopFront(B, w, front, fh, kind) {
  const back = front - BAY + 0.35, mid = front - BAY / 2, k = kind;
  const shutter = (h) => B.box(A.M.tin(0xb8bec4), w - 0.5, h, 0.08, 0, fh - 0.28 - h / 2, front - 0.06);
  if (/THUỐC/.test(k)) {
    shelves(B, w, back, 2.4, 5);
    counter(B, w, front - 0.9, w - 1.2, true);
    for (let i = 0; i < 10; i++) B.box(pick(GOODS), 0.12, 0.08, 0.1, -w / 2 + 0.9 + i * (w - 1.8) / 10, 0.4 + (i % 2) * 0.25, front - 0.9);
    // green cross light-box sticking out over the sidewalk
    const cx = w / 2 - 0.35, cy = fh + 0.6, cz = front + 0.35;
    B.box(crossM, 0.08, 0.6, 0.2, cx, cy, cz); B.box(crossM, 0.08, 0.2, 0.6, cx, cy, cz);
    B.box(steelM, 0.06, 0.06, 0.5, cx, cy + 0.38, cz - 0.25);
    shutter(0.4);
  } else if (/SỬA XE/.test(k)) {
    for (let i = 0; i < 4; i++) hungTyre(B, -w / 2 + 0.6 + i * 0.62, 1.7 + (i % 2) * 0.25, back - 0.15);     // tyres hung on the wall
    for (let i = 0; i < 3; i++) B.geo(tyreM2, new THREE.TorusGeometry(0.28, 0.08, 6, 14).rotateX(Math.PI / 2).translate(w / 2 - 0.6, 0.25 + i * 0.16, back + 0.2));   // stack
    B.soft = false; B.box(A.M.flat(0xc0392b, { metalness: 0.3 }), 0.7, 0.75, 0.4, -w / 2 + 0.65, 0.53, back + 0.25); B.soft = true;    // red tool cabinet
    for (let i = 0; i < 3; i++) B.box(steelM, 0.6, 0.02, 0.02, -w / 2 + 0.65, 0.93 + i * 0.01, back + 0.05);
    B.cyl(A.M.flat(0x2f6fd0, { metalness: 0.4 }), 0.18, 0.18, 0.6, w / 2 - 1.3, 0.45, back + 0.3, 10, Math.PI / 2);   // air compressor tank
    B.geo(A.M.flat(0x111111), new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2).translate(0.2, 0.165, mid));    // oil stain
    motorbike(B, 0, mid + 0.1, Math.PI / 2 + 0.2, false, true);                                                           // bike being fixed
    B.box(A.M.flat(0xf2b52e), 0.8, 0.35, 0.03, -w / 2 + 0.8, 2.4, front - 0.3);                                   // "VÁ XE" board
  } else if (/HẢI SẢN/.test(k)) {
    for (let i = 0; i < 3; i++) { const x = -w / 2 + 0.9 + i * (w - 1.8) / 2; B.box(foamM, 0.7, 0.4, 0.5, x, 0.35, front - 0.6); B.box(iceM, 0.62, 0.06, 0.42, x, 0.56, front - 0.6); for (let f = 0; f < 3; f++) B.geo(fishM, new THREE.SphereGeometry(0.09, 8, 6).scale(2.2, 0.6, 1).translate(x - 0.15 + f * 0.15, 0.62, front - 0.6 + (R() - 0.5) * 0.2)); }
    for (const x of [-w / 2 + 0.8, w / 2 - 0.8]) B.cyl(tubM, 0.38, 0.32, 0.35, x, 0.33, mid - 0.3, 14);
    B.box(A.M.flat(0x6f7478), 0.5, 0.9, 0.4, 0, 0.6, back + 0.2);   // scale on a stand
  } else if (/LƯU NIỆM/.test(k)) {
    shelves(B, w, back, 2.3, 4);
    for (let i = 0; i < 4; i++) B.geo(A.M.flat(0xf0dca6), new THREE.ConeGeometry(0.32, 0.2, 14).translate(-w / 2 + 0.7 + i * 0.6, 2.55, front - 0.35));   // nón lá hung up
    for (let i = 0; i < 3; i++) B.box(pick(GOODS), 0.5, 0.6, 0.02, w / 2 - 0.6 - i * 0.55, 2.1, front - 0.25);        // T-shirts
    counter(B, w, mid, 1.4);
  } else if (/TIỆM MAY/.test(k)) {
    B.box(woodM, 1.2, 0.06, 0.6, -0.6, 0.78, mid); B.box(A.M.flat(0x222222), 0.5, 0.3, 0.18, -0.6, 0.96, mid);      // sewing machine
    for (let i = 0; i < 6; i++) B.cyl(pick(GOODS), 0.08, 0.08, 1.0, -w / 2 + 0.6 + i * 0.22, 0.65, back, 10);     // fabric rolls standing
    B.cyl(A.M.flat(0xe9dccb), 0.16, 0.2, 0.6, w / 2 - 0.8, 1.15, mid); B.cyl(steelM, 0.02, 0.02, 0.8, w / 2 - 0.8, 0.45, mid, 6);   // dress form
  } else if (/PHOTO/.test(k)) {
    counter(B, w, mid, w - 1.4);
    B.box(A.M.flat(0xdddddd), 0.6, 0.45, 0.5, -0.6, 1.25, mid); B.box(A.M.flat(0x333333), 0.5, 0.35, 0.05, 0.5, 1.2, mid - 0.15);
    for (let i = 0; i < 5; i++) B.box(pick(GOODS), 0.4, 0.3, 0.03, -w / 2 + 0.7 + i * 0.6, 1.9 + (i % 2) * 0.4, back - 0.16);   // photo frames
  } else if (/NHÀ NGHỈ/.test(k)) {
    B.soft = false; B.box(glassM, w - 1.6, 2.5, 0.05, -0.5, 1.4, front - 0.3); B.soft = true;                        // glass front, door gap on the right
    counter(B, w, back + 0.3, 1.6);
    B.cyl(A.M.flat(0xb5532f), 0.2, 0.15, 0.4, w / 2 - 0.6, 0.35, front - 0.8, 10); B.sphere(A.M.flat(0x3a8a3a), 0.35, w / 2 - 0.6, 0.85, front - 0.8);
  } else {
    // food & drink: counter / cart at the front, plastic tables inside, menu board
    const drinks = /CÀ PHÊ|NƯỚC MÍA|KEM/.test(k);
    if (/BÁNH MÌ/.test(k)) { counter(B, w, front - 0.55, 1.4, true); for (let i = 0; i < 6; i++) B.geo(A.M.flat(0xd99a4a), new THREE.CapsuleGeometry(0.05, 0.25, 3, 6).rotateZ(Math.PI / 2).translate(-0.5 + i * 0.2, 0.85, front - 0.55)); }
    else if (/NƯỚC MÍA/.test(k)) { B.soft = false; B.box(A.M.flat(0x3aa35a), 0.7, 0.9, 0.5, -w / 2 + 0.7, 0.6, front - 0.5); B.soft = true; B.cyl(steelM, 0.12, 0.12, 0.5, -w / 2 + 0.7, 1.2, front - 0.5, 10, 0, Math.PI / 2); for (let i = 0; i < 6; i++) B.cyl(A.M.flat(0x8aa04a), 0.03, 0.03, 1.6, -w / 2 + 0.35 + i * 0.05, 0.95, back + 0.1, 5, 0.1, 0); }
    else counter(B, w, back + 0.35, Math.min(2, w - 1.2));
    plasticSet(B, 0, mid + 0.15);
    if (w > 4.2) plasticSet(B, 0, front - 0.4);
    B.box(A.M.flat(0x2a2a2a), 0.9, 0.6, 0.03, w / 2 - 0.75, 2.1, back - 0.16);          // menu board
    if (drinks) for (let i = 0; i < 4; i++) B.cyl(pick(GOODS), 0.04, 0.04, 0.16, -0.3 + i * 0.2, 1.1, back + 0.35, 8);
    shutter(0.35 + R() * 0.3);
  }
}

/** nhà ống: narrow, deep, 2–4 storeys, open shopfront below (an arcade 2.6 m deep), balconies above.
    Local space: front faces +z. kind = the shop sign, which decides what is shown in the shop. */
const BAY = 2.6;
function tubeHouse(B, w, d, floors, color, kind = "") {
  const fh = 3.1, Ht = floors * fh, fac = A.M.wall(color);
  B.box(grey, w, Ht, d - BAY, 0, Ht / 2 + 0.15, -BAY / 2);                    // party walls / body
  B.box(A.M.flat(0xd9d2c4), w, 0.15, BAY + 0.1, 0, 0.08, d / 2 - BAY / 2);     // shop floor (terrazzo)
  B.box(A.M.wall(0xe8e2d6), w - 0.5, 2.8, 0.1, 0, 1.55, d / 2 - BAY);        // lit back wall of the shop
  B.box(A.M.flat(0xf1ece2), w - 0.3, 0.1, BAY, 0, fh - 0.12, d / 2 - BAY / 2); // shop ceiling
  for (const sd of [-1, 1]) B.box(fac, 0.25, fh, BAY, sd * (w / 2 - 0.125), fh / 2 + 0.15, d / 2 - BAY / 2);  // side walls of the bay
  B.box(fac, w, 0.45, 0.3, 0, fh - 0.05, d / 2 - 0.15);                       // beam over the opening
  B.soft = true;   // shop contents never block walking except where noted (counters set B.soft = false)
  shopFront(B, w, d / 2, fh, kind);
  B.soft = false;
  houseClutter(B, w, d, floors, fh, Math.round(w * 97 + d * 31));
  // canvas awning over the shop opening (under the sign), striped, sloping out over the sidewalk
  if (Math.round(w * 131 + d * 17) % 3 !== 0) {
    B.soft = true;
    const AW = [[0x2f8f4e, 0xf4f1ea], [0xd8342c, 0xf4f1ea], [0x2f6fd0, 0xf4f1ea], [0xf2a12e, 0x8a3a1a]][Math.round(w * 7) % 4].map((c) => A.M.flat(c, { side: THREE.DoubleSide }));
    const n = Math.max(4, Math.round(w / 0.45)), sw = (w - 0.3) / n;
    for (let i = 0; i < n; i++) B.box(AW[i % 2], sw, 0.03, 1.15, -w / 2 + 0.15 + sw * (i + 0.5), 2.5, d / 2 + 0.5, 0, 0.32);
    for (let i = 0; i < n; i++) B.box(AW[i % 2], sw, 0.22, 0.02, -w / 2 + 0.15 + sw * (i + 0.5), 2.2, d / 2 + 1.06);   // valance
    B.soft = false;
  }
  if (floors > 1) B.box(grey, w, Ht - fh, BAY - 1.3, 0, fh + (Ht - fh) / 2 + 0.15, d / 2 - BAY + (BAY - 1.3) / 2);   // upper floors fill the space above the arcade
  const hs = Math.round(w * 131 + d * 17);   // per-house variety without touching the shared random stream
  const trimC = A.M.flat([0xf4efe4, 0xe9e1cf, 0xffffff, 0xd9d2c4][hs % 4]);
  for (let f = 1; f < floors; f++) {
    const fy = 0.15 + fh * f;
    B.box(fac, w, fh, 0.2, 0, fy + fh / 2, d / 2 - 1.3);                      // facade
    // relief: pilasters at the party walls and a moulded band at every floor line
    for (const sd of [-1, 1]) B.box(trimC, 0.26, fh, 0.36, sd * (w / 2 - 0.13), fy + fh / 2, d / 2 - 1.2);
    B.box(trimC, w + 0.08, 0.16, 0.42, 0, fy + 0.02, d / 2 - 1.14);
    B.box(trimC, w + 0.02, 0.08, 0.3, 0, fy + 0.15, d / 2 - 1.12);
    A.doorAt(B, 0, fy + 0.07, d / 2 - 1.2, 1.3, 2.2);
    A.windowAt(B, 0, fy + 2.6, d / 2 - 1.2, 1.2, 0.35, { shutters: false });  // transom
    A.balconyAt(B, 0, fy, d / 2 - 1.2, w - 0.2, 1.0);
    if (detail(0.35)) laundry(B, w, fy + 2.2, d / 2 - 0.4);
    if (R() < 0.4) A.acUnit(B, w / 2 - 0.55, fy + 2.4, d / 2 - 1.05);
    if (detail(0.3)) for (let k = 0; k < 5; k++) B.sphere(A.M.flat(0xe0458f), 0.22 + R() * 0.12, -w / 2 + 0.3 + R() * 0.5, fy + 0.4 - k * 0.35, d / 2 - 0.3 + R() * 0.2, 0.8);   // bougainvillea spill
  }
  // top: decorative parapet, and either a little false tile roof or a flat roof with a water tank
  B.box(fac, w, 0.9, 0.22, 0, Ht + 0.6, d / 2 - 1.3);
  B.box(trim, w + 0.1, 0.12, 0.3, 0, Ht + 1.08, d / 2 - 1.3);
  if (R() < 0.5) B.box(A.M.tile(0xffffff), w + 0.2, 0.1, 1.6, 0, Ht + 0.95, d / 2 - 2.0, 0, -0.45);
  A.flatRoof(B, w, d - 1.2, Ht + 0.15, grey, { tank: R() < 0.7, z: -0.6 });
  return Ht;
}

/* ---------- rows of tube houses along the streets ---------- */
const built = { houses: 0, bikes: 0, rej: {} };
export const VROWS = [];   // footprints NPCs must walk around: {x0, x1, z0, z1}
import { TRAILS } from "./terrain.js";
{
  const B = A.builder();
  // side +1: houses south of the road facing north; -1: north of the road facing south
  // every row sits on the land side of its street; depth shrinks to fit the block between two streets
  const rows = [[2, -1, -31, -9], [3, -1, 9, 33], [0, -1, -46, 46], [7, -1, -29, 35]];   // the last: houses on the north side of Yersin
  const rej = (k) => (built.rej[k] = (built.rej[k] || 0) + 1);
  // game.js builds some places after the village: the house for sale (44,46), the rented eatery lot (30,64), the coconut cart, the chores board
  const GAME_SPOTS = [[44, 46, 5.8], [30, 64, 5.5], [7.5, 65, 2.5], [5.2, 63, 2.5]];
  const roadZ = (road, x) => { let rz = null, best = 9; for (const p of road) { const dd = Math.abs(p.x - x); if (dd < best) { best = dd; rz = p.z; } } return rz; };
  for (const [ri, side, xa, xb] of rows) {
    const road = ROADS[ri], setback = ROAD_HALF[ri] + SIDEWALK[ri] + 0.15;   // house fronts line up behind the sidewalk
    let x = xa;
    while (x < xb) {
      const w = 3.6 + R() * 1.2;
      let d = 7.5 + R() * 2;
      const cx = x + w / 2;
      x += w + (R() < 0.15 ? 2 + R() * 2 : 0.05);
      if (cx + w / 2 > xb || Math.abs(cx) < 8) continue;
      const zs = [roadZ(road, cx - w / 2), roadZ(road, cx), roadZ(road, cx + w / 2)];
      if (zs.includes(null)) continue;
      const rz = side > 0 ? Math.max(...zs) : Math.min(...zs);   // the road edge nearest the house along its whole width
      const front = rz + side * setback;
      const backOk = (dd) => { const bz = front + side * dd; return [cx - w / 2, cx, cx + w / 2].every((px) => { const [e, k] = roadEdge(px, bz); return e > (k >= 5 ? SIDEWALK[k] + 0.3 : 1.7); }); };   // backs stay off a town street's sidewalk
      while (d > 4.4 && !backOk(d)) d -= 0.5;
      if (d <= 4.4) { rej("road"); continue; }
      const cz = front + side * d / 2, back = front + side * d;
      const y0 = Math.min(H(cx - w / 2, front), H(cx + w / 2, front), H(cx, cz), H(cx - w / 2, back), H(cx + w / 2, back));
      if (y0 < 0.6 || coastDist(cx, back) < 4) { rej("low/coast"); continue; }
      if (Math.hypot(cx, cz - 57) < 13) { rej("plaza"); continue; }
      const corners = [[cx - w / 2, front], [cx + w / 2, front], [cx - w / 2, back], [cx + w / 2, back], [cx, cz]];
      if (corners.some(([px, pz]) => TRAILS.some((t) => polyDist(px, pz, t, 4) < 2.2))) { rej("trail"); continue; }
      if (GAME_SPOTS.some(([kx, kz, kr]) => Math.max(Math.abs(kx - cx) - w / 2, Math.abs(kz - cz) - d / 2, 0) < kr && Math.hypot(Math.max(0, Math.abs(kx - cx) - w / 2), Math.max(0, Math.abs(kz - cz) - d / 2)) < kr)) { rej("game"); continue; }
      // never on a cross street or its sidewalk (the town streets run north–south past the row ends)
      if (corners.some(([px, pz]) => ROADS.some((r, k) => k >= 5 && k !== ri && polyDist(px, pz, r, 12) < ROAD_HALF[k] + SIDEWALK[k] + 0.2))) { rej("street"); continue; }
      if (colliders.some((c) => Math.abs(c.x - cx) < w / 2 + c.r && Math.abs(c.z - cz) < d / 2 + c.r)) { rej("collider"); continue; }
      // Trần Phú faces the sea: taller, hotel-like houses there (same random draw, so the layout stays put)
      const fr = R(), floors = ri === 0 ? 3 + Math.floor(fr * 4.5) : 2 + Math.floor(fr * 2.2), color = pick(FACADES), rot = side > 0 ? Math.PI : 0;
      B.matrix = new THREE.Matrix4().compose(new THREE.Vector3(cx, y0, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), new THREE.Vector3(1, 1, 1));
      B.box(A.M.flat(0xcfc6b4), w + 0.1, 1.2, d, 0, -0.45, 0);              // footing
      const [txt, bg] = SHOPS[built.houses % SHOPS.length];
      tubeHouse(B, w, d, floors, color, txt);
      B.matrix = null;
      const sm = signMesh(txt, bg, "#fff", w - 0.3, 0.62); sm.position.set(cx, y0 + 3.0, front - side * 0.08); sm.rotation.y = rot;
      scene.add(sm); VSIGNS.push(sm.material);
      boxCol(cx, cz + side * 0.6, w, d - 1.2, 0);
      VROWS.push({ x0: cx - w / 2 - 0.3, x1: cx + w / 2 + 0.3, z0: Math.min(front, back) - 0.3, z1: Math.max(front, back) + 0.3 });
      shadeSpots.push([cx, cz, w * 0.6]);
      // street life in front
      // parked bikes: on the sidewalk, nose to the shop front, side by side (never on the road)
      const fz = front - side * 0.85, free = (bx) => !colliders.some((c) => Math.hypot(c.x - bx, c.z - fz) < c.r + 0.45);
      const bx1 = cx - w / 4, bx2 = cx + w / 4 - 0.2;
      if (R() < 0.75 && free(bx1)) { motorbike(B, bx1, fz, Math.PI / 2 + (R() - 0.5) * 0.25); built.bikes++; }
      if (detail(0.35) && free(bx2)) { motorbike(B, bx2, fz, Math.PI / 2 + (R() - 0.5) * 0.25); built.bikes++; }
      if (/CÀ PHÊ|BÁNH|NƯỚC|KEM|CƠM|NEM|HẢI/.test(txt) && R() < 0.8) stools(B, cx, front + side * 0.6);
      if (detail(0.45)) A.potPlant(B, cx + w / 2 - 0.4, H(cx, front - side * 0.3), front - side * 0.3, "pink");
      built.houses++;
    }
  }
  /* ---------- the town streets: house rows on both sides, following the street's curve ----------
     walked by arc length; each lot is a rectangle turned to face the street. Kept off other streets and their
     sidewalks, the junction corners, trails, landmarks and anything already standing; on the coast road the lots
     on the sea side become narrow mini-hotels, as along Nha Trang's seafront. */
  const HOTELS = ["KHÁCH SẠN SAO BIỂN", "KHÁCH SẠN HẢI ÂU", "KHÁCH SẠN NGỌC LAN", "KHÁCH SẠN SÓNG XANH", "KHÁCH SẠN BIỂN NGỌC", "KHÁCH SẠN HOA SỨ"];
  const KEEP_OUT = [...GAME_SPOTS, [PLACES.ponagar.x, PLACES.ponagar.z, 24], [-30, 25.5, 6.5], [-73, 75.9, 9], [PLACES.yte.x, PLACES.yte.z, 7], [PLACES.vua.x, PLACES.vua.z, 6.5],
    ...["tro", "quan", "taphoa", "fishing"].filter((k) => PLACES[k]).map((k) => [PLACES[k].x, PLACES[k].z, 6])];
  const lots = [];   // {cx, cz, ux, uz, fx, fz, w, d}: u along the street, f out of the facade
  const inLot = (px, pz, L, pad) => { const dx = px - L.cx, dz = pz - L.cz; return Math.abs(dx * L.ux + dz * L.uz) < L.w / 2 + pad && Math.abs(dx * L.fx + dz * L.fz) < L.d / 2 + pad; };
  const streetSigns = new Map();
  const signFor = (txt, bg, w) => { const k = txt + w.toFixed(1); if (!streetSigns.has(k)) { const m = signMesh(txt, bg, "#fff", w, 0.62); VSIGNS.push(m.material); streetSigns.set(k, m); return m; } const m = streetSigns.get(k); return new THREE.Mesh(m.geometry, m.material); };
  let shopI = 5, hotelI = 0;
  for (const ri of [5, 6, 7, 8, 9]) for (const side of [1, -1]) {
    const road = ROADS[ri], len = polyLen(road), setback = ROAD_HALF[ri] + SIDEWALK[ri] + 0.15;
    let sa = 2;
    while (sa < len - 2) {
      const hotelSide = ri === 9;
      const w = 3.8 + R() * 1.4;
      const dWant = 7 + R() * 2, gap = R() < 0.18 ? 2.5 + R() * 2.5 : 0.1, fr = R(), ci = R();
      const sc = sa + w / 2; sa += w + gap;
      if (sc + w / 2 > len - 1) break;
      const p = pointAt(road, sc), nx = -p.tz * side, nz = p.tx * side;   // n: from the street out to the lot
      const fx = p.x + nx * setback, fz = p.z + nz * setback;                // middle of the house front
      const pts = (d) => { const out = []; for (const a of [-0.5, 0, 0.5]) for (const b of [0, 0.5, 1]) out.push([fx + p.tx * w * a + nx * d * b, fz + p.tz * w * a + nz * d * b]); return out; };
      let d = Math.min(dWant, LOT_DEPTH - 0.5);
      const okBack = (d) => pts(d).every(([px, pz]) => ROADS.every((r, k) => k === 4 || k === 1 && polyDist(px, pz, r, 6) > 3 || polyDist(px, pz, r, 14) > (k === ri ? setback - 0.3 : (ROAD_HALF[k] ?? 1.8) + (SIDEWALK[k] || 0) + 0.4)));
      while (d > 4.6 && !okBack(d)) d -= 0.5;
      if (d <= 4.6) { rej("s-road"); continue; }
      const P = pts(d), cx = fx + nx * d / 2, cz = fz + nz * d / 2;
      if (JUNCTIONS.some((j) => P.some(([px, pz]) => Math.hypot(px - j.x, pz - j.z) < j.r + 3.2))) { rej("s-junction"); continue; }
      if (P.some(([px, pz]) => TRAILS.some((t) => polyDist(px, pz, t, 4) < 2.2))) { rej("s-trail"); continue; }
      if (KEEP_OUT.some(([kx, kz, kr]) => P.some(([px, pz]) => Math.hypot(px - kx, pz - kz) < kr))) { rej("s-keep"); continue; }
      if (P.some(([px, pz]) => coastDist(px, pz) < 3.5)) { rej("s-coast"); continue; }
      const ys = P.map(([px, pz]) => H(px, pz)), y0 = Math.min(...ys);
      if (y0 < 0.6 || Math.max(...ys) - y0 > 2.2) { rej("s-slope"); continue; }
      if (P.some(([px, pz]) => colliders.some((c) => c.r > 0 && Math.hypot(c.x - px, c.z - pz) < c.r + 0.6))) { rej("s-collider"); continue; }
      if (P.some(([px, pz]) => VROWS.some((r) => px > r.x0 && px < r.x1 && pz > r.z0 && pz < r.z1)) || P.some(([px, pz]) => lots.some((L) => inLot(px, pz, L, 0.2)))) { rej("s-house"); continue; }
      // a sea-facing lot on the coast road is a hotel when the sea is close behind it
      const hotel = hotelSide && coastDist(cx + nx * d, cz + nz * d) < 14;
      const floors = hotel ? 5 + Math.floor(fr * 3) : 2 + Math.floor(fr * 2.4), color = FACADES[Math.floor(ci * FACADES.length)];
      const ry = Math.atan2(-nx, -nz);   // local +z (the facade) faces the street
      B.matrix = new THREE.Matrix4().compose(new THREE.Vector3(cx, y0, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
      B.box(A.M.flat(0xcfc6b4), w + 0.1, 1.2 + (Math.max(...ys) - y0), d, 0, -0.45, 0);
      const [txt, bg] = hotel ? [HOTELS[hotelI++ % HOTELS.length], "#1f4f7a"] : SHOPS[shopI++ % SHOPS.length];
      tubeHouse(B, w, d, floors, color, hotel ? "NHÀ NGHỈ" : txt);
      B.matrix = null;
      const fy = H(fx, fz), ffx = -nx, ffz = -nz;   // ff: out of the facade, toward the street
      const sm = signFor(txt, bg, w - 0.3); sm.position.set(fx + ffx * 0.08, y0 + 3.0, fz + ffz * 0.08); sm.rotation.y = ry; scene.add(sm);
      if (hotel) { const vs = signFor(txt.replace("KHÁCH SẠN ", "KS "), "#1f4f7a", 2.6); vs.position.set(fx + ffx * 0.25 + p.tx * (w / 2 - 0.1), y0 + 3.1 * floors - 1.0, fz + ffz * 0.25 + p.tz * (w / 2 - 0.1)); vs.rotation.y = ry + Math.PI / 2; scene.add(vs); }
      boxCol(cx - nx * 0.6, cz - nz * 0.6, w, d - 1.2, ry);
      lots.push({ cx, cz, ux: p.tx, uz: p.tz, fx: ffx, fz: ffz, w, d });
      // footprint for NPC paths, as squares along the depth (a turned house would make one big box)
      const n = Math.max(1, Math.round(d / w)), sq = d / n;
      for (let k = 0; k < n; k++) { const qx = fx + nx * sq * (k + 0.5), qz = fz + nz * sq * (k + 0.5), h = (Math.abs(p.tx) + Math.abs(p.tz)) * Math.min(w, sq) / 2; VROWS.push({ x0: qx - h, x1: qx + h, z0: qz - h, z1: qz + h }); }
      shadeSpots.push([cx, cz, w * 0.6]);
      // parked bikes nose to the shop front, stools in the bay of the eateries, a pot plant
      const bz = 0.85, br = Math.atan2(-ffz, ffx) + Math.PI;
      for (const [o, pr] of [[-w / 4, 0.7], [w / 4 - 0.2, 0.3]]) {
        const px = fx + ffx * bz + p.tx * o, pz = fz + ffz * bz + p.tz * o;
        if (ci < pr + 0.05 && !colliders.some((c) => Math.hypot(c.x - px, c.z - pz) < c.r + 0.45)) { motorbike(B, px, pz, br + (ci - 0.5) * 0.25); built.bikes++; }
      }
      if (!hotel && /CÀ PHÊ|BÁNH|NƯỚC|KEM|CƠM|NEM|HẢI/.test(txt)) stools(B, fx - ffx * 0.6, fz - ffz * 0.6);
      if (ci > 0.5) A.potPlant(B, fx + ffx * 0.3 + p.tx * (w / 2 - 0.4), fy, fz + ffz * 0.3 + p.tz * (w / 2 - 0.4), "pink");
      built.houses++; built.street = (built.street || 0) + 1; if (hotel) built.hotels = (built.hotels || 0) + 1;
    }
  }
  B.build(scene);
  BP.build(PARKED_FB); scene.add(PARKED_FB);
}
/** waypoints that walk around any house block between a and b (empty if the way is clear) */
export function detour(ax, az, bx, bz) {
  // refine leg by leg until no leg cuts through a house (a few passes are plenty)
  let pts = [{ x: ax, z: az }, ...detour1(ax, az, bx, bz), { x: bx, z: bz }];
  for (let pass = 0; pass < 4; pass++) {
    let changed = false; const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      if (crossesRows(p.x, p.z, q.x, q.z)) { const w = detour1(p.x, p.z, q.x, q.z); if (w.length) { out.push(...w); changed = true; } }
      out.push(q);
    }
    pts = out.filter((p, i) => i === 0 || Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z) > 0.05);
    if (!changed) break;
  }
  return pts.slice(1, -1);
}
function detour1(ax, az, bx, bz) {
  // merge touching houses into blocks
  const rs = [...VROWS].sort((p, q) => p.x0 - q.x0), blocks = [];
  for (const r of rs) {
    const b = blocks.find((k) => r.x0 < k.x1 + 1.5 && r.x1 > k.x0 - 1.5 && r.z0 < k.z1 && r.z1 > k.z0);
    if (b) { b.x0 = Math.min(b.x0, r.x0); b.x1 = Math.max(b.x1, r.x1); b.z0 = Math.min(b.z0, r.z0); b.z1 = Math.max(b.z1, r.z1); }
    else blocks.push({ ...r });
  }
  const hits = (x0, z0, x1, z1, k) => { for (let i = 1; i < 30; i++) { const t = i / 30, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1) return true; } return false; };
  const wps = []; let cx = ax, cz = az;
  for (let guard = 0; guard < 3; guard++) {
    const k = blocks.find((b) => hits(cx, cz, bx, bz, b));
    if (!k) break;
    const W_ = k.x0 - 1.2, E_ = k.x1 + 1.2, inZ = (z) => z >= k.z0 && z <= k.z1;
    // level with the block: leave by the end on our own side; otherwise take the shorter way round
    const ex = inZ(cz) ? (cx < (k.x0 + k.x1) / 2 ? W_ : E_) : inZ(bz) ? (bx < (k.x0 + k.x1) / 2 ? W_ : E_)
      : Math.abs(cx - W_) + Math.abs(bx - W_) < Math.abs(cx - E_) + Math.abs(bx - E_) ? W_ : E_;
    const side = (z) => (z < k.z0 ? k.z0 - 1.2 : z > k.z1 ? k.z1 + 1.2 : z);
    wps.push({ x: cx, z: side(cz) }, { x: ex, z: side(cz) }, { x: ex, z: side(bz) });
    cx = ex; cz = side(bz);
  }
  return wps;
}
/** true if the straight segment a→b passes through a house row */
export function crossesRows(ax, az, bx, bz) {
  for (let k = 1; k < 24; k++) {
    const t = k / 24, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    if (VROWS.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) return true;
  }
  return false;
}

/* ---------- power poles + sagging wires along the road side ---------- */
const wireM = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
{
  const B = A.builder(), road = ROADS[0], poles = [], concrete = A.M.flat(0xa8a49c);
  for (let i = 2; i < road.length; i += 4) {
    // on the north sidewalk, at the kerb (lamps and houses are on the south side)
    const p = road[i], x = p.x, z = p.z - (ROAD_HALF[0] + 0.35);
    if (Math.abs(x) < 6 || roadEdge(x, z)[0] < 0.2 || colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.5)) continue;
    const y = H(x, z);
    B.cyl(concrete, 0.12, 0.2, 8, x, y + 4, z, 6);
    B.box(concrete, 1.8, 0.14, 0.14, x, y + 7.3, z); B.box(concrete, 1.2, 0.12, 0.12, x, y + 6.6, z);
    B.cyl(A.M.flat(0x4a4f55), 0.22, 0.22, 0.6, x + 0.35, y + 6.1, z + 0.2, 8);      // transformer can
    colliders.push({ x, z, r: 0.3 });
    poles.push({ x, y, z });
  }
  const wires = [];
  const sag = (a, b, dropAmt) => {
    const pts = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * dropAmt, a.z + (b.z - a.z) * t)); }
    wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.022, 3, false));
  };
  for (let i = 0; i < poles.length - 1; i++) {
    const a = poles[i], b = poles[i + 1];
    if (Math.hypot(a.x - b.x, a.z - b.z) > 30) continue;
    for (const [ox, oy, d] of [[-0.8, 7.35, 0.55], [0.8, 7.35, 0.55], [-0.5, 6.65, 0.8], [0.5, 6.65, 0.9], [0, 6.3, 1.2]])
      sag(new THREE.Vector3(a.x + ox, a.y + oy, a.z), new THREE.Vector3(b.x + ox, b.y + oy, b.z), d + R() * 0.3);
    // a messy bundle coiled on the pole
    if (!QLOW) for (let k = 0; k < 3; k++) wires.push(new THREE.TorusGeometry(0.25 + k * 0.05, 0.025, 4, 10).rotateX(Math.PI / 2 + R() * 0.4).translate(a.x, a.y + 5.2 + k * 0.15, a.z));
  }
  if (wires.length) { const m = new THREE.Mesh(mergeAll(wires), wireM); m.castShadow = false; scene.add(m); }
  B.build(scene);
}
function mergeAll(list) {
  // tiny local merge to avoid another import: concatenate non-indexed position/normal
  const geos = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; geos.forEach((g) => (n += g.attributes.position.count));
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3); let o = 0;
  geos.forEach((g) => { pos.set(g.attributes.position.array, o * 3); nrm.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  return out;
}

/* ---------- Vietnamese flags on a few houses + plaza poles (waving) ---------- */
const flagTex = canvasTex(150, 100, (g, w, h) => {
  g.fillStyle = "#da251d"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#ffcd00"; g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 13 : 32, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); }
  g.fill();
});
const flagGeo = new THREE.PlaneGeometry(1.5, 1, 10, 1).translate(0.75, 0, 0);
const flagBase = Float32Array.from(flagGeo.attributes.position.array);
const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.7 });
const flags = [];
{
  const spots = [[-6, 50, 8], [6, 50, 8], [-14, 66.9, 6], [16, 66.9, 6], [32, 66.8, 6], [-30, 66.7, 6]];
  const pole = A.M.flat(0xd9dde0, { metalness: 0.6, roughness: 0.3 }), B = A.builder();
  for (const [x, z, h] of spots) {
    if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.2)) continue;
    const y = H(x, z);
    B.cyl(pole, 0.05, 0.07, h, x, y + h / 2, z, 6); B.sphere(pole, 0.09, x, y + h + 0.05, z);
    const f = new THREE.Mesh(flagGeo, flagMat); f.position.set(x + 0.05, y + h - 0.55, z); f.rotation.y = -0.4; f.castShadow = true;
    scene.add(f); flags.push(f); colliders.push({ x, z, r: 0.2 });
  }
  B.build(scene);
}

/* ---------- strings of lanterns (đèn lồng) over the plaza axis and the eatery ---------- */
export const lanternMat = new THREE.MeshStandardMaterial({ color: 0xe23a2a, emissive: 0xff3a10, emissiveIntensity: 0.15, roughness: 0.5 });
const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffc56b, emissiveIntensity: 0 });
{
  const strings = [[[-6, 66.6, 5.4], [6, 66.6, 5.4]], [[-6, 64.4, 5.2], [6, 64.4, 5.2]], [[-4.5, 52, 5], [4.5, 52, 5]], [[13.4, 67.1, 3.1], [24.6, 67.1, 3.1]]];
  const wires = [], lan = [], bulbs = [], B = A.builder(), pole = A.M.flat(0x6b4a2a);
  for (const [a, b] of strings) {
    const ya = H(a[0], a[1]) + a[2], yb = H(b[0], b[1]) + b[2];
    for (const [px, pz, py] of [[a[0], a[1], ya], [b[0], b[1], yb]]) {
      if (!colliders.some((c) => Math.hypot(c.x - px, c.z - pz) < c.r + 0.3)) { B.cyl(pole, 0.06, 0.08, py - H(px, pz) + 0.2, px, (py + H(px, pz)) / 2, pz, 6); colliders.push({ x: px, z: pz, r: 0.2 }); }
    }
    const pts = [];
    for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, ya + (yb - ya) * t - Math.sin(Math.PI * t) * 0.8, a[1] + (b[1] - a[1]) * t)); }
    wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.015, 3, false));
    for (let k = 1; k < 16; k++) {
      const p = pts[k];
      if (k % 2) lan.push(new THREE.SphereGeometry(0.2, 8, 6).scale(1, 1.25, 1).translate(p.x, p.y - 0.3, p.z));
      else bulbs.push(new THREE.SphereGeometry(0.07, 6, 4).translate(p.x, p.y - 0.06, p.z));
    }
  }
  scene.add(new THREE.Mesh(mergeAll(wires), wireM));
  const lm = new THREE.Mesh(mergeAll(lan), lanternMat); scene.add(lm);
  scene.add(new THREE.Mesh(mergeAll(bulbs), bulbMat));
  B.build(scene);
}

/* ---------- per-frame ---------- */
export function updateVillage(dt, t, night) {
  // flags share one geometry: ripple it once per frame
  const p = flagGeo.attributes.position, n = p.count;
  for (let i = 0; i < n; i++) {
    const x = flagBase[i * 3], k = x / 1.5;
    p.array[i * 3 + 2] = Math.sin(t * 6 - x * 3.2) * 0.12 * k + Math.sin(t * 2.3) * 0.05 * k;
    p.array[i * 3 + 1] = flagBase[i * 3 + 1] - k * 0.06;
  }
  p.needsUpdate = true;
  lanternMat.emissiveIntensity = 0.15 + night * 1.4;
  bulbMat.emissiveIntensity = night * 3;
  for (const m of VSIGNS) m.emissiveIntensity = night * 0.45;
}
export const villageStats = built;
bakeSolids([scene, ...scene.children.slice(CHILD0)]);
