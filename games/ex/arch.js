/* Architecture kit: textured materials + reusable building parts, merged per material for speed.
   Everything here is plain geometry so it costs few draw calls once a building is "built". */
import { THREE, canvasTex, rand } from "./core.js";
import { recordSolid } from "./solids.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const R = rand(4242);

/* ---------- textures ---------- */
// plaster: speckled, with a dirty band at the foot of each wall face and a slight drip-stain near the top
export const plasterTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = 222 + R() * 33; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.fillRect(R() * w, R() * h, 2 + R() * 3, 2 + R() * 3); }
  for (let i = 0; i < 26; i++) {   // rain streaks
    const x = R() * w, len = 20 + R() * 70, gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, "rgba(120,110,95,.22)"); gr.addColorStop(1, "rgba(120,110,95,0)");
    g.fillStyle = gr; g.fillRect(x, 0, 2 + R() * 4, len);
  }
  const foot = g.createLinearGradient(0, h * 0.72, 0, h);
  foot.addColorStop(0, "rgba(90,78,60,0)"); foot.addColorStop(1, "rgba(90,78,60,.45)");
  g.fillStyle = foot; g.fillRect(0, h * 0.72, w, h * 0.28);
});
plasterTex.wrapS = plasterTex.wrapT = THREE.ClampToEdgeWrapping;
// clay tiles (ngói): rows of overlapping rounded tiles with shadow lines
export const tileTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#b9583a"; g.fillRect(0, 0, w, h);
  const rows = 12, cols = 10;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = (c + (r % 2) * 0.5) * (w / cols), y = r * (h / rows), s = 0.82 + R() * 0.3;
    g.fillStyle = `rgb(${Math.round(190 * s)},${Math.round(92 * s)},${Math.round(60 * s)})`;
    g.beginPath(); g.roundRect(x - w / cols / 2 + 1, y + 1, w / cols - 2, h / rows + 4, [0, 0, 10, 10]); g.fill();
    g.fillStyle = "rgba(60,20,10,.35)"; g.fillRect(x - w / cols / 2, y + h / rows - 2, w / cols, 3);
    if (R() < 0.12) { g.fillStyle = "rgba(60,70,40,.25)"; g.fillRect(x - 8, y + 4, 14, 8); }   // moss
  }
});
// corrugated metal (tôn)
export const tinTex = canvasTex(128, 128, (g, w, h) => {
  for (let x = 0; x < w; x++) { const v = 150 + Math.sin((x / w) * Math.PI * 16) * 60; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h); }
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(140,80,40,.18)"; g.fillRect(R() * w, R() * h, 3 + R() * 10, 2 + R() * 18); }   // rust
});
// wooden boards
export const plankTex = canvasTex(128, 128, (g, w, h) => {
  for (let x = 0; x < 8; x++) {
    const s = 0.8 + R() * 0.3; g.fillStyle = `rgb(${Math.round(150 * s)},${Math.round(100 * s)},${Math.round(60 * s)})`; g.fillRect(x * 16, 0, 16, h);
    g.fillStyle = "rgba(40,20,10,.4)"; g.fillRect(x * 16, 0, 1.5, h);
    for (let k = 0; k < 6; k++) { g.fillStyle = "rgba(60,30,15,.18)"; g.fillRect(x * 16 + 3 + R() * 10, R() * h, 1, 10 + R() * 30); }
  }
});

/* ---------- surface grain: world-space value noise breaks up flat colours (speckle + large grime patches) and
   varies roughness, so plain boxes read as plaster, paint or concrete instead of plastic. Chains any earlier patch. */
const GRAIN_NOISE = `
float gH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gH(i), gH(i + vec3(1,0,0)), f.x), mix(gH(i + vec3(0,1,0)), gH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gH(i + vec3(0,0,1)), gH(i + vec3(1,0,1)), f.x), mix(gH(i + vec3(0,1,1)), gH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
export function grain(m, amt = 0.14, grime = 0.12) {
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev?.(sh, r);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGW;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGW;" + GRAIN_NOISE)
      .replace("#include <color_fragment>", `#include <color_fragment>
      float gn = gN(vGW * 9.0) * 0.55 + gN(vGW * 2.7) * 0.45;
      float gg = smoothstep(0.45, 0.85, gN(vGW * 0.45 + 7.0));
      diffuseColor.rgb *= (1.0 + ${amt.toFixed(3)} * (gn - 0.5)) * (1.0 - ${grime.toFixed(3)} * gg);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (0.82 + 0.36 * gn), 0.05, 1.0);");
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : "") + "|grain";
  return m;
}
/* ---------- materials ---------- */
// relief from the colour textures themselves: plaster pits, tile ridges, plank seams (cheap: no extra texture)
export const BUMP = { wall: 3, tile: 4, wood: 3 };
const cache = new Map();
const std = (key, make) => { if (!cache.has(key)) { const m = make(); if (!(m.metalness > 0.55)) grain(m, m.map ? 0.08 : 0.14, m.map ? 0.08 : 0.12); cache.set(key, m); } return cache.get(key); };
export const M = {
  wall: (hex) => std("w" + hex, () => new THREE.MeshStandardMaterial({ color: hex, map: plasterTex, bumpMap: plasterTex, bumpScale: BUMP.wall, roughness: 0.92 })),
  tile: (hex = 0xffffff) => std("t" + hex, () => { const t = tileTex.clone(); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ color: hex, map: t, bumpMap: t, bumpScale: BUMP.tile, roughness: 0.85 }); }),
  tin: (hex) => std("n" + hex, () => new THREE.MeshStandardMaterial({ color: hex, map: tinTex, metalness: 0.45, roughness: 0.5 })),
  wood: (hex = 0xffffff) => std("p" + hex, () => new THREE.MeshStandardMaterial({ color: hex, map: plankTex, bumpMap: plankTex, bumpScale: BUMP.wood, roughness: 0.8 })),
  flat: (hex, extra = {}) => std("f" + hex + JSON.stringify(extra), () => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8, flatShading: true, ...extra })),
};
// windows: a small pool so the night can light them differently (warm lamp, cool tube light, TV, dark)
// window glass, each with its own night behaviour: warm bulbs, white tube lights, a flickering TV, rooms left dark
const WINK = [["warm", 0xffc56b, 1.0], ["warm", 0xffb070, 0.85], ["warm", 0xffd99a, 1.1], ["tube", 0xeef6ff, 0.9], ["tube", 0xdff0ff, 0.75], ["tv", 0x6fa8ff, 1], ["off", 0x000000, 0], ["off", 0x000000, 0], ["late", 0xffc56b, 0.95]];
export const WIN = WINK.map(([k, e, base]) => { const m = new THREE.MeshStandardMaterial({ color: 0x2a3c48, roughness: 0.08, metalness: 0.55, envMapIntensity: 2.2, emissive: e, emissiveIntensity: 0 }); m.userData = { k, base }; return m; });
/** night 0..1, t seconds, hour 0..24 */
export function updateWindows(night, t, hour = 20) {
  const late = hour >= 23 || hour < 5;
  for (const m of WIN) {
    const { k, base } = m.userData;
    let v = night * base;
    if (k === "tv") v = night * (0.55 + 0.35 * Math.sin(t * 7.3) * Math.sin(t * 2.1) + 0.25 * Math.sin(t * 13.7));
    else if (k === "late" && late) v = 0;
    else if (k === "warm" && late) v *= 0.35;
    m.emissiveIntensity = Math.max(0, v);
  }
}
export const pickWin = () => WIN[Math.floor(R() * WIN.length)];

/* ---------- chamfered box: a box whose 12 edges are cut at 45°, 26 faces, UVs per main face like BoxGeometry ---------- */
let QL = false; try { QL = JSON.parse(localStorage.getItem("nt-settings") || "{}").q === "low"; } catch (e) {}
export const BEVEL = { on: !QL, n: 0 };
const chamferCache = new Map();
function chamferBox(w, h, d, c) {
  const key = [w, h, d, c].map((v) => v.toFixed(3)).join(",");
  if (chamferCache.has(key)) return chamferCache.get(key).clone();
  const X = w / 2, Y = h / 2, Z = d / 2, pos = [], nor = [], uv = [];
  const facing = (a, b, cc, n) => {   // does a→b→c wind counter-clockwise around the outward normal n?
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]];
    return (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0;
  };
  const quad = (a, b, cc, dd, n, uvs) => {
    if (!facing(a, b, cc, n)) { [a, b, cc, dd] = [dd, cc, b, a]; uvs = [uvs[3], uvs[2], uvs[1], uvs[0]]; }
    for (const [p, t] of [[a, uvs[0]], [b, uvs[1]], [cc, uvs[2]], [a, uvs[0]], [cc, uvs[2]], [dd, uvs[3]]]) { pos.push(...p); nor.push(...n); uv.push(...t); }
  };
  const tri = (a, b, cc, n) => { if (!facing(a, b, cc, n)) [b, cc] = [cc, b]; for (const p of [a, b, cc]) { pos.push(...p); nor.push(...n); uv.push(0.5, 0.5); } };
  const U = [[0, 0], [1, 0], [1, 1], [0, 1]], k = Math.SQRT1_2;
  // main faces (inset by c)
  quad([X, -Y + c, Z - c], [X, -Y + c, -Z + c], [X, Y - c, -Z + c], [X, Y - c, Z - c], [1, 0, 0], U);
  quad([-X, -Y + c, -Z + c], [-X, -Y + c, Z - c], [-X, Y - c, Z - c], [-X, Y - c, -Z + c], [-1, 0, 0], U);
  quad([-X + c, Y, Z - c], [X - c, Y, Z - c], [X - c, Y, -Z + c], [-X + c, Y, -Z + c], [0, 1, 0], U);
  quad([-X + c, -Y, -Z + c], [X - c, -Y, -Z + c], [X - c, -Y, Z - c], [-X + c, -Y, Z - c], [0, -1, 0], U);
  quad([-X + c, -Y + c, Z], [X - c, -Y + c, Z], [X - c, Y - c, Z], [-X + c, Y - c, Z], [0, 0, 1], U);
  quad([X - c, -Y + c, -Z], [-X + c, -Y + c, -Z], [-X + c, Y - c, -Z], [X - c, Y - c, -Z], [0, 0, -1], U);
  // edge strips
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {   // along x
    const a = [-X + c, sy * Y, sz * (Z - c)], b = [X - c, sy * Y, sz * (Z - c)], e = [X - c, sy * (Y - c), sz * Z], f = [-X + c, sy * (Y - c), sz * Z];
    const n = [0, sy * k, sz * k]; quad(a, b, e, f, n, U);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {   // along y
    const a = [sx * X, -Y + c, sz * (Z - c)], b = [sx * X, Y - c, sz * (Z - c)], e = [sx * (X - c), Y - c, sz * Z], f = [sx * (X - c), -Y + c, sz * Z];
    const n = [sx * k, 0, sz * k]; quad(a, b, e, f, n, U);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {   // along z
    const a = [sx * (X - c), sy * Y, -Z + c], b = [sx * (X - c), sy * Y, Z - c], e = [sx * X, sy * (Y - c), Z - c], f = [sx * X, sy * (Y - c), -Z + c];
    const n = [sx * k, sy * k, 0]; quad(a, b, e, f, n, U);
  }
  // corner triangles
  const s3 = 1 / Math.sqrt(3);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const a = [sx * (X - c), sy * Y, sz * (Z - c)], b = [sx * X, sy * (Y - c), sz * (Z - c)], e = [sx * (X - c), sy * (Y - c), sz * Z];
    tri(a, b, e, [sx * s3, sy * s3, sz * s3]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  chamferCache.set(key, g);
  return g.clone();
}
/* ---------- builder: collect geometry by material, then merge ---------- */
export function builder() {
  const parts = new Map();
  const put = (m, geo) => {
    const g = geo.index ? geo.toNonIndexed() : geo; if (!g.attributes.uv) return;
    if (api.matrix) g.applyMatrix4(api.matrix);
    if (!parts.has(m)) parts.set(m, []); parts.get(m).push(g);
  };
  const O = new THREE.Object3D(), solids = [];
  const api = {
    matrix: null,   // optional Matrix4 applied to everything added (place a whole building inside a shared builder)
    /** geometry already positioned */
    geo(m, geo) { put(m, geo); return api; },
    box(m, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) {
      // big solid pieces (walls, counters, plinths, beams) get chamfered edges that catch the light
      const lo = Math.min(w, h, d), hi = Math.max(w, h, d), bev = BEVEL.on && lo >= 0.14 && hi >= 0.6 && !m.transparent;
      const g = bev ? chamferBox(w, h, d, Math.min(0.06, lo * 0.18)) : new THREE.BoxGeometry(w, h, d);
      if (bev) BEVEL.n++;
      O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.setScalar(1); O.updateMatrix(); g.applyMatrix4(O.matrix);
      if (!rx && !rz && !api.soft) recordSolid(solids, "box", w, h, d, x, y, z, ry, api.matrix);
      put(m, g); return api;
    },
    cyl(m, r0, r1, h, x, y, z, seg = 8, rx = 0, rz = 0) {
      const g = new THREE.CylinderGeometry(r0, r1, h, seg);
      O.position.set(x, y, z); O.rotation.set(rx, 0, rz); O.scale.setScalar(1); O.updateMatrix(); g.applyMatrix4(O.matrix);
      if (!rx && !rz && !api.soft) { const r = Math.max(r0, r1) * 2; recordSolid(solids, "cyl", r, h, r, x, y, z, 0, api.matrix); }
      put(m, g); return api;
    },
    soft: false,    // set true while adding parts that must never block walking (curtains, plants, signs…)
    sphere(m, r, x, y, z, sy = 1, seg = 7) {
      const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, sy, 1); g.translate(x, y, z); put(m, g); return api;
      void seg;
    },
    build(parent, { cast = true, receive = true } = {}) {
      for (const [m, list] of parts) {
        const mesh = new THREE.Mesh(mergeGeometries(list), m);
        mesh.castShadow = cast && !m.userData.noCast; mesh.receiveShadow = receive;
        parent.add(mesh);
      }
      parts.clear();
      if (solids.length) { (parent.userData.solids ||= []).push(...solids); solids.length = 0; }
      return parent;
    },
  };
  return api;
}

/* ---------- parts (all add into a builder; coordinates in the building's local space) ---------- */
const frameM = M.flat(0xf4efe4), sillM = M.flat(0xe8e0d0), darkM = M.flat(0x3a2a1e), potM = M.flat(0xb5532f), leafM = M.flat(0x4f8f3a), pinkM = M.flat(0xe0458f), railM = M.flat(0x2f3a40, { metalness: 0.5 }), inoxM = M.flat(0xd8dde2, { metalness: 0.8, roughness: 0.3 });
const SHUTTERS = [0x2f8f6b, 0x2f6fa8, 0x8a5a2b, 0x4a9fa8].map((c) => M.flat(c));

/** window on a wall facing +z at (x, y) with wall surface at z. side: rotate for walls facing ±x */
export function windowAt(B, x, y, z, w = 1.1, h = 1.2, { ry = 0, shutters = true, win = pickWin() } = {}) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const P = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  const box = (m, bw, bh, bd, lx, ly, lz, extra = 0) => { const [px, py, pz] = P(lx, ly, lz); B.box(m, bw, bh, bd, px, py, pz, ry + extra); };
  box(win, w, h, 0.06, 0, 0, 0.02);
  // a deep reveal: the frame stands 0.26 m proud of the wall so the glass reads as set back, and casts a shadow on it
  box(frameM, w + 0.2, 0.1, 0.28, 0, h / 2 + 0.05, 0.12); box(frameM, 0.1, h, 0.28, -w / 2 - 0.05, 0, 0.12); box(frameM, 0.1, h, 0.28, w / 2 + 0.05, 0, 0.12);
  box(frameM, 0.05, h, 0.08, 0, 0, 0.05);                 // mullion
  box(sillM, w + 0.35, 0.09, 0.36, 0, -h / 2 - 0.05, 0.17); // sill
  if (h > 0.6) { box(sillM, w + 0.5, 0.07, 0.48, 0, h / 2 + 0.24, 0.24); box(sillM, w + 0.5, 0.12, 0.06, 0, h / 2 + 0.2, 0.46); }   // ô văng: a thin concrete sun hood with a drip lip
  if (shutters) {
    const sm = SHUTTERS[Math.floor(R() * SHUTTERS.length)], open = 0.9 + R() * 0.5;
    for (const sd of [-1, 1]) {
      const hx = sd * (w / 2 + 0.1), lx = hx + sd * Math.cos(open) * w / 4, lz = 0.08 + Math.sin(open) * w / 4;
      const [px, py, pz] = P(lx, 0, lz); B.box(sm, w / 2, h, 0.05, px, py, pz, ry - sd * open);
    }
  }
}
/** wooden double door with frame and a step, wall facing +z */
export function doorAt(B, x, y, z, w = 1.3, h = 2.2, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (m, bw, bh, bd, lx, ly, lz) => B.box(m, bw, bh, bd, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, ry);
  const leaf = M.wood(0x9a6a40);
  at(leaf, w / 2 - 0.03, h, 0.08, -w / 4, h / 2, 0.03); at(leaf, w / 2 - 0.03, h, 0.08, w / 4, h / 2, 0.03);
  at(frameM, w + 0.3, 0.14, 0.3, 0, h + 0.07, 0.13); at(frameM, 0.14, h, 0.3, -w / 2 - 0.07, h / 2, 0.13); at(frameM, 0.14, h, 0.3, w / 2 + 0.07, h / 2, 0.13);   // deep jambs: the leaves sit in a reveal
  at(darkM, 0.05, 0.05, 0.05, -0.12, h * 0.48, 0.1); at(darkM, 0.05, 0.05, 0.05, 0.12, h * 0.48, 0.1);
  at(M.flat(0xcfc6b4), w + 0.8, 0.16, 0.7, 0, -0.08, 0.38);
}
export function potPlant(B, x, y, z, kind = R() < 0.5 ? "green" : "pink") {
  B.cyl(potM, 0.2, 0.15, 0.32, x, y + 0.16, z, 8);
  if (kind === "pink") { B.sphere(leafM, 0.32, x, y + 0.5, z, 0.8); B.sphere(pinkM, 0.2, x + 0.12, y + 0.62, z + 0.1, 0.8); B.sphere(pinkM, 0.16, x - 0.15, y + 0.55, z - 0.05, 0.8); }
  else { B.sphere(leafM, 0.3, x, y + 0.52, z, 1.1); B.sphere(leafM, 0.2, x + 0.15, y + 0.42, z + 0.1); }
}
/** balcony along a +z facing wall: slab, railing, plants */
export function balconyAt(B, x, y, z, w, depth = 0.9) {
  B.box(sillM, w, 0.14, depth, x, y, z + depth / 2);
  B.box(railM, w, 0.06, 0.06, x, y + 0.9, z + depth - 0.03);
  for (const sd of [-1, 1]) B.box(railM, 0.06, 0.06, depth, x + sd * (w / 2 - 0.03), y + 0.9, z + depth / 2);
  for (let i = 0; i <= Math.round(w / 0.22); i++) B.box(railM, 0.025, 0.84, 0.025, x - w / 2 + 0.05 + i * ((w - 0.1) / Math.round(w / 0.22)), y + 0.49, z + depth - 0.03);
  for (let i = 0; i < 2; i++) potPlant(B, x + (i ? 1 : -1) * (w / 2 - 0.35), y + 0.07, z + depth - 0.3);
}
/** pitched clay-tile roof along x (ridge parallel to x), eaves overhang */
export function tileRoof(B, w, d, rh, y, { over = 0.45, color = 0xffffff, wall = null, x = 0, z = 0 } = {}) {
  const tm = M.tile(color), half = d / 2 + over, slope = Math.hypot(half, rh), ang = Math.atan2(rh, half);
  const tex = tm.map; tex.repeat.set(Math.max(1, (w + over * 2) / 2.2), Math.max(1, slope / 2.2));
  for (const sd of [-1, 1]) B.box(tm, w + over * 2, 0.12, slope, x, y + rh / 2, z + sd * half / 2, 0, sd * ang);
  B.cyl(M.flat(0xa8452c), 0.13, 0.13, w + over * 2 + 0.1, x, y + rh + 0.02, z, 6, 0, Math.PI / 2);   // ridge
  for (const sd of [-1, 1]) B.box(M.flat(0x8f3a24), 0.18, 0.28, 0.3, x + sd * (w / 2 + over), y + rh + 0.12, z, 0, 0, 0); // ridge ends
  if (wall) {   // gable triangles
    const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]);
    for (const sd of [-1, 1]) {
      const g = new THREE.ShapeGeometry(s); g.rotateY(Math.PI / 2 * sd); g.translate(x + sd * w / 2, y, z);
      B.geo(wall, g);
    }
  }
  // fascia boards along the eaves
  for (const sd of [-1, 1]) B.box(M.flat(0xf4efe4), w + over * 2, 0.16, 0.06, x, y - 0.02, z + sd * (half - 0.02));
}
/** flat roof with low parapet + stainless water tank (very common on Vietnamese houses) */
export function flatRoof(B, w, d, y, wall, { tank = true, z = 0 } = {}) {
  B.box(M.flat(0xcfc6b4), w + 0.1, 0.2, d + 0.1, 0, y + 0.1, z);
  for (const sd of [-1, 1]) { B.box(wall, w + 0.1, 0.55, 0.15, 0, y + 0.45, z + sd * (d / 2)); B.box(wall, 0.15, 0.55, d, sd * (w / 2), y + 0.45, z); }
  B.box(sillM, w + 0.3, 0.1, 0.3, 0, y + 0.75, z + d / 2);
  if (tank) {
    const tx = w / 2 - 1, tz = z - d / 2 + 1.1;
    B.cyl(inoxM, 0.55, 0.55, 1.5, tx, y + 1.25, tz, 12, 0, Math.PI / 2);
    for (const sd of [-1, 1]) B.box(railM, 0.08, 0.5, 0.9, tx + sd * 0.55, y + 0.45, tz);
  }
}
export function acUnit(B, x, y, z, ry = 0) { B.box(M.flat(0xe8eaec), 0.8, 0.55, 0.3, x, y, z, ry); B.box(M.flat(0x9aa0a6), 0.5, 0.4, 0.02, x + Math.sin(ry) * 0.16, y, z + Math.cos(ry) * 0.16, ry); }
export const rnd = R;

/* ---------- curved pagoda roof (mái cong, đầu đao) ---------- */
const tileDS = (hex) => std("tds" + hex, () => new THREE.MeshStandardMaterial({ color: hex, map: tileTex, roughness: 0.8, side: THREE.DoubleSide }));
/** hip roof whose slopes sag (steep at the ridge, flat at the eaves) and whose four corners curl up */
export function curvedRoofGeo(w, d, h, { over = 0.9, lift = 0.7, nu = 12, nv = 7, pow = 1.7 } = {}) {
  const ex = w / 2 + over, ez = d / 2 + over, rx = Math.max(0.05, (w - d) / 2);
  const sides = [
    [[-ex, ez], [ex, ez], [-rx, 0], [rx, 0]], [[ex, ez], [ex, -ez], [rx, 0], [rx, 0]],
    [[ex, -ez], [-ex, -ez], [rx, 0], [-rx, 0]], [[-ex, -ez], [-ex, ez], [-rx, 0], [-rx, 0]],
  ];
  const pos = [], uv = [], idx = [];
  for (const [eA, eB, rA, rB] of sides) {
    const base = pos.length / 3, elen = Math.hypot(eB[0] - eA[0], eB[1] - eA[1]);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      const ex_ = eA[0] + (eB[0] - eA[0]) * u, ez_ = eA[1] + (eB[1] - eA[1]) * u;
      const rx_ = rA[0] + (rB[0] - rA[0]) * u, rz_ = rA[1] + (rB[1] - rA[1]) * u;
      const x = ex_ + (rx_ - ex_) * v, z = ez_ + (rz_ - ez_) * v;
      const c = Math.pow(Math.abs(2 * u - 1), 5);
      const y = h * Math.pow(v, pow) + lift * c * (1 - v) * (1 - v);
      pos.push(x, y, z); uv.push(u * elen / 2.2, v * Math.hypot(h, Math.max(ex, ez)) / 2.2);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c2 = a + nu + 1, d2 = c2 + 1;
      idx.push(a, b, c2, b, d2, c2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const jade = M.flat(0x2f8f6a, { roughness: 0.45 }), gold = M.flat(0xd9a93a, { metalness: 0.5, roughness: 0.4 });
function curl(B, m, pts, r) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 16, r, 6, false);
  B.geo(m, g);
}
/** pagoda roof: curved tiles + ridge + upturned corner hooks (+ two dragons facing a pearl if dragons) */
export function pagodaRoof(B, w, d, h, y, { x = 0, z = 0, over = 0.9, lift = 0.7, color = 0xffffff, dragons = false } = {}) {
  const g = curvedRoofGeo(w, d, h, { over, lift }); g.translate(x, y, z); B.geo(tileDS(color), g);
  const rx = Math.max(0.05, (w - d) / 2), ex = w / 2 + over, ez = d / 2 + over;
  B.box(M.flat(0x9a3a22), rx * 2 + 0.5, 0.28, 0.32, x, y + h + 0.1, z);   // ridge
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {   // đầu đao: curling hooks at the corners
    const cx = x + sx * ex, cz = z + sz * ez, cy = y + lift;
    const k = Math.min(1, over / 0.9);
    curl(B, jade, [[cx - sx * 0.45 * k, cy - 0.12, cz - sz * 0.45 * k], [cx, cy, cz], [cx + sx * 0.22 * k, cy + 0.22 * k, cz + sz * 0.22 * k], [cx + sx * 0.3 * k, cy + 0.42 * k, cz + sz * 0.3 * k]], 0.07 * k);
  }
  if (dragons) {
    for (const sx of [-1, 1]) {   // dragon body arcing toward the centre, head raised
      const e = x + sx * (rx + 0.1), top = y + h + 0.2;
      curl(B, jade, [[e, top, z], [e - sx * 0.35, top + 0.55, z], [e - sx * 0.8, top + 0.25, z], [e - sx * 1.25, top + 0.6, z], [e - sx * 1.45, top + 0.95, z]], 0.12);
      B.sphere(jade, 0.2, e - sx * 1.5, top + 1.0, z, 0.8);
      curl(B, gold, [[e, top, z], [e + sx * 0.15, top + 0.5, z], [e - sx * 0.05, top + 0.8, z]], 0.06);   // tail flame
    }
    B.sphere(gold, 0.26, x, y + h + 0.75, z);                               // the pearl / moon
    curl(B, gold, [[x - 0.3, y + h + 0.3, z], [x - 0.4, y + h + 0.8, z], [x, y + h + 1.2, z], [x + 0.4, y + h + 0.8, z], [x + 0.3, y + h + 0.3, z]], 0.05);
  }
}
