/* Island terrain: coast, hills, stream gorge, terraces, headland + sea stack.
   Axes: +z = south (village & pier), -z = north (forest), +x = east, -x = west. Sea level y = 0. */
import { THREE, scene, smooth, lerp, fbm, vnoise, segDist, LOW } from "./core.js";

export const PLACES = {
  spawn: { x: 0, z: 84.6 }, pier: { x: 0, z: 86 },
  plaza: { x: 0, z: 57 }, taphoa: { x: -17, z: 62 }, quan: { x: 19, z: 63 }, tro: { x: 38, z: 55 },
  yte: { x: -3, z: 43 }, vua: { x: -37, z: 57.5 }, fishing: { x: -50, z: 76 },
  hill: { x: -30, z: -15 }, hall: { x: -23, z: -21 }, burner: { x: -23, z: -13.5 }, buddha: { x: -37, z: -20 }, prayMat: { x: -37, z: -13.2 },
  ponagar: { x: 55, z: 2 }, altar: { x: 55, z: 9.6 },
  bridgeA: { x: 18, z: -47.5 }, bridgeB: { x: 18, z: -62.5 },
  paddy: { x: -60, z: -40 }, headland: { x: -80, z: 12 }, stack: { x: -100, z: 8 }, cave: { x: -100.5, z: 8 },
  clearing: { x: -8, z: -84 },
  islet: { x: 88, z: 98 },   // Hòn Mực — small offshore islet (swim there)
  honTre: { x: -100, z: 104 }, // Hòn Tre — reached by the cable car; dive boat to Hòn Mun
};
const V = (x, z) => ({ x, z });
const curve = (pts, n) => {
  const out = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal").getSpacedPoints(n).map((p) => V(p.x, p.z));
  out.bb = [Math.min(...out.map((p) => p.x)), Math.max(...out.map((p) => p.x)), Math.min(...out.map((p) => p.z)), Math.max(...out.map((p) => p.z))];
  return out;
};
/** distance to polyline with a cheap bounding-box reject (returns `far` when clearly outside) */
export function polyDist(x, z, poly, far = 12) {
  const b = poly.bb;
  if (x < b[0] - far || x > b[1] + far || z < b[2] - far || z > b[3] + far) return far;
  return segDist(x, z, poly)[0];
}

export const STREAM = curve([[-14, -43], [0, -50], [18, -55], [36, -57], [55, -52], [74, -47], [100, -48]], 70);
export const TRAILS = [
  curve([[2, 48], [-10, 38], [-24, 28], [-30, 24]], 30),                    // village → Long Sơn stairs
  curve([[27, 48], [31, 36], [46, 20], [53, 12]], 30),                      // village → Po Nagar (leaves the east street past the ward office)
  curve([[52, -6], [40, -22], [24, -36], [18, -46]], 30),                   // Po Nagar → bridge
  curve([[18, -64], [12, -74], [-2, -82], [-8, -84]], 24),                  // bridge → forest clearing
  curve([[-31, 24], [-46, 16], [-58, 6], [-70, 10]], 26),                   // stairs foot → headland
  curve([[-58, 6], [-66, -8], [-62, -24], [-58, -32]], 24),                 // → rice terraces
  curve([[-8, -84], [-30, -72], [-46, -54], [-56, -44]], 30),               // forest loop → terraces
  curve([[-36, 57], [-44, 66], [-50, 74]], 14),                              // vựa → fishing huts
];
export const ROADS = [
  // beach road (Trần Phú style): 9 m of asphalt in two carriageways split by a planted median, 4 m sidewalks.
  // Its centre moved 4.5 m seaward when it was widened, so the land-side sidewalk still ends where the shop fronts begin (z ≈ 66).
  curve([[-39.5, 73.8], [-20, 74.5], [0, 74.5], [24, 74.5], [46, 72.5]], 40),
  curve([[0, 66], [0, 62], [0, 48]], 12),                                    // plaza axis (from the beach-road sidewalk through the plaza)
  // the two village streets: 7 m with 2.5 m sidewalks; moved 2.6 m north so their south sidewalk still ends at the same line
  curve([[-26.5, 54.6], [-22, 55], [-8, 53.4]], 14),                        // west street — runs behind Tạp hóa Cô Lan; turns into 23/10 east of the scrap yard
  curve([[8, 53.6], [20, 54], [28, 53.3]], 14),                             // east street — passes behind the noodle stall and turns into 2/4 short of the guesthouse
  curve([[0, 83], [0, 86]], 4),                                             // pier walk: from the promenade onto the pier
  // the town grid beyond the village, laid out like Nha Trang's own: a street west to Long Sơn pagoda (đường 23/10),
  // a street north to the Po Nagar towers (đường 2/4), a cross street joining the two behind the village (Yersin),
  // and the beach boulevard carried on west past the fishing huts to the cable-car station (as Trần Phú runs south to it)
  curve([[-26.5, 54.6], [-29.5, 49], [-32.5, 43], [-33.3, 40], [-31.8, 32], [-30, 29]], 16),           // 5: đường 23/10 → Long Sơn gate
  curve([[28, 53.3], [31, 46], [36, 38], [41, 31], [45.5, 25]], 18),                    // 6: đường 2/4 → Po Nagar
  curve([[-30, 29], [-24, 30], [-5, 29.5], [10, 29.5], [25, 30], [41.7, 30]], 38),       // 7: Yersin, the cross street (far enough north to leave the street blocks their full depth)
  curve([[-39.5, 73.8], [-41.5, 67], [-46, 63], [-56, 58], [-66, 60], [-71, 68.5]], 28), // 8: Trần Phú west → cable car
  // 9: Phạm Văn Đồng, the coast road: from the east end of the beach road north along the shore to the 2/4 – Yersin crossroads
  curve([[46, 72.5], [55.5, 65], [58, 54], [55, 43], [47.5, 34], [41.7, 30]], 32),   // 8: Trần Phú west → cable car
];
export const ROAD_NAMES = ["Trần Phú", "", "Phố Tây", "Phố Đông", "", "23 Tháng 10", "2 Tháng 4", "Yersin", "Trần Phú", "Phạm Văn Đồng"];
/* Street layout rules shared by every module that places buildings or street furniture:
   road half widths, sidewalk widths on each side, the planted median of the beach road (half width) and the distance
   from a point to the nearest road edge. */
export const ROAD_HALF = [4.5, 1.8, 3.5, 3.5, 1.4, 3.5, 3.5, 3.5, 3.5, 3.5];   // beach road, plaza axis, two village streets, pier walk, town streets
export const SIDEWALK = [4.0, 0, 2.5, 2.5, 0, 2, 2, 2, 2, 2];
/** depth of the building lots on each side of a town street, kept free of forest so the street can be built up */
export const LOT_DEPTH = 11;
export const MEDIAN = [0.7, 0, 0, 0, 0, 0, 0, 0, 0, 0];
/* ---------- the street network: where streets meet ----------
   A street that ends on another street makes a junction: end-to-end (a bend, like phố Tây turning into 23/10) or on the
   other street's side (a T, or a crossroads when two streets end at the same spot). Vehicles turn there (traffic.js),
   T-junctions get traffic lights and zebra crossings on every arm, and the ground gets a paved junction plate. */
export const NET_ROADS = [0, 2, 3, 5, 6, 7, 8, 9];   // streets vehicles drive (not the plaza axis or the pier walk)
export function polyLen(poly) { if (poly.len == null) { let L = 0; for (let i = 1; i < poly.length; i++) L += Math.hypot(poly[i].x - poly[i - 1].x, poly[i].z - poly[i - 1].z); poly.len = L; } return poly.len; }
/** nearest point of a polyline: distance and arc length */
export function nearOn(poly, x, z) {
  let best = { d: 1e9, s: 0 }, acc = 0;
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1e-9;
    const k = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (l * l))), d = Math.hypot(x - a.x - dx * k, z - a.z - dz * k);
    if (d < best.d) best = { d, s: acc + k * l };
    acc += l;
  }
  return best;
}
/** point and unit tangent at arc length s */
export function pointAt(poly, s) {
  let acc = 0;
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9;
    if (acc + l >= s || i === poly.length - 1) { const k = Math.max(0, Math.min(1, (s - acc) / l)); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l }; }
    acc += l;
  }
}
export const JUNCTIONS = [], DEAD_ENDS = [];
{
  for (const ri of NET_ROADS) for (const e of [0, 1]) {
    const pts = ROADS[ri], p = pts[e ? pts.length - 1 : 0];
    let found = false;
    for (const rk of NET_ROADS) {
      if (rk === ri) continue;
      const q = nearOn(ROADS[rk], p.x, p.z); if (q.d > 1.4) continue;
      found = true;
      const mid = q.s > 1.5 && q.s < polyLen(ROADS[rk]) - 1.5;
      let j = JUNCTIONS.find((j) => Math.hypot(j.x - p.x, j.z - p.z) < 3);
      if (!j) JUNCTIONS.push((j = { x: p.x, z: p.z, links: [], through: [], stems: [] }));
      j.links.push({ ri, e, rk, s: q.s, mid });
      if (mid) { if (!j.through.some((t) => t.ri === rk)) j.through.push({ ri: rk, s: q.s }); if (!j.stems.some((t) => t.ri === ri)) j.stems.push({ ri, e }); }
    }
    if (!found && ri >= 5) { const q = pts[e ? pts.length - 2 : 1]; DEAD_ENDS.push({ ri, e, x: p.x, z: p.z, tx: p.x - q.x, tz: p.z - q.z }); }
  }
  for (const j of JUNCTIONS) {
    const rs = [...new Set(j.links.flatMap((l) => [l.ri, l.rk]))];
    j.roads = rs; j.r = Math.max(...rs.map((k) => ROAD_HALF[k]));
    j.arms = [];
    if (!j.through.length) continue;
    // zebra crossings (and the stop lines behind them) on every arm, just outside the junction box
    const sh = Math.max(...j.stems.map((t) => ROAD_HALF[t.ri])), th = Math.max(...j.through.map((t) => ROAD_HALF[t.ri]));
    for (const t of j.through) for (const dir of [1, -1]) j.arms.push({ ri: t.ri, s: t.s - dir * (sh + 2.2), dir, through: true });
    for (const t of j.stems) { const L = polyLen(ROADS[t.ri]), dir = t.e ? 1 : -1; j.arms.push({ ri: t.ri, s: (t.e ? L : 0) - dir * (th + 2.2), dir, through: false }); }
  }
}
/** signed distance to the nearest road edge (negative = on the asphalt) and that road's index */
export function roadEdge(x, z) {
  let best = 99, k = -1;
  ROADS.forEach((r, i) => { const d = polyDist(x, z, r, 8) - ROAD_HALF[i]; if (d < best) { best = d; k = i; } });
  return [best, k];
}

/* ---------- height field ---------- */
export function coastR(t) { return 100 + 7 * Math.sin(3 * t + 0.5) + 4 * Math.sin(5 * t + 2.1) + 2 * Math.sin(11 * t + 0.7); }
export function coastDist(x, z) { return coastR(Math.atan2(z, x)) - Math.hypot(x, z); }

let stairBottom = null;
function rawH(x, z, stairs) {
  const dd = coastDist(x, z);
  let h;
  if (dd < 0) h = dd > -11 ? dd * 0.11 : Math.max(-8, -1.21 + (dd + 11) * 0.4);
  else h = Math.min(dd * 0.14, 1.3) + smooth(9, 30, dd) * (2.2 * fbm(x * 0.03, z * 0.03) + 3.6 * smooth(-25, -70, z));

  if (dd >= -1) {
    const land = smooth(-1, 2, dd);
    // Trại Thủy hill (Long Sơn) — level plateau on top
    {
      const dx = x - PLACES.hill.x, dz = z - PLACES.hill.z, d = Math.hypot(dx, dz);
      const rr = d * (1 + (vnoise(Math.atan2(dz, dx) * 2 + 9, 3) - 0.5) * 0.3);
      const p = smooth(32, 11.5, rr);
      h = lerp(h, 14 + (fbm(x * 0.1, z * 0.1) - 0.5) * 3 * p * (1 - p) * 4 * (d > 11.5 ? 1 : 0), p * land);
    }
    // Po Nagar mound
    { const d = Math.hypot(x - PLACES.ponagar.x, z - PLACES.ponagar.z); h = lerp(h, 4.5, smooth(17, 8.5, d) * land); }
    // rice-terrace slope (rises westward, terraced)
    {
      const dp = Math.hypot(x - PLACES.paddy.x, z - PLACES.paddy.z);
      const k = smooth(24, 14, dp) * smooth(3, 14, dd);
      if (k > 0) {
        const slope = 2.4 + 6.5 * smooth(-44, -76, x) + (fbm(x * 0.05, z * 0.05) - 0.5);
        const sq = slope / 1.05, fl = Math.floor(sq), terr = (fl + smooth(0.78, 1, sq - fl)) * 1.05 + 0.2;
        h = lerp(h, terr, k);
      }
    }
    // Hòn Chồng headland — cliff straight into the sea
    {
      const d = Math.hypot(x - PLACES.headland.x, z - PLACES.headland.z);
      if (dd >= 0) h = lerp(h, 8.6 + (fbm(x * 0.15, z * 0.15) - 0.5) * 1.4, smooth(21, 9, d));
    }
    // stream gorge
    {
      const ds = polyDist(x, z, STREAM);
      if (ds < 7) {
        const depth = lerp(-2.4, -0.85, smooth(18, 6, dd));
        h = lerp(h, depth, smooth(6.5, 3.0, ds));
      }
    }
  }
  // sea stack (yến cave)
  { const d = Math.hypot(x - PLACES.stack.x, z - PLACES.stack.z); if (d < 7) h = Math.max(h, lerp(h, 8.4 + (fbm(x * 0.3, z * 0.3) - 0.5) * 0.6, smooth(6.2, 4.2, d))); }

  // offshore islet: sandy rim, small grassy hump
  {
    const d = Math.hypot(x - PLACES.islet.x, z - PLACES.islet.z);
    if (d < 24) h = Math.max(h, (10 - d) * 0.25 + 1.6 * smooth(8, 2, d) + (fbm(x * 0.2, z * 0.2) - 0.5) * 0.8 * smooth(9, 4, d));
  }
  // Hòn Tre: larger island with a beach rim and a wooded hump
  {
    const d = Math.hypot(x - PLACES.honTre.x, z - PLACES.honTre.z);
    if (d < 32) h = Math.max(h, (15 - d) * 0.22 + 0.4 * smooth(15, 6, d) + 3.2 * smooth(10, 1, d) * (0.7 + fbm(x * 0.12, z * 0.12) * 0.6));
  }
  // stone stairway down the south face of Trại Thủy hill
  if (stairs && Math.abs(x - PLACES.hill.x) < 3.4 && z > -6 && z < 27) {
    if (stairBottom === null) stairBottom = rawH(PLACES.hill.x, 25, false);
    const t = Math.min(1, Math.max(0, (z + 4) / 28));
    const target = lerp(14, stairBottom, t);
    const w = smooth(3.4, 2.2, Math.abs(x - PLACES.hill.x)) * smooth(-6, -4, z) * smooth(27, 24.5, z);
    h = lerp(h, target, w);
  }
  return h;
}
export const H = (x, z) => rawH(x, z, true);

/* ---------- monkey bridge (cầu khỉ) ---------- */
export const BRIDGE = (() => {
  const a = PLACES.bridgeA, b = PLACES.bridgeB;
  const yA = H(a.x, a.z) + 0.15, yB = H(b.x, b.z) + 0.15;
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  return { a, b, yA, yB, len, deckY: (t) => lerp(yA, yB, t) - Math.sin(t * Math.PI) * 0.6, half: 0.62 };
})();
/** walkable decks (pier, platforms): {cx, cz, hw, hd, y} axis-aligned */
export const PLATFORMS = [];
/** ground height under (x,z) for an actor currently at height y */
export function ground(x, z, y = 99) {
  let h = H(x, z);
  for (const p of PLATFORMS) if (Math.abs(x - p.cx) < p.hw && Math.abs(z - p.cz) < p.hd && y > p.y - 0.7 && p.y > h) h = p.y;
  const B = BRIDGE, abx = B.b.x - B.a.x, abz = B.b.z - B.a.z;
  const t = ((x - B.a.x) * abx + (z - B.a.z) * abz) / (B.len * B.len);
  if (t > -0.02 && t < 1.02) {
    const px = B.a.x + abx * t, pz = B.a.z + abz * t;
    if (Math.hypot(x - px, z - pz) < B.half) {
      const dy = B.deckY(Math.min(1, Math.max(0, t)));
      if (y > dy - 0.7 && dy > h) return dy;
    }
  }
  return h;
}
export const isDeep = (x, z) => H(x, z) < -1.3;

/* ---------- colours ---------- */
const C = (h) => new THREE.Color(h);
const COL = {
  seabed: C(0x6aa7a0), wetSand: C(0xc2a878), sand: C(0xe6d09f), grassA: C(0x7cb257), grassB: C(0x9cc76a), grassC: C(0x5f9a48),
  forest: C(0x4d7a36), forestB: C(0x6b6a35), rock: C(0x8d877c), rockB: C(0x6f6a62), dirt: C(0xb0603c), road: C(0xcac3b5),
  stone: C(0xd8cfbe), laterite: C(0xa0704f), riceA: C(0x8cc24a), riceB: C(0x6aa58a), mud: C(0x7a6a4a),
};
const tmp = new THREE.Color();
export const isletDist = (x, z) => Math.hypot(x - PLACES.islet.x, z - PLACES.islet.z);
export const treDist = (x, z) => Math.hypot(x - PLACES.honTre.x, z - PLACES.honTre.z);
export function colorAt(x, z, h, slope, out = tmp) {
  const dd = Math.max(coastDist(x, z), 10 - isletDist(x, z), 15 - treDist(x, z));
  if (h < -0.05) return out.copy(COL.wetSand).lerp(COL.seabed, smooth(-0.05, -1.4, h));
  const n = fbm(x * 0.08, z * 0.08), n2 = vnoise(x * 0.3 + 5, z * 0.3);
  out.copy(COL.grassA).lerp(COL.grassB, n).lerp(COL.grassC, smooth(0.55, 0.9, n2) * 0.6);
  out.lerp(COL.forest, smooth(-30, -52, z) * 0.85).lerp(COL.forestB, smooth(-30, -52, z) * smooth(0.5, 0.8, n2) * 0.4);
  const dp = Math.hypot(x - PLACES.paddy.x, z - PLACES.paddy.z);
  const pk = smooth(22, 16, dp) * smooth(4, 14, dd);
  if (pk > 0.4) { const lvl = Math.floor((h - 0.2) / 1.05 + 0.02); out.lerp(lvl % 2 ? COL.riceA : COL.riceB, pk * (slope < 0.6 ? 1 : 0.3)); }
  const ds = polyDist(x, z, STREAM);
  if (ds < 6.5) out.lerp(COL.mud, smooth(6.5, 3.5, ds) * 0.8);
  out.lerp(COL.rock, smooth(0.7, 1.2, slope));
  const dh = Math.hypot(x - PLACES.headland.x, z - PLACES.headland.z);
  out.lerp(COL.rockB, smooth(16, 11, dh) * smooth(0.45, 0.8, vnoise(x * 0.4, z * 0.4)) * 0.8);
  if (Math.hypot(x - PLACES.stack.x, z - PLACES.stack.z) < 6.5) out.copy(COL.rockB).lerp(COL.rock, n);
  const sb = smooth(9, 3, dd); out.lerp(COL.sand, sb); out.lerp(COL.wetSand, smooth(1.2, 0, dd));
  if (Math.hypot(x - PLACES.hill.x, z - PLACES.hill.z) < 11.4) out.copy(COL.stone).lerp(COL.rock, n * 0.25);
  if (Math.abs(x - PLACES.hill.x) < 2.3 && z > -5 && z < 25) out.copy(COL.stone);
  if (Math.hypot(x - PLACES.ponagar.x, z - PLACES.ponagar.z) < 8.6) out.copy(COL.laterite).lerp(COL.rock, n * 0.3);
  let tr = Infinity; for (const t of TRAILS) tr = Math.min(tr, polyDist(x, z, t, 3));
  out.lerp(COL.dirt, smooth(1.4, 0.4, tr) * 0.6);   // the trail ribbon (ground.js) draws the real path
  let rd = Infinity; ROADS.forEach((r, i) => { rd = Math.min(rd, polyDist(x, z, r, 12) - ROAD_HALF[i] - SIDEWALK[i]); });
  out.lerp(COL.road, smooth(0.1, -0.6, rd));         // under the road and sidewalk ribbons
  if (Math.hypot(x - PLACES.plaza.x, z - PLACES.plaza.z) < 9) out.copy(COL.road).lerp(COL.stone, 0.4);
  return out;
}

/* ---------- mesh ---------- */
export const SIZE = 290;
export function buildTerrain() {
  const seg = LOW ? 190 : 270;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, n = seg + 1, hs = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) { hs[i] = H(pos.getX(i), pos.getZ(i)); pos.setY(i, hs[i]); }
  const cols = new Float32Array(pos.count * 3), step = SIZE / seg, c = new THREE.Color();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    const hx = (hs[j * n + Math.min(n - 1, i + 1)] - hs[j * n + Math.max(0, i - 1)]) / (2 * step);
    const hz = (hs[Math.min(n - 1, j + 1) * n + i] - hs[Math.max(0, j - 1) * n + i]) / (2 * step);
    colorAt(pos.getX(k), pos.getZ(k), hs[k], Math.hypot(hx, hz), c);
    cols[k * 3] = c.r; cols[k * 3 + 1] = c.g; cols[k * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  // surface class per vertex (grass, dirt, sand, rock) from the nearest palette colours → drives the detail textures
  const spl = new Float32Array(pos.count * 4);
  for (let k = 0; k < pos.count; k++) splatOf(cols[k * 3], cols[k * 3 + 1], cols[k * 3 + 2], spl, k * 4);
  geo.setAttribute("splat", new THREE.BufferAttribute(spl, 4));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  groundDetail(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

/* ---------- ground detail: tiled grass / dirt / sand / rock patterns blended per vertex ---------- */
const CLASSES = [
  [COL.grassA, COL.grassB, COL.grassC, COL.forest, COL.forestB, COL.riceA, COL.riceB],
  [COL.dirt, COL.laterite, COL.mud],
  [COL.sand, COL.wetSand, COL.seabed],
  [COL.rock, COL.rockB, COL.stone, COL.road],
];
function splatOf(r, g, b, out, o) {
  let sum = 0;
  for (let c = 0; c < 4; c++) {
    let best = 9;
    for (const q of CLASSES[c]) best = Math.min(best, (q.r - r) ** 2 + (q.g - g) ** 2 + (q.b - b) ** 2);
    const w = 1 / (best + 0.0015) ** 2; out[o + c] = w; sum += w;
  }
  for (let c = 0; c < 4; c++) out[o + c] /= sum;
}
function tileCanvas(N, draw) {   // draw() may paint past the edges: we wrap by painting 9 times
  const cv = document.createElement("canvas"); cv.width = cv.height = N;
  const g = cv.getContext("2d");
  const offs = draw.seamless ? [0] : [-N, 0, N];
  for (const dx of offs) for (const dy of offs) { g.save(); g.translate(dx, dy); draw(g, N, mkR(77)); g.restore(); }
  return cv;
}
function mkR(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function grey(v) { const c = Math.round(v * 255); return `rgb(${c},${c},${c})`; }
function channelTex(N, layers) {
  // pack up to 3 grey patterns into R, G, B of one texture (linear data, not colour)
  const out = document.createElement("canvas"); out.width = out.height = N;
  const og = out.getContext("2d"), img = og.createImageData(N, N);
  layers.forEach((draw, ch) => {
    const d = tileCanvas(N, draw).getContext("2d").getImageData(0, 0, N, N).data;
    for (let i = 0; i < N * N; i++) img.data[i * 4 + ch] = d[i * 4];
  });
  for (let i = 0; i < N * N; i++) img.data[i * 4 + 3] = 255;
  og.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}
const blotches = (g, N, R, n, r0, r1, lo, hi) => { for (let i = 0; i < n; i++) { g.fillStyle = grey(lo + R() * (hi - lo)); g.globalAlpha = 0.35; g.beginPath(); g.arc(R() * N, R() * N, r0 + R() * (r1 - r0), 0, 7); g.fill(); } g.globalAlpha = 1; };
let DET = null;
function makeDetail() {
  const N = LOW ? 256 : 512;
  const grass = (g, N, R) => {
    g.fillStyle = grey(0.5); g.fillRect(0, 0, N, N); blotches(g, N, R, 60, N * 0.03, N * 0.09, 0.35, 0.65);
    g.lineCap = "round";
    for (let i = 0; i < N * 2.2; i++) {   // short blades seen from above: strokes in random directions
      const x = R() * N, y = R() * N, a = R() * 6.28, l = N * (0.02 + R() * 0.04);
      g.strokeStyle = grey(0.1 + R() * 0.9); g.lineWidth = N * (0.005 + R() * 0.008);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  };
  const dirt = (g, N, R) => {
    g.fillStyle = grey(0.55); g.fillRect(0, 0, N, N); blotches(g, N, R, 80, N * 0.02, N * 0.08, 0.35, 0.7);
    for (let i = 0; i < N * 0.45; i++) {   // pebbles with a dark rim
      const x = R() * N, y = R() * N, r = N * (0.006 + R() * R() * 0.028);
      g.fillStyle = grey(0.2); g.beginPath(); g.ellipse(x + r * 0.25, y + r * 0.3, r * 1.15, r, R() * 3, 0, 7); g.fill();
      g.fillStyle = grey(0.6 + R() * 0.4); g.beginPath(); g.ellipse(x, y, r, r * 0.8, R() * 3, 0, 7); g.fill();
    }
  };
  const sand = (g, N, R) => {   // wind ripples + grains, written straight into pixels (already seamless)
    const img = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = 0.5 + 0.2 * Math.sin(((y + Math.sin((x / N) * 6.283 * 2) * N * 0.03) / N) * 6.283 * 12) + (R() - 0.5) * 0.3;
      const i = (y * N + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v * 255)); img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  };
  sand.seamless = true;
  const rock = (g, N, R) => {
    g.fillStyle = grey(0.55); g.fillRect(0, 0, N, N); blotches(g, N, R, 120, N * 0.01, N * 0.06, 0.3, 0.8);
    g.strokeStyle = grey(0.1); g.lineWidth = N * 0.007;
    for (let i = 0; i < 22; i++) {   // cracks: random walks
      let x = R() * N, y = R() * N, a = R() * 6.28; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { a += (R() - 0.5) * 1.2; x += Math.cos(a) * N * 0.035; y += Math.sin(a) * N * 0.035; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < N * 20; i++) { g.fillStyle = grey(R() * 0.5 + 0.3); g.fillRect(R() * N, R() * N, 1, 1); }
  };
  const macro = (g, N, R) => { g.fillStyle = grey(0.5); g.fillRect(0, 0, N, N); g.filter = `blur(${N * 0.02}px)`; blotches(g, N, R, 90, N * 0.04, N * 0.16, 0, 1); g.filter = "none"; };
  return { a: channelTex(N, [grass, dirt, sand]), b: channelTex(N, [rock, macro]) };
}
function groundDetail(mat) {
  DET = DET || makeDetail();
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tDetA = { value: DET.a }; sh.uniforms.tDetB = { value: DET.b };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 splat;\nvarying vec4 vSplat;\nvarying vec3 vGW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSplat = splat;\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D tDetA;\nuniform sampler2D tDetB;\nvarying vec4 vSplat;\nvarying vec3 vGW;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        {
          vec2 p = vGW.xz;
          vec3 a1 = texture2D(tDetA, p * 0.3).rgb, a2 = texture2D(tDetA, p * 0.071 + 0.37).rgb;
          float r1 = texture2D(tDetB, p * 0.2).r, r2 = texture2D(tDetB, p * 0.05 + 0.61).r;
          float macro = texture2D(tDetB, p * 0.011).g;
          float near = dot(vSplat, vec4(a1, r1)), far = dot(vSplat, vec4(a2, r2));
          float dist = length(vGW - cameraPosition);
          float k = mix(mix(near, far, 0.35), far, smoothstep(25.0, 70.0, dist));
          diffuseColor.rgb *= 0.5 + 1.0 * k;
          diffuseColor.rgb *= 0.86 + 0.28 * macro;
          // dry, yellowish patches in the grass
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.14, 1.04, 0.72), vSplat.x * smoothstep(0.55, 0.8, macro) * 0.55);
        }`);
  };
  mat.customProgramCacheKey = () => "ground-detail-1";
}

/* ---------- minimap base ---------- */
export const MAP_R = 128;
export function makeMinimapBase(N) {
  const cv = document.createElement("canvas"); cv.width = cv.height = N;
  const g = cv.getContext("2d"), img = g.createImageData(N, N), c = new THREE.Color();
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const x = (px / N - 0.5) * 2 * MAP_R, z = (py / N - 0.5) * 2 * MAP_R;
    const h = H(x, z), i = (py * N + px) * 4;
    if (h < 0) { const k = smooth(0, -3, h); img.data[i] = 60 - 34 * k; img.data[i + 1] = 170 - 40 * k; img.data[i + 2] = 185 - 20 * k; }
    else {
      const hx = H(x + 1, z) - h, hz = H(x, z + 1) - h;
      colorAt(x, z, h, Math.hypot(hx, hz), c);
      const shade = 1 - Math.max(-0.25, Math.min(0.35, (hx + hz) * 0.5));
      img.data[i] = Math.min(255, c.r * 255 * shade * 1.1); img.data[i + 1] = Math.min(255, c.g * 255 * shade * 1.1); img.data[i + 2] = Math.min(255, c.b * 255 * shade * 1.1);
    }
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
}
