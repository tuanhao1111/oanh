/* Solid geometry for walking: oriented boxes taken from the real building parts, so the player can't walk
   through walls, pillars, counters, tables… (the old colliders were rows of circles that leaked at corners).

   Sources
   - arch.js builder parts: box()/cyl() record themselves (see recordSolid) and are attached to the parent on build()
   - plain Box/Cylinder meshes made with add()
   bakeSolids(objects) turns them into world-space boxes once the buildings are placed.

   A part is solid when it stands on the ground (bottom < ground + 1.2 m) and rises above knee height
   (top > ground + 0.6 m). Platforms, stairs and temple terraces are excluded because the walkable ground
   (terrain or PLATFORMS) already reaches their top. */
import { THREE } from "./core.js";
import { ground } from "./terrain.js";

export const SOLIDS = [];          // {x, z, hw, hd, c, s, top}
const CELL = 4, grid = new Map();
const key = (i, k) => i * 73856093 ^ k * 19349663;
function index(b) {
  const r = Math.hypot(b.hw, b.hd);
  for (let i = Math.floor((b.x - r) / CELL); i <= Math.floor((b.x + r) / CELL); i++)
    for (let k = Math.floor((b.z - r) / CELL); k <= Math.floor((b.z + r) / CELL); k++) {
      const kk = key(i, k); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(b);
    }
}
export function nearSolids(x, z) { return grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY; }
const EMPTY = [];

/** add one oriented box: centre x,z, half sizes, yaw (radians, three.js Y rotation), top height */
let SRC = "";   // which object a solid came from (debug: find parts of different objects that cut into each other)
export function addSolid(x, z, hw, hd, yaw, top, src = SRC || "solo" + SOLIDS.length) {
  const b = { x, z, hw, hd, c: Math.cos(yaw), s: Math.sin(yaw), top, src };
  SOLIDS.push(b); index(b); return b;
}

/* builder hook: local-space record, before the building is placed */
export function recordSolid(list, kind, w, h, d, x, y, z, ry, matrix) {
  if (h < 0.5 || Math.max(w, d) < 0.12) return;
  list.push({ kind, w, h, d, x, y, z, ry, matrix: matrix ? matrix.clone() : null });
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const _up = new THREE.Vector3();
function place(world, w, h, d, kind) {
  world.decompose(_p, _q, _s);
  _up.set(0, 1, 0).applyQuaternion(_q);
  if (_up.y < 0.97) return;   // tilted parts (roof slopes, leaning poles) never block
  _e.setFromQuaternion(_q, "YXZ");
  const W = w * _s.x, Hh = h * _s.y, D = d * _s.z;
  const g = ground(_p.x, _p.z), bottom = _p.y - Hh / 2, top = _p.y + Hh / 2;
  if (bottom > g + 1.2 || top < g + 0.6) return;
  if (Math.max(W, D) > 14) return;                      // terraces / platforms / plaza discs
  if (kind === "cyl") addSolid(_p.x, _p.z, W / 2, W / 2, 0, top);
  else addSolid(_p.x, _p.z, W / 2, D / 2, _e.y, top);
}

/** turn the recorded parts of these objects (and their descendants) into world-space solids */
export function bakeSolids(objects) {
  const own = (o) => {
    const list = o.userData.solids; if (!list) return;
    for (const p of list) {
      _m.makeRotationY(p.ry || 0).setPosition(p.x, p.y, p.z);
      if (p.matrix) _m.premultiply(p.matrix);
      _m.premultiply(o.matrixWorld);
      SRC = o.id + (p.matrix ? "@" + p.matrix.elements[12].toFixed(1) + "," + p.matrix.elements[14].toFixed(1) : "");
      place(_m, p.w, p.h, p.d, p.kind);
      SRC = "";
    }
    delete o.userData.solids;   // baked once
  };
  for (const root of objects) {
    root.updateWorldMatrix(true, true);
    if (root.isScene) { own(root); continue; }   // builders that build straight into the scene
    root.traverse((o) => {
      if (o.userData.dynamic || o.userData.baked) return;
      own(o);
      if (!o.isMesh || o.isInstancedMesh || !o.visible || o.userData.noSolid) return;
      const g = o.geometry, pr = g.parameters;
      if (!pr) return;
      SRC = "m" + root.id;
      if (g.type === "BoxGeometry") { if (pr.height >= 0.5) place(o.matrixWorld, pr.width, pr.height, pr.depth, "box"); }
      else if (g.type === "CylinderGeometry") { if (pr.height >= 0.5) place(o.matrixWorld, Math.max(pr.radiusTop, pr.radiusBottom) * 2, pr.height, 0, "cyl"); }
      SRC = "";
      o.userData.baked = true;
    });
  }
}

/** push a circle (x,z,radius) out of any solid it overlaps; py = feet height (can stand on low tops) */
export function resolveSolids(pos, radius, py) {
  const list = nearSolids(pos.x, pos.z);
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (py > b.top - 0.15) continue;
    // into the box's local frame (three.js yaw: local x → world (c, -s), local z → world (s, c))
    const dx = pos.x - b.x, dz = pos.z - b.z;
    const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
    const qx = Math.max(-b.hw, Math.min(b.hw, lx)), qz = Math.max(-b.hd, Math.min(b.hd, lz));
    let ox = lx - qx, oz = lz - qz;
    const d2 = ox * ox + oz * oz;
    if (d2 >= radius * radius) continue;
    let nx, nz, push;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = ox / d; nz = oz / d; push = radius - d; }
    else {   // centre inside the box: leave through the nearest face
      const px = b.hw - Math.abs(lx), pz = b.hd - Math.abs(lz);
      if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; push = px + radius; } else { nx = 0; nz = Math.sign(lz) || 1; push = pz + radius; }
    }
    // back to world
    pos.x += (nx * b.c + nz * b.s) * push;
    pos.z += (-nx * b.s + nz * b.c) * push;
  }
}
