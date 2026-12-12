/* Real road surfaces laid over the terrain: asphalt with cracks, patches and a centre line, red-white kerbs,
   brick sidewalks along the village streets, a patterned plaza, and soft-edged dirt trails with wheel ruts. */
import { THREE, scene, canvasTex, LOW } from "./core.js";
import { H, ROADS, TRAILS, PLACES, polyDist, ROAD_HALF, SIDEWALK, MEDIAN, JUNCTIONS, DEAD_ENDS, pointAt, polyLen } from "./terrain.js";

const rnd = (() => { let a = 4242; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
const PLAZA_R = 9.2;

/* ---------- textures (one tile = width × width metres along the road) ---------- */
function speckle(g, w, h, n, lo, hi, a = 1) {
  for (let i = 0; i < n; i++) { const v = lo + rnd() * (hi - lo); g.fillStyle = `rgba(${v},${v},${v + 4},${a})`; const s = 1 + rnd() * 2; g.fillRect(rnd() * w, rnd() * h, s, s); }
}
function crack(g, x, y, len, w) {
  g.strokeStyle = "rgba(20,20,22,.55)"; g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
  let a = rnd() * 6.28; for (let k = 0; k < len; k++) { a += (rnd() - 0.5) * 1.4; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
  g.stroke();
}
function asphalt(centreLine) {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = "#5d5f63"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "40,40,44" : "120,118,112"},${0.06 + rnd() * 0.08})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 20 + rnd() * 60, 0, 7); g.fill(); }
    speckle(g, w, h, 9000, 40, 150, 0.7);
    // patches of newer, darker asphalt
    { g.fillStyle = "rgba(38,39,42,.28)"; const pw = 50 + rnd() * 50, ph = 60 + rnd() * 80, px = 30 + rnd() * (w - pw - 60), py = rnd() * (h - ph);
      g.fillRect(px, py, pw, ph); g.strokeStyle = "rgba(25,25,28,.35)"; g.lineWidth = 2; g.strokeRect(px, py, pw, ph); }
    for (let i = 0; i < 6; i++) crack(g, rnd() * w, rnd() * h, 5 + rnd() * 8, 1.5);
    // worn, dusty edges where sand blows in
    const eg = g.createLinearGradient(0, 0, w, 0);
    eg.addColorStop(0, "rgba(205,190,155,.55)"); eg.addColorStop(0.09, "rgba(205,190,155,0)"); eg.addColorStop(0.91, "rgba(205,190,155,0)"); eg.addColorStop(1, "rgba(205,190,155,.55)");
    g.fillStyle = eg; g.fillRect(0, 0, w, h);
    // white edge lines + dashed yellow-white centre line
    g.fillStyle = "rgba(235,235,225,.85)"; g.fillRect(w * 0.06, 0, 4, h); g.fillRect(w * 0.94 - 4, 0, 4, h);
    if (centreLine) { g.fillStyle = "rgba(240,240,230,.9)"; g.fillRect(w / 2 - 3, 0, 6, h * 0.45); }
  });
}
const concrete = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#b9b3a6"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 6000, 120, 210, 0.6);
  for (let i = 0; i < 25; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "90,85,75" : "230,225,215"},${0.05 + rnd() * 0.07})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 10 + rnd() * 40, 0, 7); g.fill(); }
  g.fillStyle = "rgba(70,65,58,.55)"; g.fillRect(0, h - 3, w, 3);   // expansion joint
  for (let i = 0; i < 3; i++) crack(g, rnd() * w, rnd() * h, 4 + rnd() * 5, 1.2);
});
const bricks = () => canvasTex(256, 256, (g, w, h) => {   // terracotta + grey sidewalk tiles (gạch con sâu look, simplified)
  g.fillStyle = "#6f5d52"; g.fillRect(0, 0, w, h);
  const n = 8, s = w / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const red = (i + j) % 3 !== 0, v = 0.85 + rnd() * 0.25;
    g.fillStyle = red ? `rgb(${178 * v | 0},${92 * v | 0},${70 * v | 0})` : `rgb(${170 * v | 0},${168 * v | 0},${160 * v | 0})`;
    g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
  }
  speckle(g, w, h, 2500, 60, 200, 0.25);
});
const kerbTex = () => canvasTex(128, 32, (g, w, h) => {
  g.fillStyle = "#d8342c"; g.fillRect(0, 0, w / 2, h); g.fillStyle = "#f2f0ea"; g.fillRect(w / 2, 0, w / 2, h);
  speckle(g, w, h, 500, 60, 200, 0.25); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, h - 4, w, 4);
});
const plazaTex = () => canvasTex(1024, 1024, (g, w, h) => {   // concentric rings of granite + terracotta, a lotus star in the middle
  const cx = w / 2, cy = h / 2, R = w / 2;
  g.fillStyle = "#cfc6b4"; g.fillRect(0, 0, w, h);
  const rings = 11;
  for (let r = 0; r < rings; r++) {
    const r0 = (r / rings) * R, r1 = ((r + 1) / rings) * R, n = Math.max(8, Math.round((r1 * 6.283) / 45));
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * 6.283 + r * 0.13, a1 = ((k + 1) / n) * 6.283 + r * 0.13, v = 0.9 + rnd() * 0.18;
      const col = r % 4 === 2 ? [176, 96, 74] : r % 4 === 0 ? [150, 146, 140] : [214, 206, 190];
      g.fillStyle = `rgb(${col[0] * v | 0},${col[1] * v | 0},${col[2] * v | 0})`;
      g.beginPath(); g.arc(cx, cy, r1 - 2, a0 + 0.004, a1 - 0.004); g.arc(cx, cy, r0 + 2, a1 - 0.004, a0 + 0.004, true); g.closePath(); g.fill();
    }
  }
  g.fillStyle = "#b0604a";   // 8-point star between fountain and paving
  g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, rr = i % 2 ? R * 0.52 : R * 0.66; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1;
  speckle(g, w, h, 30000, 90, 220, 0.25);
});
const trailTex = () => {
  const t = canvasTex(128, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, i = (y * w + x) * 4;
      const rut = Math.exp(-(((u - 0.3) / 0.07) ** 2)) + Math.exp(-(((u - 0.7) / 0.07) ** 2));   // two wheel ruts
      const n = rnd();
      const edge = Math.min(u, 1 - u) * 2;                                                     // 0 at sides → 1 centre
      const wob = 0.08 * Math.sin((y / h) * 6.283 * 3 + u * 4) + (n - 0.5) * 0.18;
      const a = Math.max(0, Math.min(1, (edge - 0.12 + wob) / 0.35));
      const v = 0.92 - rut * 0.16 + (n - 0.5) * 0.18;
      img.data[i] = 168 * v; img.data[i + 1] = 108 * v; img.data[i + 2] = 72 * v; img.data[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 70; i++) {   // pebbles, earthy
      const x = w * (0.22 + rnd() * 0.56), y = rnd() * h, r = 0.6 + rnd() * 1.4, v = 120 + rnd() * 60;
      g.fillStyle = `rgba(60,40,30,.45)`; g.beginPath(); g.arc(x + 0.6, y + 0.6, r, 0, 7); g.fill();
      g.fillStyle = `rgb(${v},${v * 0.82 | 0},${v * 0.66 | 0})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  });
  return t;
};

/* ---------- ribbon that hugs the terrain ---------- */
/** a strip from lateral offset o0 to o1 (metres, + = left of travel) along polyline pts; v runs along length / tile */
function ribbon(pts, o0, o1, lift, tile, { across = 4, skip = null, vy = 0 } = {}) {
  const pos = [], uv = [], idx = [];
  // resample to ~0.6 m steps so the strip follows small bumps
  const P = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.6));
    for (let k = 0; k < n; k++) P.push({ x: a.x + (b.x - a.x) * (k / n), z: a.z + (b.z - a.z) * (k / n) });
  }
  P.push(pts[pts.length - 1]);
  let len = 0, row = 0, open = false;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[Math.min(P.length - 1, i + 1)], r = P[Math.max(0, i - 1)];
    if (i > 0) len += Math.hypot(p.x - r.x, p.z - r.z);
    const dx = q.x - r.x, dz = q.z - r.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    if (skip && skip(p.x, p.z)) { open = false; continue; }
    for (let k = 0; k <= across; k++) {
      const o = o0 + (o1 - o0) * (k / across), x = p.x + nx * o, z = p.z + nz * o;
      pos.push(x, Math.max(H(x, z), terrainLerp(x, z)) + lift + vy * (k / across), z);
      uv.push(k / across, len / tile);
    }
    if (open) { const b = (row - 1) * (across + 1), c = row * (across + 1); for (let k = 0; k < across; k++) idx.push(b + k, b + k + 1, c + k, b + k + 1, c + k + 1, c + k); }
    row++; open = true;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// the terrain mesh is a grid; between its vertices it interpolates linearly, which can sit above H() on
// concave spots — sample the same grid so the strip never sinks under it
import { SIZE } from "./terrain.js";
const SEG = LOW ? 190 : 270, STEP = SIZE / SEG;
function terrainLerp(x, z) {
  const gx = (x + SIZE / 2) / STEP, gz = (z + SIZE / 2) / STEP, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
  const X = (ii) => -SIZE / 2 + ii * STEP, Z = (jj) => -SIZE / 2 + jj * STEP;
  const h00 = H(X(i), Z(j)), h10 = H(X(i + 1), Z(j)), h01 = H(X(i), Z(j + 1)), h11 = H(X(i + 1), Z(j + 1));
  // PlaneGeometry splits each cell along the same diagonal: (i,j+1)-(i+1,j)
  return fx + fz < 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}
function mesh(geo, m, order = 0) {
  const o = new THREE.Mesh(geo, m); o.receiveShadow = true; o.castShadow = false; o.renderOrder = order; scene.add(o); return o;
}
const surf = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra });

const hedgeTex = () => canvasTex(128, 128, (g, w, h) => {   // clipped grass and hedge on the median
  g.fillStyle = "#4f8a3a"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? "rgba(40,90,35,.5)" : "rgba(120,170,80,.45)"; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); }
});
/* ---------- build ---------- */
// where the beach road's median opens: the plaza junction, the two zebra crossings and the U-turn bays near both ends
const MEDIAN_GAP = (x) => Math.abs(x) < 5 || Math.abs(x + 12.5) < 2.4 || Math.abs(x - 13) < 2.4 || x < -33 || x > 40;
const ROADMATS = [];   // paved surfaces that darken and turn glossy in the rain
const inPlaza = (x, z) => Math.hypot(x - PLACES.plaza.x, z - PLACES.plaza.z) < PLAZA_R - 0.3;
const WIDTH = ROAD_HALF;
{
  const beachM = surf(asphalt(true)), streetM = surf(concrete()), walkM = surf(bricks()), streetLineM = surf(asphalt(true)), axisM = surf(concrete());
  ROADMATS.push(beachM, streetM, walkM, streetLineM, axisM);
  const kerbM = new THREE.MeshStandardMaterial({ map: kerbTex(), roughness: 0.7 });
  const medianGap = MEDIAN_GAP;
  const medM = new THREE.MeshStandardMaterial({ map: hedgeTex(), roughness: 0.95 });
  ROADS.forEach((road, ri) => {
    const hw = WIDTH[ri] ?? 1.8, isBeach = ri === 0, md = MEDIAN[ri] || 0, m = ri === 4 ? streetM : beachM;
    const skip = ri === 0 ? null : inPlaza;   // every street stops at the plaza paving (no double layer)
    // roads sit 1.2 cm apart so the one on top at a junction never flickers against the other.
    // Wide roads are laid as carriageways (one per direction, each with its edge lines and a dashed lane divider);
    // the beach road keeps a planted median between them, the village streets a dashed centre line.
    if (md) for (const sd of [-1, 1]) mesh(ribbon(road, sd < 0 ? -hw : md, sd < 0 ? -md : hw, 0.05 + ri * 0.012, (hw - md) * 4, { across: 6, skip }), m);
    else mesh(ribbon(road, -hw, hw, 0.05 + ri * 0.012, ri === 4 ? hw * 2 : hw * 4, { across: 6, skip }), ri === 4 ? streetM : (ri === 1 ? axisM : streetLineM));
    if (md) {   // raised median: concrete kerb both sides, a clipped hedge on top, open where people and U-turns cross
      const gap = (x) => medianGap(x);
      mesh(ribbon(road, -md, md, 0.24, 2, { across: 2, skip: gap }), medM);
      for (const sd of [-1, 1]) mesh(ribbon(road, sd * md - 0.09, sd * md + 0.09, 0.22, 1.2, { across: 1, skip: gap, vy: 0 }), kerbM);
    }
    // kerbs (beach road gets the red-white ones); skip where another road joins
    const nearOther = (x, z) => (skip && skip(x, z)) || ROADS.some((r, k) => k !== ri && polyDist(x, z, r, 8) < (WIDTH[k] ?? 1.8) + 0.6) || inPlaza(x, z);
    if (ri !== 4) for (const sd of [-1, 1]) {
      const o = sd * (hw + 0.09);
      mesh(ribbon(road, o - 0.09, o + 0.09, 0.16, 1.2, { across: 1, skip: nearOther }), isBeach ? kerbM : surf(concrete()));
    }
    // brick sidewalks along the beach road and the two village streets
    if (SIDEWALK[ri]) for (const sd of [-1, 1]) {
      const o0 = sd * (hw + 0.18), o1 = sd * (hw + SIDEWALK[ri]);
      mesh(ribbon(road, Math.min(o0, o1), Math.max(o0, o1), 0.13, 1.6, { across: 3, skip: nearOther }), walkM);
    }
  });
  /* ---------- junctions ----------
     where streets meet: a clean asphalt plate over the lane markings of every street that runs into it, the corners
     between the sidewalks paved in the same bricks, zebra crossings and stop lines on each arm of a signalled
     junction; a paved turning circle where a street ends at a landmark */
  const disc = (cx, cz, r0, r1, lift, mat, tile) => {
    const rs = Math.max(2, Math.ceil((r1 - r0) / 0.7)), as = 48, pos = [], uv = [], idx = [];
    for (let i = 0; i <= rs; i++) for (let k = 0; k <= as; k++) {
      const r = r0 + (r1 - r0) * (i / rs), a = (k / as) * Math.PI * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      pos.push(x, Math.max(H(x, z), terrainLerp(x, z)) + lift, z); uv.push(x / tile, z / tile);
      if (i < rs && k < as) { const p = i * (as + 1) + k; idx.push(p, p + 1, p + as + 1, p + 1, p + as + 2, p + as + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return mesh(g, mat);
  };
  const plainM = surf(asphalt(false)), cornerM = surf(bricks());
  for (const m of [plainM, cornerM]) { m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; ROADMATS.push(m); }
  for (const j of JUNCTIONS) {
    const sw = Math.max(...j.roads.map((k) => SIDEWALK[k] || 0));
    disc(j.x, j.z, 0, j.r + sw + 0.6, 0.035, cornerM, 3.2);   // under every road: shows only in the corners
    disc(j.x, j.z, 0, j.r + 0.35, 0.175, plainM, 8);            // over every road: no lane lines inside the box
  }
  for (const d of DEAD_ENDS) {   // a turning circle a little past the end, with a ring of brick round it
    const l = Math.hypot(d.tx, d.tz) || 1, cx = d.x + (d.tx / l) * 1.5, cz = d.z + (d.tz / l) * 1.5, hw = ROAD_HALF[d.ri];
    disc(cx, cz, 0, hw + 2.2 + SIDEWALK[d.ri], 0.035, cornerM, 3.2);
    disc(cx, cz, 0, hw + 2.2, 0.175, plainM, 8);
    disc(cx, cz, 0, 1.6, 0.19, new THREE.MeshStandardMaterial({ map: hedgeTex(), roughness: 0.95 }), 2);   // a planted island in the middle
  }
  // a stretch of road as a polyline, from arc length s0 to s1
  const span = (road, s0, s1) => { const a = Math.min(s0, s1), b = Math.max(s0, s1), n = Math.max(2, Math.ceil((b - a) / 0.5)), out = []; for (let i = 0; i <= n; i++) out.push(pointAt(road, a + ((b - a) * i) / n)); return out; };
  const zebraTex = canvasTex(256, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = "rgba(245,245,238,.95)"; for (let i = 0; i < 7; i++) g.fillRect((i + 0.25) * (w / 7), 0, (w / 7) * 0.5, h); });
  const zebraM = surf(zebraTex, { transparent: true, depthWrite: false, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const lineM = new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  for (const j of JUNCTIONS) for (const a of j.arms) {
    const road = ROADS[a.ri], hw = ROAD_HALF[a.ri];
    if (a.s < 1.5 || a.s > polyLen(road) - 1.5) continue;
    mesh(ribbon(span(road, a.s - 1.2, a.s + 1.2), -hw + 0.25, hw - 0.25, 0.19, 99, { across: 4 }), zebraM);
    // stop line across the lanes coming in, 0.4 m before the zebra
    const sl = a.s - a.dir * 1.6, o0 = a.dir > 0 ? -hw + 0.25 : 0.1, o1 = a.dir > 0 ? -0.1 : hw - 0.25;
    mesh(ribbon(span(road, sl - 0.2, sl + 0.2), o0, o1, 0.19, 99, { across: 2 }), lineM);
  }
  // plaza paving: a disc that follows the ground, polar UVs onto the ring texture
  {
    const { x: cx, z: cz } = PLACES.plaza, rs = 18, as = 72, pos = [], uv = [], idx = [];
    for (let i = 0; i <= rs; i++) for (let k = 0; k <= as; k++) {
      const r = 4.25 + (PLAZA_R - 4.25) * (i / rs), a = (k / as) * Math.PI * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      pos.push(x, Math.max(H(x, z), terrainLerp(x, z)) + 0.07, z);
      uv.push(0.5 + (Math.cos(a) * r) / (2 * PLAZA_R), 0.5 + (Math.sin(a) * r) / (2 * PLAZA_R));
      if (i < rs && k < as) { const p = i * (as + 1) + k; idx.push(p, p + 1, p + as + 1, p + 1, p + as + 2, p + as + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const pm = surf(plazaTex()); ROADMATS.push(pm); pm.map.wrapS = pm.map.wrapT = THREE.ClampToEdgeWrapping;
    mesh(g, pm);
  }
  // dirt trails: soft alpha edges, wheel ruts, pebbles
  const tm = surf(trailTex(), { transparent: true, depthWrite: false, alphaTest: 0.02 });
  // trails stop where they reach a paved road or the plaza instead of lying 1–2 cm under it
  const paved = (x, z) => inPlaza(x, z) || ROADS.some((r, k) => polyDist(x, z, r, 6) < (WIDTH[k] ?? 1.8) + 1.2);
  TRAILS.forEach((t) => mesh(ribbon(t, -1.5, 1.5, 0.04, 6, { across: 4, skip: paved }), tm, 1));
}

/* ============================================================
   small things on the ground (instanced; fewer on weak devices)
   ============================================================ */
import { trees } from "./world.js";
import { coastDist } from "./terrain.js";
const LOWQ = (() => { try { return LOW || JSON.parse(localStorage.getItem("nt-settings") || "{}").q === "low"; } catch (e) { return LOW; } })();
const K = LOWQ ? 0.45 : 1;
const gy = (x, z) => Math.max(H(x, z), terrainLerp(x, z));
const onRoad = (x, z) => ROADS.some((r, i) => polyDist(x, z, r, 5) < (WIDTH[i] ?? 1.8) + 0.3) || Math.hypot(x - PLACES.plaza.x, z - PLACES.plaza.z) < PLAZA_R;
const O = new THREE.Object3D(), C = new THREE.Color();
function scatter(geo, mat, items, { shadow = false } = {}) {
  if (!items.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => {
    O.position.set(it.x, it.y, it.z); O.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); O.scale.set(it.sx || 1, it.sy || 1, it.sz || 1); O.updateMatrix();
    im.setMatrixAt(i, O.matrix); if (it.c !== undefined) im.setColorAt(i, C.set(it.c));
  });
  im.castShadow = shadow; im.receiveShadow = true; scene.add(im); return im;
}

// shrubs and bougainvillea on the beach-road median
{
    const bush = [], road = ROADS[0];
    for (let i = 1; i < road.length - 1; i++) for (let k = 0; k < 3; k++) {
      const p = road[i], q = road[i + 1], f = k / 3, x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f;
      if (MEDIAN_GAP(x)) continue;
      bush.push({ x, y: gy(x, z) + 0.42, z, sx: 0.55, sy: 0.38, sz: 0.55, ry: i + k, c: (i + k) % 4 ? 0x3f7d36 : 0xc2409a });
    }
    scatter(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), bush, { shadow: true });
  }
// fallen leaves under the broadleaf / bàng trees (the bàng ones turn red and orange)
{
  const leaves = [], cols = [0xc0392b, 0xd35400, 0xe08a1e, 0xc9a227, 0x8a6d3b, 0x6f8f3a];
  for (const t of trees) {
    const n = Math.round((8 + Math.random() * 10) * K);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (t.r || 2.5) * 1.3, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r, y = gy(x, z);
      if (y < 0.1) continue;
      leaves.push({ x, y: y + (onRoad(x, z) ? 0.1 : 0.03), z, rx: -Math.PI / 2 + (Math.random() - 0.5) * 0.5, rz: Math.random() * 6.3, sx: 0.7 + Math.random() * 0.6, sy: 0.7 + Math.random() * 0.6, c: cols[Math.floor(Math.random() * cols.length)] });
    }
  }
  const lg = new THREE.CircleGeometry(0.13, 6); lg.scale(1, 1.6, 1);
  scatter(lg, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), leaves);
}

// pebbles and stones along trail edges and on rocky ground
{
  const stones = [];
  for (const t of TRAILS) for (let i = 0; i < t.length; i++) {
    if (Math.random() > 0.55 * K) continue;
    const p = t[i], q = t[Math.min(t.length - 1, i + 1)], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1;
    const sd = Math.random() < 0.5 ? -1 : 1, o = 1.3 + Math.random() * 0.9, x = p.x - (dz / l) * o * sd, z = p.z + (dx / l) * o * sd, s = 0.08 + Math.random() ** 2 * 0.35;
    stones.push({ x, y: gy(x, z) + s * 0.25, z, ry: Math.random() * 6, sx: s * (1 + Math.random() * 0.6), sy: s * 0.6, sz: s, c: [0x9a948a, 0x847e74, 0xb3ab9d][Math.floor(Math.random() * 3)] });
  }
  for (let i = 0; i < 900 * K; i++) {   // loose rocks on steep, rocky slopes
    const x = (Math.random() - 0.5) * 260, z = (Math.random() - 0.5) * 260, y = H(x, z);
    if (y < 0.3) continue;
    const sl = Math.hypot(H(x + 0.6, z) - H(x - 0.6, z), H(x, z + 0.6) - H(x, z - 0.6)) / 1.2;
    if (sl < 0.6 || onRoad(x, z)) continue;
    const s = 0.12 + Math.random() ** 2 * 0.5;
    stones.push({ x, y: gy(x, z) + s * 0.2, z, ry: Math.random() * 6, rx: Math.random() * 0.5, sx: s * 1.3, sy: s * 0.7, sz: s, c: [0x8d877c, 0x6f6a62, 0x9b927f][Math.floor(Math.random() * 3)] });
  }
  scatter(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), stones, { shadow: !LOWQ });
}

// beach: shells, seaweed along the wet line, footprints walking away from the pier
{
  const shells = [], weed = [], prints = [];
  for (let i = 0; i < 2600 * K; i++) {
    const a = Math.random() * 6.283, x = Math.cos(a) * 110, z = Math.sin(a) * 110;
    // walk inward from the sea until we hit the beach band
    // coastDist is linear in radius along a ray, so step straight to the wanted distance from the waterline
    const d0 = coastDist(x, z), want = -0.5 + Math.random() * 6.5, R2 = Math.hypot(x, z) + d0 - want;
    const px = Math.cos(a) * R2, pz = Math.sin(a) * R2, y = H(px, pz);
    if (y < 0.03 || y > 1.6 || onRoad(px, pz)) continue;
    if (want < 1.5 && Math.random() < 0.35) weed.push({ x: px, y: y + 0.02, z: pz, ry: Math.random() * 6, sx: 0.4 + Math.random() * 0.8, sz: 0.06 + Math.random() * 0.08, c: [0x3f5a2a, 0x5b4a2a, 0x2e4a32][Math.floor(Math.random() * 3)] });
    else if (Math.random() < 0.5) shells.push({ x: px, y: y + 0.025, z: pz, ry: Math.random() * 6, rx: -0.3, sx: 0.05 + Math.random() * 0.05, sy: 0.03, sz: 0.06 + Math.random() * 0.05, c: [0xf6efe4, 0xf4c7c0, 0xe9d5b0, 0xd9a88a][Math.floor(Math.random() * 4)] });
  }
  scatter(new THREE.SphereGeometry(1, 7, 4), new THREE.MeshStandardMaterial({ roughness: 0.5 }), shells);
  scatter(new THREE.BoxGeometry(1, 0.02, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), weed);
  // a line of footprints wandering along the beach east of the pier
  let x = 3, z = 0, a = 0.1; { const d = coastDist(3, 92); z = 92 + d - 2.5; }
  for (let i = 0; i < 70; i++) {
    a += (Math.random() - 0.5) * 0.15;
    const ang = Math.atan2(z, x) - Math.PI / 2 + a * 0.3, dx = Math.cos(ang), dz = Math.sin(ang);
    // keep ~2.5 m from the water
    const d = coastDist(x, z); x += dx * 0.7 + (Math.cos(Math.atan2(z, x)) * (d - 2.5)) * 0.15; z += dz * 0.7 + (Math.sin(Math.atan2(z, x)) * (d - 2.5)) * 0.15;
    const side = i % 2 ? 1 : -1, fx = x - dz * 0.12 * side, fz = z + dx * 0.12 * side, y = H(fx, fz);
    if (y > 0.05 && !onRoad(fx, fz)) prints.push({ x: fx, y: y + 0.02, z: fz, rx: -Math.PI / 2, rz: -ang + Math.PI / 2, sx: 0.07, sy: 0.13 });
  }
  scatter(new THREE.CircleGeometry(1, 10), new THREE.MeshStandardMaterial({ color: 0xb89c6c, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }), prints);
}

// manhole covers + kerb drains on the beach road
{
  const lid = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = "#3a3c40"; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill();
    g.strokeStyle = "#55585e"; g.lineWidth = 3; for (let i = 12; i < 64; i += 10) { g.beginPath(); g.arc(64, 64, i, 0, 7); g.stroke(); }
    for (let a = 0; a < 6.283; a += 0.5) { g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); g.stroke(); }
  });
  const lids = [], drains = [], road = ROADS[0];
  for (let i = 3; i < road.length - 1; i += 7) {
    const p = road[i], q = road[i + 1], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    if (inPlaza(p.x, p.z)) continue;
    const mx = p.x + nx * 2.6, mz = p.z + nz * 2.6; lids.push({ x: mx, y: gy(mx, mz) + 0.075, z: mz, ry: Math.random() * 6 });
    for (const sd of [-1, 1]) { const ex = p.x + nx * sd * (ROAD_HALF[0] - 0.25), ez = p.z + nz * sd * (ROAD_HALF[0] - 0.25); drains.push({ x: ex, y: gy(ex, ez) + 0.07, z: ez, ry: Math.atan2(dx, dz) }); }
  }
  scatter(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 18), new THREE.MeshStandardMaterial({ map: lid, metalness: 0.6, roughness: 0.5 }), lids);
  const grate = canvasTex(64, 32, (g, w, h) => { g.fillStyle = "#1c1d20"; g.fillRect(0, 0, w, h); g.fillStyle = "#5a5d62"; for (let x = 2; x < w; x += 6) g.fillRect(x, 2, 3, h - 4); });
  scatter(new THREE.BoxGeometry(0.28, 0.02, 0.6), new THREE.MeshStandardMaterial({ map: grate, metalness: 0.5, roughness: 0.6 }), drains);
}

// rain puddles in dips on paved ground and trails (they fill while it rains and dry slowly)
const puddleM = new THREE.MeshStandardMaterial({ color: 0x8c9aa6, roughness: 0.03, metalness: 0.95, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
{
  const ps = [];
  const add = (x, z, s) => ps.push({ x, y: gy(x, z) + 0.1, z, rx: -Math.PI / 2, rz: Math.random() * 6, sx: s * (1 + Math.random()), sy: s });
  ROADS.forEach((r, ri) => { for (let i = 2; i < r.length; i += 3) if (Math.random() < 0.5) { const p = r[i]; if (!inPlaza(p.x, p.z) || ri === 0) add(p.x + (Math.random() - 0.5) * ROAD_HALF[ri] * 1.3, p.z + (Math.random() - 0.5) * ROAD_HALF[ri] * 1.3, 0.35 + Math.random() * 0.6); } });
  TRAILS.slice(0, 3).forEach((t) => { for (let i = 3; i < t.length; i += 4) if (Math.random() < 0.5) { const p = t[i]; add(p.x + (Math.random() - 0.5), p.z + (Math.random() - 0.5), 0.3 + Math.random() * 0.5); } });
  for (let i = 0; i < 6; i++) { const a = Math.random() * 6.283, r = 5 + Math.random() * 3.5; add(PLACES.plaza.x + Math.cos(a) * r, PLACES.plaza.z + Math.sin(a) * r, 0.4 + Math.random() * 0.4); }
  const pg = new THREE.CircleGeometry(1, 24), ph = Math.random() * 6;
  const pp = pg.attributes.position;
  for (let i = 1; i < pp.count; i++) { const a = Math.atan2(pp.getY(i), pp.getX(i)), k = 0.8 + 0.16 * Math.sin(a * 3 + ph) + 0.08 * Math.sin(a * 7 + ph * 2); pp.setX(i, pp.getX(i) * k); pp.setY(i, pp.getY(i) * k); }
  pp.setX(pp.count - 1, pp.getX(1)); pp.setY(pp.count - 1, pp.getY(1));
  const im = scatter(pg, puddleM, ps); if (im) im.renderOrder = 2;
}

/* ---------- per frame: wet roads + puddles ---------- */
let WET = 0;
const DRY = ROADMATS.map((m) => ({ c: m.color.clone(), r: m.roughness }));
export function updateGround(dt, rain) {
  WET = Math.max(0, Math.min(1, WET + (rain > 0.25 ? dt * 0.06 * rain : -dt * 0.008)));
  puddleM.opacity = Math.min(0.85, WET * 1.2);
  ROADMATS.forEach((m, i) => { m.color.copy(DRY[i].c).multiplyScalar(1 - WET * 0.35); m.roughness = DRY[i].r - WET * 0.55; });
}
