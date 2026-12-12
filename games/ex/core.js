/* Core: renderer, scene, camera, sky, lights, water + shared helpers */
import * as THREE from "three";
import { Water } from "three/addons/objects/Water.js";
import { Sky } from "three/addons/objects/Sky.js";
export { THREE };

export const isTouch = matchMedia("(pointer: coarse)").matches;
export const LOW = isTouch || Math.min(window.innerWidth, window.innerHeight) < 600;
export const DEBUG = location.search.includes("debug");

/* ---------- math / noise ---------- */
export function rand(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
export const rnd = rand(42);
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.1 + 7, z * 2.1) * 0.3 + vnoise(x * 4.3, z * 4.3 + 3) * 0.15;
export function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export function segDist(x, z, pts) {   // distance from (x,z) to a polyline of {x,z}
  let best = Infinity, bt = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], abx = b.x - a.x, abz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz || 1)));
    const d = Math.hypot(x - a.x - abx * t, z - a.z - abz * t);
    if (d < best) { best = d; bt = i + t; }
  }
  return [best, bt];
}

/* ---------- renderer / scene ---------- */
export const canvas = document.getElementById("game");
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, LOW ? 1.25 : 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6;

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfe0ea, 110, 380);
export const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 2500);

export const sky = new Sky();
sky.scale.setScalar(2000);
Object.entries({ turbidity: 3, rayleigh: 1.4, mieCoefficient: 0.004, mieDirectionalG: 0.8 }).forEach(([k, v]) => (sky.material.uniforms[k].value = v));
scene.add(sky);
{
  const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene(), s2 = new Sky();
  s2.scale.setScalar(2000);
  Object.entries({ turbidity: 3, rayleigh: 1.4, mieCoefficient: 0.004, mieDirectionalG: 0.8 }).forEach(([k, v]) => (s2.material.uniforms[k].value = v));
  s2.material.uniforms.sunPosition.value.set(0.3, 0.8, -0.3);
  env.add(s2);
  scene.environment = pm.fromScene(env).texture;
  scene.environmentIntensity = 0.5;
}
export const hemi = new THREE.HemisphereLight(0xd8efff, 0x6e8f58, 0.9);
export const sun = new THREE.DirectionalLight(0xfff0d6, 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 260 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
export const moon = new THREE.DirectionalLight(0x9fb8ff, 0);
scene.add(hemi, sun, sun.target, moon, moon.target);

/* ---------- helpers ---------- */
export const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra });
export function add(parent, geo, material, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  parent.add(m);
  return m;
}
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
export const UP = new THREE.Vector3(0, 1, 0);
export function beamGeo(a, b, r, seg = 6) {
  const g = new THREE.CylinderGeometry(r, r * 1.05, a.distanceTo(b), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3().subVectors(b, a).normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}
export const softTex = canvasTex(64, 64, (g) => {
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
});
/** Billboard text/emoji label */
export function labelSprite(text, { size = 1, bg = "rgba(6,50,74,.85)", color = "#fff", font = 34 } = {}) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  g.font = `800 ${font}px Manrope, sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + 36;
  c.width = w; c.height = font + 26;
  g.font = `800 ${font}px Manrope, sans-serif`;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, c.height, c.height / 2); g.fill();
  g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set((w / c.height) * 0.45 * size, 0.45 * size, 1);
  s.renderOrder = 20;
  return s;
}
export function emojiSprite(icon, size = 1.2, bubble = true) {
  const c = document.createElement("canvas"); c.width = c.height = 96;
  const tex = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.setScalar(size); s.renderOrder = 15;
  s.userData.set = (ic) => {
    if (s.userData.icon === ic) return;
    s.userData.icon = ic;
    const g = c.getContext("2d"); g.clearRect(0, 0, 96, 96);
    if (ic) {
      if (bubble) {
        g.fillStyle = "rgba(255,255,255,.93)"; g.beginPath(); g.arc(48, 44, 38, 0, 7); g.fill();
        g.beginPath(); g.moveTo(40, 78); g.lineTo(48, 94); g.lineTo(58, 78); g.fill();
      }
      g.font = "46px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ic, 48, 46);
    }
    tex.needsUpdate = true; s.visible = !!ic;
  };
  s.userData.set(icon);
  return s;
}

/* ---------- water ---------- */
const waterNormals = (() => {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  const g = c.getContext("2d"), img = g.createImageData(N, N), waves = [];
  for (let i = 0; i < 40; i++) {
    const kx = Math.round((rnd() - 0.5) * 40), kz = Math.round((rnd() - 0.5) * 40);
    if (kx || kz) waves.push({ kx, kz, a: 1 / Math.hypot(kx, kz), p: rnd() * 6.283 });
  }
  const h = (u, v) => waves.reduce((s, w) => s + w.a * Math.sin(6.283 * (w.kx * u + w.kz * v) + w.p), 0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, e = 1 / N;
    const dx = (h(u + e, v) - h(u - e, v)) * 3, dz = (h(u, v + e) - h(u, v - e)) * 3;
    const len = Math.hypot(dx, dz, 1), i = (y * N + x) * 4;
    img.data[i] = (-dx / len * 0.5 + 0.5) * 255; img.data[i + 1] = (-dz / len * 0.5 + 0.5) * 255;
    img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
})();
export const water = new Water(new THREE.PlaneGeometry(2400, 2400), {
  textureWidth: LOW ? 256 : 512, textureHeight: LOW ? 256 : 512, waterNormals,
  sunDirection: new THREE.Vector3(0.3, 0.8, -0.3), sunColor: 0xfff2dd, waterColor: 0x0e7f93, distortionScale: 2.2, fog: true,
});
water.rotation.x = -Math.PI / 2;
water.position.y = 0;
water.material.uniforms.size.value = 3;
scene.add(water);

/* Cheap reflections: the mirror pass used to redraw the whole town (people, props, lamps…) a second time every
   frame — about 2/3 of the frame cost. Now it only reflects big things (terrain, sky, landmarks, islands) and
   instanced meshes (one draw call each), and on low quality it refreshes every other frame.
   Tag an object with userData.reflect = true / false to force it in or out. */
export const REFLECT = { every: 1, n: 0, hide: [], count: -1, age: 0 };
const _rb = new THREE.Box3(), _rs = new THREE.Vector3();
function classifyReflect() {
  REFLECT.hide.length = 0;
  for (const o of scene.children) {
    if (o === water || o.isLight || o.isCamera || o.userData.reflect === true) continue;
    let keep = o.userData.reflect !== false && (o.isInstancedMesh || o === sky);
    let light = false; o.traverse((c) => { if (c.isLight) light = true; });
    if (light) continue;   // hiding lights would change the light count and force shader recompiles
    if (!keep && o.userData.reflect !== false) {
      _rb.setFromObject(o).getSize(_rs);
      keep = Math.max(_rs.x, _rs.z) >= 10 || _rs.y >= 8;
    }
    if (!keep) REFLECT.hide.push(o);
  }
  REFLECT.count = scene.children.length; REFLECT.age = 0;
}
/* See-through circle: anything drawn in front of the player inside a soft screen-space circle around them is
   dithered away (roofs, walls, trees, cliffs). Works on merged buildings because it is per-pixel, not per-object.
   Shadows are untouched (the depth pass doesn't use this). Patched onto materials by seeThrough(). */
export const CUT = {
  uCutOn: { value: 0 }, uPlayerDist: { value: 0 }, uPlayerY: { value: 0 },
  uPScreen: { value: new THREE.Vector2(0.5, 0.5) }, uRes: { value: new THREE.Vector2(1, 1) }, uRad: { value: 0.21 },
};
const _cutDone = new WeakSet();
export function seeThrough(material) {
  if (!material || _cutDone.has(material) || !(material.isMeshStandardMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial)) return;
  _cutDone.add(material);
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    Object.assign(sh.uniforms, CUT);
    sh.vertexShader = "varying vec3 vCutW;\n" + sh.vertexShader.replace("#include <fog_vertex>", `#include <fog_vertex>
      {
        vec4 cw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
        #endif
        vCutW = (modelMatrix * cw).xyz;
      }`);
    sh.fragmentShader = `varying vec3 vCutW;
      uniform float uCutOn, uPlayerDist, uPlayerY, uRad; uniform vec2 uPScreen, uRes;
      ` + sh.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      if (uCutOn > 0.0 && vCutW.y > uPlayerY + 0.3 && distance(vCutW, cameraPosition) < uPlayerDist - 0.7) {
        vec2 d = (gl_FragCoord.xy / uRes - uPScreen) * vec2(uRes.x / uRes.y, 1.0);
        float a = smoothstep(uRad, uRad * 0.6, length(d)) * uCutOn;
        const float BY[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
        ivec2 q = ivec2(mod(gl_FragCoord.xy, 4.0));   // 4x4 ordered dither = soft see-through edge
        float bayer = (BY[q.x + q.y * 4] + 0.5) / 16.0;
        if (a * 0.92 > bayer) discard;
      }`);
  };
  material.customProgramCacheKey = () => prevKey + "|cut1";
  material.needsUpdate = true;
}

const _waterBefore = water.onBeforeRender;
const _vis = [];
water.onBeforeRender = function (...args) {
  if (++REFLECT.n % REFLECT.every) return;
  if (REFLECT.count !== scene.children.length || ++REFLECT.age > 600) classifyReflect();
  const H = REFLECT.hide;
  for (let i = 0; i < H.length; i++) { _vis[i] = H[i].visible; H[i].visible = false; }
  const cut = CUT.uCutOn.value; CUT.uCutOn.value = 0;   // the mirror camera sees the scene from below: no cut-out
  _waterBefore.apply(this, args);
  CUT.uCutOn.value = cut;
  for (let i = 0; i < H.length; i++) H[i].visible = _vis[i];
};

/* shared world registries */
export const colliders = [];   // {x, z, r, h?}  h = top height (can be jumped onto/over)
export const shadeSpots = [];  // [x, z, r]  trees / roofs giving shade
export const hotspots = [];    // interaction points, filled by world + game

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
