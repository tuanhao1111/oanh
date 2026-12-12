/* AI-made landmark models (static GLBs) placed in the world from assets/models/models.json:
     "landmarks": [ { "file": "x.glb", "slot": "tramhuong", "height": metres, "yaw": degrees, "glow": 0xRRGGBB } ]
   A landmark that already exists in the world MUST name its slot (world.js LANDMARK_SLOTS): the model then takes
   that place and size and the hand-built stand-in is hidden — never a second copy somewhere else.
   Only a brand-new landmark gives its own "x", "z" (and "r" footprint radius). "dx", "dz", "dy" nudge a model
   inside its slot (metres), e.g. to sink a cut rock base into the ground. "blocks": [[x, z, r], ...] = footprints
   measured on the model (model units, around its bounding-box centre); they replace the slot's own colliders.
   "glowK" = night floodlight strength (default 0.55; lower for white stone).
   "pads": [[x, z, half, y], ...] = walkable squares on the model's ground (y above the model's bottom).
   Each one stands on the ground at (x, z), is scaled to its height, blocks the player and loose things with a round
   footprint, casts shadows, and is washed with warm light at night (the real towers on Nha Trang's beach are lit up). */
import { THREE, scene, colliders } from "./core.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { H, PLATFORMS } from "./terrain.js";
import { LANDMARK_SLOTS } from "./world.js";

export const LANDMARKS = [];
const glowCol = new THREE.Color();

export async function loadLandmarks() {
  let list = [];
  try { list = ((await (await fetch("../assets/models/models.json", { cache: "no-cache" })).json()).landmarks) || []; } catch (e) { return; }
  const loader = new GLTFLoader();
  for (const L of list) {
    const slot = L.slot ? LANDMARK_SLOTS[L.slot] : null;
    if (L.slot && !slot) { console.warn("[landmark] unknown slot", L.slot); continue; }
    if (slot) { L.x = slot.x + (L.dx || 0); L.z = slot.z + (L.dz || 0); L.height = L.height || slot.height; }
    try {
      const g = await loader.loadAsync("../assets/models/" + L.file);
      const m = g.scene;
      const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
      const k = (L.height || 10) / Math.max(0.01, size.y);
      const holder = new THREE.Group();
      m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      holder.add(m); holder.scale.setScalar(k);
      if (L.fit && slot && slot.w) {
        // buildings: stretch to the slot's footprint (w along x, d along z, before yaw) so walls meet the collider and the sign
        const q = Math.abs(Math.sin(((L.yaw || 0) * Math.PI) / 180)) > 0.5, fw = slot.w * (L.fit[0] || 1), fd = slot.d * (L.fit[1] || 1);
        holder.scale.set((q ? fd : fw) / size.x, k, (q ? fw : fd) / size.z);
      }
      // stand on the lowest ground under the footprint so no corner floats
      const r = slot ? slot.r : L.r || (Math.max(size.x, size.z) * k) / 2;
      let y = slot ? slot.y : H(L.x, L.z);
      if (!slot) for (let a = 0; a < 8; a++) y = Math.min(y, H(L.x + Math.cos(a) * r * 0.8, L.z + Math.sin(a) * r * 0.8));
      holder.position.set(L.x, y - 0.05 + (L.dy || 0), L.z); holder.rotation.y = ((L.yaw || 0) * Math.PI) / 180;
      const mats = [];
      m.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true; o.userData.noCut = true;
        const mt = o.material;
        if (mt && mt.isMeshStandardMaterial) { mt.emissive = new THREE.Color(0); mt.emissiveMap = mt.map; mt.emissiveIntensity = 0; mats.push(mt); }
      });
      scene.add(holder);
      if (slot) { slot.fallback.visible = false; if (slot.ring) slot.ring.visible = true; if (slot.onModel) slot.onModel(holder); }
      if (L.blocks) {
        // footprints measured on the model: [x, z, r] in model units around its bounding-box centre → world circles
        if (slot && slot.colliders) for (const c of slot.colliders) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); }
        const cy = Math.cos(holder.rotation.y), sy = Math.sin(holder.rotation.y);
        for (const [bx, bz, br] of L.blocks) colliders.push({ x: L.x + (bx * cy + bz * sy) * k, z: L.z + (-bx * sy + bz * cy) * k, r: br * k });
      }
      if (L.pads) {   // walkable pads on the model's ground (rock, steps): [x, z, half, y] in model units
        const cy = Math.cos(holder.rotation.y), sy = Math.sin(holder.rotation.y);
        for (const [bx, bz, bh, by] of L.pads) PLATFORMS.push({ cx: L.x + (bx * cy + bz * sy) * k, cz: L.z + (-bx * sy + bz * cy) * k, hw: bh * k, hd: bh * k, y: holder.position.y + by * k });
      }
      if (!L.blocks && !slot) colliders.push({ x: L.x, z: L.z, r: r * 0.92 });   // a slot already blocks
      LANDMARKS.push({ L, holder, mats, glow: L.glow ?? 0xffd9a0 });
      console.info("[landmark]", L.file, "h", L.height, "r", r.toFixed(1));
    } catch (e) { console.warn("[landmark]", L.file, e.message || e); }
  }
}

/** night: 0..1 — the floodlights fade in after dusk */
export function updateLandmarks(night) {
  const k = Math.max(0, Math.min(1, (night - 0.35) * 2.5));
  for (const l of LANDMARKS) for (const mt of l.mats) { mt.emissive.copy(glowCol.set(l.glow)); mt.emissiveIntensity = k * (l.L.glowK ?? 0.55); }
}
