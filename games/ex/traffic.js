/* Street traffic: motorbikes, a taxi and a cyclo (xích lô) going up and down the beach road and the two village streets.
   They keep to the right, slow down for the ends and U-turn, follow the one in front, brake and honk for the player,
   squeeze past what stands in the lane (and shove it if they cannot), light up at night.
   Weight matters: a motorbike that clips you knocks you aside, a car shoves you hard; loose things on the road get
   flung (physics.js ram). Riders are ordinary people rigs, posed on the saddle, pedalling on the cyclo. */
import { THREE, scene, LOW, clamp, angleLerp, lerp, colliders } from "./core.js";
import { ROADS, ROAD_HALF, MEDIAN, ground, JUNCTIONS, NET_ROADS, nearOn, pointAt } from "./terrain.js";
import { person, applyPose, pose } from "./actors.js";
import { ram, blocking } from "./physics.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const SFX = window.SFX || {};
const V3 = THREE.Vector3;
const _a = new V3(), _b = new V3(), _f = new V3(), _r = new V3();

/* ---------------- shapes (vertex coloured; local forward = +z) ---------------- */
function tint(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv");
  return g;
}
const bx = (w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0) => tint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), c);
const cy = (rt, rb, h, x, y, z, c, rx = 0, rz = 0, seg = 10) => tint(new THREE.CylinderGeometry(rt, rb, h, seg).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
const sp = (r, x, y, z, c, sx = 1, sy = 1, sz = 1) => tint(new THREE.SphereGeometry(r, 10, 6).scale(sx, sy, sz).translate(x, y, z), c);
const VMAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0.1 });
const TYRE = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.9, flatShading: true });
const LAMP = new THREE.MeshBasicMaterial({ color: 0x8a8a80 });
const TAIL = new THREE.MeshBasicMaterial({ color: 0x6a1010 });
const BEAM = new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const CHROME = 0xc8ccd0, DARK = 0x2a2a2a, SEAT = 0x1e1a18;

function wheel(r, w) { const g = new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2); const m = new THREE.Mesh(g, TYRE); m.castShadow = true; const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, w + 0.01, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.6, roughness: 0.35 })); m.add(hub); return m; }
function lamp(parent, x, y, z, r, mat) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat); m.position.set(x, y, z); parent.add(m); return m; }
function beam(parent, x, y, z, len, r) {   // a faint cone of light, shown at night
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, len / 2), BEAM);
  m.position.set(x, y, z); m.rotation.x = 0.12; m.renderOrder = 5; m.userData.noCut = true; parent.add(m); return m;
}
function vmesh(parts) { const m = new THREE.Mesh(mergeGeometries(parts), VMAT); m.castShadow = true; m.receiveShadow = true; return m; }

const BODY_COLS = [0xc23b32, 0x1f5fa8, 0x222222, 0xe0e0e0, 0x2f8a55, 0x7a3fa0];
function motorbike(col) {
  const g = new THREE.Group();
  g.add(vmesh([
    bx(0.3, 0.32, 0.95, 0, 0.6, -0.05, col), bx(0.32, 0.5, 0.35, 0, 0.78, 0.5, col, 0.35),   // body, leg shield
    bx(0.3, 0.11, 0.62, 0, 0.86, -0.15, SEAT),                                                      // seat
    bx(0.66, 0.06, 0.06, 0, 1.1, 0.68, CHROME), bx(0.05, 0.62, 0.05, 0, 0.74, 0.62, CHROME, 0.35), // bars, fork
    bx(0.06, 0.06, 0.5, 0.18, 0.42, -0.35, CHROME), bx(0.22, 0.05, 0.3, 0, 0.62, -0.62, DARK),      // exhaust, rack
    bx(0.2, 0.08, 0.06, 0, 0.98, 0.8, col), bx(0.36, 0.04, 0.12, 0, 0.36, 0.05, DARK),              // headlamp cowl, footboard
  ]));
  const wf = wheel(0.27, 0.12), wr = wheel(0.27, 0.12); wf.position.set(0, 0.3, 0.64); wr.position.set(0, 0.3, -0.62); g.add(wf, wr);
  const hl = lamp(g, 0, 0.98, 0.84, 0.07, LAMP), tl = lamp(g, 0, 0.72, -0.74, 0.05, TAIL);
  const bm = beam(g, 0, 0.95, 0.86, 7, 1.2);
  return { g, wheels: [wf, wr], r: 0.3, lamps: [hl], tails: [tl], beams: [bm], seat: 0.92, len: 1.9, hw: 0.36, mass: 110, hard: 1.2 };
}
function taxi() {
  const g = new THREE.Group(), body = 0xf2f2ee, glass = 0x2f4a5e;
  g.add(vmesh([
    bx(1.6, 0.55, 3.6, 0, 0.62, 0, body), bx(1.5, 0.12, 3.4, 0, 0.36, 0, DARK),                    // body, skirt
    bx(1.42, 0.5, 1.9, 0, 1.14, -0.25, body), bx(1.44, 0.4, 1.7, 0, 1.15, -0.25, glass),             // cabin, glass band
    bx(1.38, 0.42, 0.05, 0, 1.12, 0.72, glass, -0.5), bx(1.38, 0.4, 0.05, 0, 1.12, -1.2, glass, 0.5), // windscreens
    bx(0.5, 0.16, 0.22, 0, 1.47, -0.25, 0xf3c623),                                                    // roof sign
    bx(1.62, 0.12, 0.1, 0, 0.5, 1.8, 0x8a8f94), bx(1.62, 0.12, 0.1, 0, 0.5, -1.8, 0x8a8f94),         // bumpers
    bx(1.62, 0.05, 2.2, 0, 0.8, 0.0, 0x2f8a55),                                                       // a stripe
  ]));
  const ws = [];
  for (const [x, z] of [[-0.72, 1.15], [0.72, 1.15], [-0.72, -1.15], [0.72, -1.15]]) { const w = wheel(0.32, 0.22); w.position.set(x, 0.32, z); g.add(w); ws.push(w); }
  const lamps = [lamp(g, -0.55, 0.7, 1.81, 0.09, LAMP), lamp(g, 0.55, 0.7, 1.81, 0.09, LAMP)];
  const tails = [lamp(g, -0.6, 0.75, -1.81, 0.08, TAIL), lamp(g, 0.6, 0.75, -1.81, 0.08, TAIL)];
  const beams = [beam(g, -0.55, 0.7, 1.85, 9, 1.4), beam(g, 0.55, 0.7, 1.85, 9, 1.4)];
  return { g, wheels: ws, r: 0.32, lamps, tails, beams, len: 3.7, hw: 0.82, mass: 1100, hard: 1.5 };
}
function cyclo() {
  const g = new THREE.Group(), frame = 0x3a6fb0, hood = 0x1e3f6e;
  g.add(vmesh([
    bx(0.95, 0.08, 0.7, 0, 0.5, 0.55, frame), bx(0.85, 0.5, 0.08, 0, 0.75, 0.25, frame, -0.15),      // passenger seat + back
    bx(0.08, 0.35, 0.6, -0.45, 0.68, 0.55, frame), bx(0.08, 0.35, 0.6, 0.45, 0.68, 0.55, frame),    // arm rests
    bx(0.8, 0.06, 0.4, 0, 0.32, 1.0, frame),                                                         // foot rest
    bx(0.06, 0.06, 1.2, 0, 0.55, -0.35, frame, 0.25), bx(0.18, 0.06, 0.26, 0, 1.05, -0.65, SEAT),   // frame to the rear, driver's saddle
    bx(0.04, 0.55, 0.04, 0, 0.78, -0.65, frame), bx(0.5, 0.04, 0.04, 0, 1.12, 0.05, CHROME),         // seat post, push bar
    bx(1.0, 0.04, 0.85, 0, 1.45, 0.4, hood, 0.2), bx(0.04, 0.6, 0.04, -0.48, 1.15, 0.2, hood), bx(0.04, 0.6, 0.04, 0.48, 1.15, 0.2, hood),   // folding hood
  ]));
  const wl = wheel(0.3, 0.06), wr2 = wheel(0.3, 0.06), wb = wheel(0.33, 0.06);
  wl.position.set(-0.5, 0.3, 0.6); wr2.position.set(0.5, 0.3, 0.6); wb.position.set(0, 0.33, -0.75); g.add(wl, wr2, wb);
  const lamps = [lamp(g, 0, 0.62, 0.95, 0.05, LAMP)], beams = [beam(g, 0, 0.62, 0.95, 4, 0.7)];
  return { g, wheels: [wl, wr2, wb], r: 0.31, lamps, tails: [lamp(g, 0, 0.9, -0.95, 0.04, TAIL)], beams, seat: 1.05, len: 2.3, hw: 0.55, mass: 90, hard: 0.9, pedal: true };
}

/* ---------------- riders ---------------- */
const SHIRTS = [0x2f6fb0, 0xd9d2c3, 0x8a3b3b, 0x3e6b4a, 0xe0b34a, 0x55606e];
function rider(v, i, seatY, z, pedal) {
  const r = person({ shirt: SHIRTS[i % SHIRTS.length], pants: [0x2b3a55, 0x3a3a3a, 0x5a4a3a][i % 3], hat: pedal ? "nonla" : null, feet: "sandal" });
  if (!pedal) {   // helmet
    const h = new THREE.Mesh(mergeGeometries([sp(0.32, 0, 0.4, 0, [0xd8332c, 0xf2f2f2, 0x2f6fb0, 0xf3c623][i % 4], 1, 0.85, 1.05), bx(0.36, 0.05, 0.14, 0, 0.36, 0.3, DARK, 0.3)]), VMAT);
    h.castShadow = true; r.head.add(h);
  }
  r.root.position.set(0, seatY - 0.82 + 0.06, z);
  v.g.add(r.root);
  return r;
}
const SIT = pose({ torsoX: 0.12, lhx: -1.35, rhx: -1.35, lk: 1.4, rk: 1.4, lhz: -0.18, rhz: 0.18, lax: -0.95, rax: -0.95, laz: 0.2, raz: -0.2, le: -0.45, re: -0.45, headX: -0.05 });
const pedalPose = (ph) => pose({ torsoX: 0.28, lhx: -1.15 + Math.sin(ph) * 0.45, rhx: -1.15 - Math.sin(ph) * 0.45, lk: 1.05 + Math.cos(ph) * 0.45, rk: 1.05 - Math.cos(ph) * 0.45, lax: -1.1, rax: -1.1, laz: 0.1, raz: -0.1, le: -0.3, re: -0.3 });
const PASSENGER = pose({ hipsDrop: 0.3, lhx: -1.4, rhx: -1.4, lk: 1.3, rk: 1.3, torsoX: -0.2, lax: -0.2, rax: -0.2, laz: -0.2, raz: 0.2, le: -0.7, re: -0.7 });

/* ---------------- roads as measured polylines ---------------- */
function measure(pts) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); return { pts, L, len: L[L.length - 1] }; }
function at(R, s, outP, outT) {
  s = clamp(s, 0, R.len);
  let i = 1; while (i < R.L.length - 1 && R.L[i] < s) i++;
  const a = R.pts[i - 1], b = R.pts[i], k = (s - R.L[i - 1]) / Math.max(1e-6, R.L[i] - R.L[i - 1]);
  outP.set(lerp(a.x, b.x, k), 0, lerp(a.z, b.z, k)); outT.set(b.x - a.x, 0, b.z - a.z).normalize();
}

/* ---------------- the fleet ---------------- */
const cars = [];
let built = false;
/* AI vehicle models (vehicles.js loads them): each car keeps its physics, lamps and riders, only the boxy body is swapped */
let VMODELS = null;
export function setVehicleModels(m) { VMODELS = m; for (const c of cars) skinCar(c); }
function skinCar(c) {
  const M = VMODELS && VMODELS[c.type]; if (!M || c.skinned) return;
  const v = c.v, o = M.make(c.ci);
  v.g.children[0].visible = false; for (const w of v.wheels) w.visible = false;
  v.g.add(o); c.skinned = true;
  v.len = M.len; v.hw = M.hw;
  if (M.lamps) M.lamps.forEach((p, k) => v.lamps[k] && v.lamps[k].position.set(...p));
  if (M.tails) M.tails.forEach((p, k) => v.tails[k] && v.tails[k].position.set(...p));
  if (M.lamps) M.lamps.forEach((p, k) => v.beams[k] && v.beams[k].position.set(p[0], p[1], p[2] + 0.02));
  if (c.riders[0] && M.seat != null) c.riders[0].root.position.set(0, M.seat - 0.82 + 0.06, M.riderZ);
  if (c.passenger && M.pass) c.passenger.root.position.set(0, ...M.pass);
}
function build() {
  built = true;
  const R = ROADS.map(measure);
  const plan = LOW
    ? [["bike", 0, 0.1, 1], ["taxi", 0, 0.55, -1], ["bike", 0, 0.8, -1], ["bike", 3, 0.3, 1], ["bike", 7, 0.4, 1], ["bike", 8, 0.5, -1]]
    : [["bike", 0, 0.05, 1], ["bike", 0, 0.3, -1], ["taxi", 0, 0.5, 1], ["cyclo", 0, 0.7, -1], ["bike", 0, 0.9, -1], ["bike", 2, 0.4, 1], ["bike", 3, 0.6, -1],
       ["taxi", 0, 0.15, -1], ["bike", 0, 0.62, 1], ["bike", 2, 0.85, -1], ["bike", 3, 0.2, 1],
       // the town streets
       ["bike", 5, 0.3, 1], ["bike", 6, 0.6, -1], ["taxi", 7, 0.4, 1], ["bike", 7, 0.8, -1], ["cyclo", 8, 0.5, 1], ["bike", 8, 0.15, -1], ["taxi", 9, 0.3, 1], ["bike", 9, 0.7, -1]];
  RD = R; buildNet(R);
  plan.forEach(([type, ri, f, dir], i) => {
    const v = type === "taxi" ? taxi() : type === "cyclo" ? cyclo() : motorbike(BODY_COLS[i % BODY_COLS.length]);
    const road = R[ri], half = ROAD_HALF[ri], md = MEDIAN[ri] || 0, lane = laneFor(type, ri);
    const c = { type, v, road, ri, s: road.len * f, dir, half, md, lane, bx: 0, bz: 0,
      lat: 0, speed: 0, vmax: vmaxFor(type, ri, i),
      yaw: 0, ph: i, honkT: 0, waitT: 0, bias: 0, riders: [], pos: new V3(), fwd: new V3(), lean: 0, pitch: 0 };
    if (v.seat) c.riders.push(rider(v, i, v.seat, type === "cyclo" ? -0.75 : -0.12, v.pedal));
    if (type === "cyclo") { const p = person({ shirt: 0xf2e6c8, pants: 0x3a4a6a, hat: "nonla" }); p.root.position.set(0, 0.56 - 0.82 + 0.3, 0.45); v.g.add(p.root); applyPose(p, PASSENGER, 1); c.passenger = p; }
    if (type === "taxi") v.g.traverse((m) => { if (m.isMesh) m.userData.noCut = true; });
    c.lat = dir > 0 ? -c.lane : c.lane;   // lateral offset is measured to the left of the road's drawing direction
    scene.add(v.g);
    c.ci = i;
    cars.push(c);
    if (VMODELS) skinCar(c);
  });
  for (const c of cars) place(c, 0);
  buildSignals();
}


/* ---------------- the street network: vehicles turn where streets meet ----------------
   each road end that meets another street lists where it leads (that street, the arc length there, which way);
   each street lists the side streets joining it mid-way. At a linked end a vehicle carries on into one of them;
   passing a side street it turns in now and then. A short positional blend hides the change of lane geometry. */
let RD = null;
// lanes, measured from the centre line to the right of travel: cars keep to the inner lane, motorbikes and the
// cyclo to the outer one by the kerb (as on Vietnamese streets); on the beach road the median sits between the carriageways
function laneFor(type, ri) {
  const half = ROAD_HALF[ri], md = MEDIAN[ri] || 0;
  return md ? (type === "taxi" ? md + 1.05 : type === "cyclo" ? half - 0.9 : half - 1.05)
    : half >= 3 ? (type === "taxi" ? 1.6 : type === "cyclo" ? half - 0.95 : half - 1.25)
    : type === "taxi" ? Math.min(1.15, half - 0.9) : type === "cyclo" ? Math.min(1.0, half - 0.8) : Math.min(0.85, half - 0.6);
}
const vmaxFor = (type, ri, i) => (type === "taxi" ? 7.5 : type === "cyclo" ? 2.4 : ri === 0 ? 8.5 + (i % 3) : 6);
function buildNet(R) {
  R.forEach((r) => { r.ends = [[], []]; r.mids = []; });
  for (const j of JUNCTIONS) for (const l of j.links) {
    const rk = R[l.rk], atEnd = l.s < 1.5 ? 0 : l.s > rk.len - 1.5 ? 1 : -1;
    R[l.ri].ends[l.e].push({ rk: l.rk, s: atEnd === 0 ? 0 : atEnd === 1 ? rk.len : l.s, dir: atEnd === 0 ? 1 : atEnd === 1 ? -1 : 0 });
    if (atEnd < 0) rk.mids.push({ s: l.s, rk: l.ri, s2: l.e ? R[l.ri].len : 0, dir: l.e ? -1 : 1 });
  }
}
function switchRoad(c, rk, s, dir) {
  const ox = c.pos.x, oz = c.pos.z;
  c.road = RD[rk]; c.ri = rk; c.s = Math.max(0.2, Math.min(c.road.len - 0.2, s + dir * 0.4)); c.dir = dir;
  c.half = ROAD_HALF[rk]; c.md = MEDIAN[rk] || 0; c.lane = laneFor(c.type, rk); c.bias = 0; c.vmax = vmaxFor(c.type, rk, c.ci);
  c.lat = (dir > 0 ? 1 : -1) * c.lane;
  at(c.road, c.s, _a, _f); _r.set(-_f.z, 0, _f.x);
  c.bx = ox - (_a.x + _r.x * c.lat); c.bz = oz - (_a.z + _r.z * c.lat);
}

/* ---------------- traffic lights: the beach road's two zebra crossings and every T-junction / crossroads ----------------
   one signal per carriageway, on the kerb just before the crossing with an arm over the lanes; a pedestrian head
   on the same pole faces across the road. Cars stop at the line on red (and on amber if they can). */
const SIGL = {
  r: [new THREE.MeshBasicMaterial({ color: 0x3a1210 }), new THREE.MeshBasicMaterial({ color: 0xff3a2a })],
  y: [new THREE.MeshBasicMaterial({ color: 0x3a2e10 }), new THREE.MeshBasicMaterial({ color: 0xffc22e })],
  g: [new THREE.MeshBasicMaterial({ color: 0x0f3a1c }), new THREE.MeshBasicMaterial({ color: 0x3dff7a })],
};
const SIGNALS = [];
/** one signal: cars on road ri going dir stop `stop` m before arc length s (the zebra); cycle timing per signal */
function addSignal(ri, s, dir, tim) {
  const road = ROADS[ri], half = ROAD_HALF[ri], md = MEDIAN[ri] || 0;
  let sp = s - dir * 2.3, p = pointAt(road, sp);
  const side = (q) => ({ x: q.x + dir * -q.tz * (half + 0.35), z: q.z + dir * q.tx * (half + 0.35) });
  let o = side(p);
  for (let k = 0; k < 4 && colliders.some((c) => c.r > 0 && Math.hypot(c.x - o.x, c.z - o.z) < c.r + 0.35); k++) { sp -= dir * 0.7; p = pointAt(road, sp); o = side(p); }
  const g = new THREE.Group(), y = ground(o.x, o.z);
  g.position.set(o.x, y, o.z); g.rotation.y = Math.atan2(-dir * p.tx, -dir * p.tz);   // local +z faces the oncoming traffic, local -x the road's centre
  const arm = Math.min(3.4, half - (md ? 1.1 : 0.4));
  const body = vmesh([
    cy(0.08, 0.1, 5.4, 0, 2.7, 0, 0x8a9096), cy(0.06, 0.06, arm, -arm / 2, 5.2, 0, 0x8a9096, 0, Math.PI / 2),
    bx(0.34, 1.0, 0.26, -arm + 0.25, 4.62, 0, 0x22272b), bx(0.5, 1.16, 0.04, -arm + 0.25, 4.62, -0.15, 0x111111),
    bx(0.26, 0.56, 0.22, 0.0, 2.55, 0.16, 0x22272b),                 // repeater at eye height
    bx(0.22, 0.5, 0.26, -0.24, 2.5, 0, 0x22272b),                    // pedestrian head (faces across, over the road)
    cy(0.15, 0.15, 0.06, 0, 0.03, 0, 0x6a6f74),
  ]);
  g.add(body);
  const hx = -(arm - 0.25), lamps = {};
  ["r", "y", "g"].forEach((k, i) => {
    const big = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6).scale(1, 1, 0.5), SIGL[k][0]); big.position.set(hx, 4.92 - i * 0.3, 0.14); g.add(big);
    const rep = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 5).scale(1, 1, 0.5), SIGL[k][0]); rep.position.set(0, 2.72 - i * 0.17, 0.28); g.add(rep);
    lamps[k] = [big, rep];
  });
  const pr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.02), SIGL.r[0]); pr.position.set(-0.36, 2.62, 0); pr.rotation.y = Math.PI / 2; g.add(pr);
  const pg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.02), SIGL.g[0]); pg.position.set(-0.36, 2.4, 0); pg.rotation.y = Math.PI / 2; g.add(pg);
  g.traverse((m) => { if (m.isMesh) m.userData.noCut = true; });
  scene.add(g);
  colliders.push({ x: o.x, z: o.z, r: 0.16 });
  SIGNALS.push({ ri, s, dir, stop: 1.4, x: o.x, z: o.z, lamps, pr, pg, state: "", ...tim });
}
function buildSignals() {
  // the beach road's two zebra crossings: one long green for the boulevard, a short red for people on foot
  [[-12.5, 0], [13, 13]].forEach(([xc, off]) => {
    const pz = ROADS[0].find((p, i, a) => i === a.length - 1 || a[i + 1].x > xc), s = nearOn(ROADS[0], xc, pz.z).s;
    for (const dir of [1, -1]) addSignal(0, s, dir, { cyc: 26, green: 16, amber: 3, off });
  });
  // junctions: the through street and the side street(s) take turns; red for both while the amber clears
  JUNCTIONS.filter((j) => j.arms.length).forEach((j, k) => {
    for (const a of j.arms) addSignal(a.ri, a.s, a.dir, { cyc: 24, green: 9.5, amber: 2.5, off: k * 7 + (a.through ? 0 : 12) });
  });
}
/** "g" | "y" | "r" for the cars at this signal at time t */
function sigState(sg, t) { const u = (((t + sg.off) % sg.cyc) + sg.cyc) % sg.cyc; return u < sg.green ? "g" : u < sg.green + sg.amber ? "y" : "r"; }
function updateSignals(t) {
  for (const sg of SIGNALS) {
    const st = sigState(sg, t); if (st === sg.state) continue; sg.state = st;
    for (const k of ["r", "y", "g"]) for (const m of sg.lamps[k]) m.material = SIGL[k][k === st ? 1 : 0];
    sg.pr.material = SIGL.r[st === "r" ? 0 : 1]; sg.pg.material = SIGL.g[st === "r" ? 1 : 0];
  }
}
export function signalAt(x, z, t) {   // the pedestrian light nearest a point: true when it is safe to cross
  let best = null, bd = 1e9; for (const sg of SIGNALS) { const d = Math.hypot(sg.x - x, sg.z - z); if (d < bd) { bd = d; best = sg; } }
  return best && bd < 8 ? sigState(best, t) === "r" : null;
}

function place(c, dt) {
  at(c.road, c.s, _a, _f);
  _r.set(-_f.z, 0, _f.x);   // right of the drawing direction
  // keep right: lane to the right of travel; the bias swerves around whatever is in the way
  const want = (c.dir > 0 ? 1 : -1) * c.lane + c.bias * (c.dir > 0 ? -1 : 1);
  c.lat = dt ? lerp(c.lat, want, Math.min(1, dt * 1.6)) : want;
  c.pos.copy(_a).addScaledVector(_r, c.lat);
  if (c.bx || c.bz) {   // just turned into another street: ease out of the old lane instead of jumping
    c.pos.x += c.bx; c.pos.z += c.bz;
    const k = dt ? Math.max(0, 1 - dt * 2.2) : 0; c.bx *= k; c.bz *= k; if (Math.abs(c.bx) + Math.abs(c.bz) < 0.01) c.bx = c.bz = 0;
  }
  const g = c.v.g, y = ground(c.pos.x, c.pos.z);
  const yaw = Math.atan2(_f.x * c.dir, _f.z * c.dir);
  const turn = dt ? angleLerp(c.yaw, yaw, Math.min(1, dt * 3)) : yaw;
  const yawRate = dt ? (((turn - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / dt : 0;
  c.yaw = turn;
  c.fwd.set(Math.sin(turn), 0, Math.cos(turn));
  // pitch from the slope under the wheels, a lean into turns for two wheels
  const hl = c.v.len / 2, yf = ground(c.pos.x + c.fwd.x * hl, c.pos.z + c.fwd.z * hl), yb = ground(c.pos.x - c.fwd.x * hl, c.pos.z - c.fwd.z * hl);
  c.pitch = lerp(c.pitch, Math.atan2(yb - yf, c.v.len), dt ? Math.min(1, dt * 6) : 1);
  if (c.type === "bike") c.lean = lerp(c.lean, clamp(-yawRate * c.speed * 0.08, -0.45, 0.45), dt ? Math.min(1, dt * 4) : 1);
  g.position.set(c.pos.x, (yf + yb) / 2 + (c.type === "taxi" ? Math.sin(c.ph * 9) * 0.005 * c.speed : 0), c.pos.z);
  g.rotation.set(c.pitch, c.yaw, c.lean, "YXZ");
}

/* ---------------- driving ---------------- */
/** who = { p: player position, riding }; peds = [{x, z}] people walking; returns a hit on the player { speed, mass, x, z } or null */
export function updateTraffic(dt, t, frozen, who, night, peds) {
  if (!built) build();
  const lights = night > 0.35;
  for (const c of cars) {
    for (const m of c.v.lamps) m.material = lights ? LAMPON : LAMP;
    for (const m of c.v.tails) m.material = lights ? TAILON : TAIL;
    for (const b of c.v.beams) b.visible = lights;
  }
  BEAM.opacity = 0.07 * clamp((night - 0.35) * 3, 0, 1);
  updateSignals(t);
  if (frozen) return null;
  let hit = null;
  const p = who.p;
  for (const c of cars) {
    const v = c.v, endDist = c.dir > 0 ? c.road.len - c.s : c.s;
    let target = c.vmax;
    if (endDist < 10) target = Math.min(target, c.road.ends?.[c.dir > 0 ? 1 : 0]?.length ? 3.5 + endDist * 0.4 : 1.6 + endDist * 0.55);   // slow for the turn, or for the U-turn at a dead end
    // traffic lights: stop at the line on red, and on amber unless too close to stop
    for (const sg of SIGNALS) {
      if (sg.ri !== c.ri || sg.dir !== c.dir) continue;
      const st = sigState(sg, t); if (st === "g") continue;
      const d = (sg.s - c.s) * c.dir - sg.stop - v.len / 2;
      if (d < -0.3 || d > 18) continue;
      if (st === "y" && d < 2.5 && c.speed > 2) continue;
      target = Math.min(target, d < 0.3 ? 0 : Math.max(0, d * 0.8));
    }
    // the player in the lane ahead: brake hard, honk, and if they will not move, go round them
    const dx = p.x - c.pos.x, dz = p.z - c.pos.z, ahead = dx * c.fwd.x + dz * c.fwd.z, side = dx * -c.fwd.z + dz * c.fwd.x;
    const stopDist = (c.speed * c.speed) / 12 + v.len / 2 + 1.5;
    const pr = who.riding ? 0.6 : 0.4;
    let blockedByPlayer = false;
    if (ahead > 0 && ahead < stopDist + 6 && Math.abs(side) < v.hw + pr + 0.35 && Math.abs(p.y - c.pos.y) < 2) {
      blockedByPlayer = true;
      target = Math.min(target, Math.max(0, (ahead - v.len / 2 - 1.2) * 1.2));
      if (c.honkT <= 0 && c.speed > 1 && ahead < 14) { c.honkT = 3.5; SFX.knock && SFX.knock("horn", clamp(1 - ahead / 30, 0.2, 1)); }
    }
    c.waitT = blockedByPlayer && c.speed < 0.6 ? c.waitT + dt : Math.max(0, c.waitT - dt * 0.5);
    // walkers on the road: treated like anything else in the lane (slow down, give them room, pass)
    let ped = null;
    for (const n of peds) {
      const ex = n.x - c.pos.x, ez = n.z - c.pos.z, a = ex * c.fwd.x + ez * c.fwd.z, l = ex * -c.fwd.z + ez * c.fwd.x;
      if (a > 0 && a < 10 && Math.abs(l) < v.hw + 0.6 && (!ped || a < ped.a)) ped = { a, l, r: 0.4 };
    }
    // the one in front, same way: follow it, or (on two wheels) pull out and pass a slow one when the other lane is clear
    let pass = false;
    for (const o of cars) {
      if (o === c || o.road !== c.road || o.dir !== c.dir) continue;
      const ex = o.pos.x - c.pos.x, ez = o.pos.z - c.pos.z, a = ex * c.fwd.x + ez * c.fwd.z, l = ex * -c.fwd.z + ez * c.fwd.x;
      if (a > -1.5 && a < 14 && Math.abs(l) < 1.6) {
        const slow = o.speed < c.vmax - 2 && c.type === "bike";
        const clear = !cars.some((q) => { if (q.road !== c.road || q.dir === c.dir) return false; const qa = (q.pos.x - c.pos.x) * c.fwd.x + (q.pos.z - c.pos.z) * c.fwd.z; return qa > -3 && qa < 24; });
        if (slow && clear) { pass = true; if (Math.abs(l) < 1.0 && a > 0) target = Math.min(target, o.speed + 1.5); }
        else if (a > 0) target = Math.min(target, a < (v.len + o.v.len) / 2 + 1.5 ? 0 : o.speed + (a - 5) * 0.5);
      }
    }
    // loose things in the lane: swerve if there is room (across the centre line, or toward the kerb), otherwise creep and nudge
    // bias = swerve to the left of travel, in metres from the lane's middle
    let wantBias = 0;
    const maxL = c.md ? Math.max(0, c.lane - c.md - v.hw - 0.15) : c.lane + c.half - v.hw - 0.2, maxR = Math.max(0, c.half - c.lane - v.hw - 0.1);
    let blk = blocking(c.pos, c.fwd, v.hw, 9 + c.speed);
    if (ped && (!blk || ped.a < blk.a)) { blk = ped; target = Math.min(target, ped.a < 3 ? 1.5 : 4); }
    if (blk) {
      const m = v.hw + blk.r + 0.35, l0 = blk.l - c.bias;   // where it stands relative to the lane's middle
      const needL = m - l0, needR = l0 + m;
      if (needR > 0 && needR <= maxR && needR < needL) wantBias = -needR;
      else if (needL > 0 && needL <= maxL && c.type !== "taxi") wantBias = needL;
      else if (needL > 0 && needL <= maxL - 0.4) wantBias = needL;
      else if (blk.a < 4) target = Math.min(target, 1.2);
    }
    if (c.waitT > 2 && c.type !== "taxi") {   // squeeze past the player on the free side
      const m = v.hw + pr + 0.4, l0 = side - c.bias;
      wantBias = m - l0 <= maxL ? m - l0 : -Math.min(maxR, l0 + m);
    }
    if (pass && wantBias === 0) wantBias = Math.min(maxL, c.lane + 0.7);
    c.bias = lerp(c.bias, wantBias, Math.min(1, dt * 2));
    // speed
    c.speed += clamp(target - c.speed, -9 * dt, (c.type === "taxi" ? 2.2 : 3) * dt);
    c.speed = Math.max(0, c.speed);
    const s0 = c.s;
    c.s += c.dir * c.speed * dt;
    const endE = c.dir > 0 ? (c.s >= c.road.len - 0.5 ? 1 : -1) : (c.s <= 0.5 ? 0 : -1);
    if (endE >= 0) {
      const links = c.road.ends ? c.road.ends[endE] : [];
      if (links.length && Math.random() < 0.9) {   // carry on into the next street
        const L = links[Math.floor(Math.random() * links.length)];
        switchRoad(c, L.rk, L.s, L.dir || (Math.random() < 0.5 ? 1 : -1));
      } else if (endE === 1) { c.dir = -1; c.s = c.road.len - 0.5; }
      else { c.dir = 1; c.s = 0.5; }
    } else if (c.road.mids) for (const m of c.road.mids) {   // a side street: turn in now and then
      if ((s0 - m.s) * (c.s - m.s) <= 0 && s0 !== c.s && Math.random() < 0.3) { switchRoad(c, m.rk, m.s2, m.dir); break; }
    }
    c.honkT -= dt;
    place(c, dt);
    // wheels, pedalling
    for (const w of v.wheels) w.rotation.x += (c.speed * dt) / v.r;
    c.ph += c.speed * dt * 0.9;
    for (const r of c.riders) applyPose(r, v.pedal ? pedalPose(c.ph * 2.2) : SIT, 1);
    // shove loose things it drives into
    if (c.speed > 0.2) ram(c.pos, c.fwd, v.hw, v.len / 2, c.speed, v.hard);
    // the player: pushed out of the vehicle's footprint; a moving vehicle knocks them
    const ax = Math.abs(ahead), hw = v.hw + pr, hl = v.len / 2 + pr * 0.6;
    if (ax < hl && Math.abs(side) < hw && Math.abs(p.y - c.pos.y) < 1.6) {
      const pl = hw - Math.abs(side), pa = hl - ax;
      if (pl < pa) { const s = Math.sign(side) || 1; p.x += -c.fwd.z * s * pl; p.z += c.fwd.x * s * pl; }
      else { const s = Math.sign(ahead) || 1; p.x += c.fwd.x * s * pa; p.z += c.fwd.z * s * pa; }
      if (c.speed > 2.5 && (!hit || c.speed > hit.speed)) hit = { speed: c.speed, mass: v.mass, x: c.pos.x, z: c.pos.z, type: c.type };
      c.speed *= 0.4;
    }
  }
  return hit;
}
const LAMPON = new THREE.MeshBasicMaterial({ color: 0xfff3c8 });
const TAILON = new THREE.MeshBasicMaterial({ color: 0xff3a2a });

export const TRAFFIC = { cars, SIGNALS };
