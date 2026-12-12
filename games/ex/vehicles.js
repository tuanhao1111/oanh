/* AI vehicle models (Meshy, original prompts): scooter, city taxi, cyclo.
   The procedural cars in traffic.js keep their physics, lamps and riders; only the boxy body is swapped once a model loads.
   Parked street bikes (village.js PARKED) get the scooter too. Body colour comes from a shader that repaints only the
   red paint of the texture, so one model gives the whole palette. If a file fails, the boxy fallback simply stays. */
import { THREE, scene } from "./core.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { setVehicleModels } from "./traffic.js";
import { PARKED, PARKED_FB, BIKE_COLS } from "./village.js";

// model front is -x for the scooter and the cyclo, +x for the taxi; the game's vehicles face +z
const SPEC = {
  bike: { file: "veh-bike.glb", len: 1.9, yaw: Math.PI / 2, hw: 0.36, seat: 0.8, riderZ: -0.3,
    lamps: [[0, 0.93, 0.42]], tails: [[0, 0.72, -0.9]] },
  taxi: { file: "veh-taxi.glb", len: 3.8, yaw: -Math.PI / 2, hw: 0.9,
    lamps: [[-0.6, 0.72, 1.86], [0.6, 0.72, 1.86]], tails: [[-0.62, 0.8, -1.86], [0.62, 0.8, -1.86]] },
  // a little over life size: the game's big-headed people need the headroom under the hood
  cyclo: { file: "veh-cyclo.glb", len: 2.6, yaw: Math.PI / 2, hw: 0.55, seat: 1.02, riderZ: -0.58, pass: [-0.12, 0.58],
    lamps: [[0, 0.55, 1.27]], tails: [[0, 0.85, -1.25]] },
};
const TRAFFIC_COLS = [0xc23b32, 0x1f5fa8, 0x222222, 0xe0e0e0, 0x2f8a55, 0x7a3fa0];   // traffic.js BODY_COLS, by plan index

/** a copy of the material whose saturated red paint is repainted in `hex` (keeps the texture's shading) */
const tintCache = new Map();
function tinted(mat, hex) {
  const key = mat.uuid + hex;
  if (tintCache.has(key)) return tintCache.get(key);
  const m = mat.clone(), col = new THREE.Color(hex);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTint = { value: col };
    sh.fragmentShader = "uniform vec3 uTint;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
        float red = smoothstep(0.3, 0.5, (mx - mn) / max(mx, 1e-3)) * step(max(c.g, c.b), c.r * 0.62);
        float lum = clamp(mx * 1.35, 0.0, 1.0);
        diffuseColor.rgb = mix(c, uTint * mix(0.55, 1.25, lum), red); }`);
  };
  m.customProgramCacheKey = () => "tint" + hex;
  tintCache.set(key, m);
  return m;
}

function normalizer(gl, S) {
  const src = gl.scene, box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const k = S.len / Math.max(size.x, size.z);
  src.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.userData.noCut = true; } });
  return (hex) => {
    const inner = src.clone(true);
    if (hex != null) inner.traverse((m) => { if (m.isMesh) m.material = tinted(m.material, hex); });
    inner.position.set(-ctr.x, -box.min.y, -ctr.z);
    const h = new THREE.Group(); h.add(inner); h.scale.setScalar(k); h.rotation.y = S.yaw;
    const o = new THREE.Group(); o.add(h); o.userData.vehModel = true;
    return o;
  };
}

export const VEH = { loaded: false, parked: 0 };
export async function loadVehicles() {
  const L = new GLTFLoader(), out = {};
  await Promise.all(Object.entries(SPEC).map(async ([type, S]) => {
    try {
      const gl = await L.loadAsync("../assets/models/" + S.file);
      const make = normalizer(gl, S);
      out[type] = { ...S, make: type === "bike" ? (ci) => make(TRAFFIC_COLS[ci % TRAFFIC_COLS.length] === 0xc23b32 ? null : TRAFFIC_COLS[ci % TRAFFIC_COLS.length]) : () => make(null), raw: make };
    } catch (e) { console.warn("vehicle model", S.file, e); }
  }));
  setVehicleModels(out);
  // parked street bikes: model front +x in the bike's own frame (PARKED matrices put the handlebars at +x)
  if (out.bike && PARKED.length) {
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);   // +z (vehicle front) -> +x
    for (const p of PARKED) {
      const hex = BIKE_COLS[p.col], o = out.bike.raw(hex === 0xd8342c ? null : hex);
      o.matrixAutoUpdate = false; o.matrix.copy(p.m).multiply(turn); scene.add(o); o.updateMatrixWorld(true);
      VEH.parked++;
    }
    PARKED_FB.visible = false;
  }
  VEH.loaded = true;
}
