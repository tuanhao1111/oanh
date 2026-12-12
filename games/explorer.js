/* =========================================================
   Nha Trang Explorer 3D — v2 (Three.js)
   - Reflective sea, physical sky, shaded island with paths, gardens,
     fishing village, vendor carts, boats and seagulls
   - Jump (hop hedges/benches, dodge the monkey), bananas to distract it,
     passport stamps with a quick culture question, difficulty + stars
   - Minimap, interaction prompts, pause menu, synth sound (games/sfx.js)
   Placeholder low-poly models are built in code. Drop .glb files into
   assets/models/ with the names in MODEL_FILES and they are swapped in.
   ========================================================= */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Water } from "three/addons/objects/Water.js";
import { Sky } from "three/addons/objects/Sky.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const SFX = window.SFX || { play() {}, ambience() {}, toggle() { return true; }, setMuted() {}, muted: true };
const isTouch = matchMedia("(pointer: coarse)").matches;
const LOW = isTouch || Math.min(window.innerWidth, window.innerHeight) < 600;

const MODEL_DIR = "../assets/models/";
const MODEL_FILES = {
  player: "player.glb", monkey: "monkey.glb", ponagar: "ponagar.glb", buddha: "longson-buddha.glb",
  tramhuong: "tramhuong-tower.glb", palm: "palm.glb", boat: "basket-boat.glb",
};

/* ---------------- Game data ---------------- */
const ITEMS = [
  { id: "nonla", icon: "👒", name: "Conical hat · Nón lá", pos: [-10, 4], model: "item-nonla.glb",
    info: "The palm-leaf conical hat protects farmers and fishers from sun and rain — a symbol of Vietnamese everyday life." },
  { id: "tramhuong", icon: "🪵", name: "Agarwood · Trầm hương", pos: [28, 20], model: "item-tramhuong.glb",
    info: "Khánh Hòa is famous for agarwood, a rare fragrant resin used for incense. The beachfront Trầm Hương Tower honours it." },
  { id: "yensao", icon: "🪺", name: "Bird's nest · Yến sào", pos: [-36, 22], model: "item-yensao.glb",
    info: "Swiftlets build edible nests in island caves. Yến sào is Khánh Hòa's most precious specialty." },
  { id: "ngoctrai", icon: "🦪", name: "Pearl · Ngọc trai", pos: [-48, -6], model: "item-pearl.glb",
    info: "Pearl farms in the calm bays around Nha Trang produce beautiful pearls, a popular souvenir." },
  { id: "nem", icon: "🍢", name: "Nem nướng Ninh Hòa", pos: [42, -4], model: "item-nem.glb",
    info: "Grilled pork sausage from Ninh Hòa, wrapped in rice paper with herbs and a rich dipping sauce." },
];

const LANDMARKS = [
  { id: "longson", icon: "🪷", name: "Long Sơn Pagoda", pos: [-26, -12], trigger: 15,
    info: "Founded in 1886. A 24-metre white Buddha sits on Trại Thủy hill, looking over the whole city.",
    q: "The white Buddha of Long Sơn Pagoda sits on which hill?", o: ["Trại Thủy hill", "Cô Tiên mountain", "Hòn Chồng", "Chụt hill"], a: 0 },
  { id: "ponagar", icon: "🛕", name: "Po Nagar Cham Towers", pos: [24, -28], trigger: 14,
    info: "Built by the Cham from the 7th–12th centuries to honour the Mother Goddess Yang Ino Po Nagar. Still a living place of worship.",
    q: "Who built the Po Nagar towers?", o: ["The Cham people of Champa", "French colonists", "The Khmer Empire", "Chinese merchants"], a: 0 },
  { id: "tramhuong", icon: "🗼", name: "Trầm Hương Tower", pos: [14, 30], trigger: 8,
    info: "The agarwood-shaped tower on Trần Phú beach is a meeting point and a symbol of modern Nha Trang.",
    q: "Trầm Hương Tower is named after which local treasure?", o: ["Agarwood (trầm hương)", "Pearls", "Bird's nest", "Coffee beans"], a: 0 },
];

const DIFFS = {
  easy:   { label: "Easy",   speed: 5.4, speedMax: 7.8, distract: 6.5, cooldown: 6,   par: 240, earlyWake: 0 },
  normal: { label: "Normal", speed: 6.6, speedMax: 9.4, distract: 4.5, cooldown: 4.5, par: 180, earlyWake: 0 },
  hard:   { label: "Hard",   speed: 7.5, speedMax: 10.8, distract: 3,  cooldown: 3,   par: 150, earlyWake: 8 },
};

const ISLAND_R = 57;
const START = new THREE.Vector3(2, 0, 41);
const MONKEY_HOME = new THREE.Vector3(-44, 0, 6);
const BANANA_SPOTS = [[-4, 22], [36, 30], [-40, -14], [10, -36], [40, -20], [-18, 40]];
const PATHS = [
  [[0, 52], [2, 42], [8, 35], [14, 34.5]],                       // beach → Trầm Hương plaza
  [[2, 42], [-6, 30], [-16, 18], [-24, 6], [-26, 0.5]],           // → Long Sơn stairs
  [[14, 34.5], [26, 25], [32, 8], [28, -5], [24, -10], [24, -19]],// → Po Nagar mandapa
  [[-24, 6], [-8, -2], [8, -6], [24, -10]],                      // Long Sơn ↔ Po Nagar
  [[-16, 18], [-30, 18], [-44, 12]],                             // → Hòn Chồng
  [[-24, 6], [-38, -4], [-40, -22], [-34, -34]],                 // → fishing village
];
const HEDGES = [[[-4, 13], [8, 19]], [[36, -11], [45, -13]], [[-15, -25], [-5, -31]], [[34, 27], [41, 19]]];
const BENCHES = [[5, 45, 0.3], [-11, 25, 0.9], [21, 30, 2.4], [0, -7, 1.4], [-30, 15, 0]];

/* ---------------- Renderer / scene ---------------- */
const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, LOW ? 1.25 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;

const scene = new THREE.Scene();
const FOG = new THREE.Color(0xbfe0ea);
scene.fog = new THREE.Fog(FOG, 90, 300);
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 2000);

/* Sky + image-based light from it */
const SUN_DIR = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(52), THREE.MathUtils.degToRad(150));
const sky = new Sky();
sky.scale.setScalar(1500);
Object.assign(sky.material.uniforms, {});
sky.material.uniforms.turbidity.value = 3;
sky.material.uniforms.rayleigh.value = 1.4;
sky.material.uniforms.mieCoefficient.value = 0.004;
sky.material.uniforms.mieDirectionalG.value = 0.8;
sky.material.uniforms.sunPosition.value.copy(SUN_DIR);
scene.add(sky);
{
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const s2 = new Sky(); s2.scale.setScalar(1500);
  for (const k of ["turbidity", "rayleigh", "mieCoefficient", "mieDirectionalG"]) s2.material.uniforms[k].value = sky.material.uniforms[k].value;
  s2.material.uniforms.sunPosition.value.copy(SUN_DIR);
  envScene.add(s2);
  scene.environment = pm.fromScene(envScene).texture;
  scene.environmentIntensity = 0.55;
}
scene.add(new THREE.HemisphereLight(0xd8efff, 0x6e8f58, 0.9));
const sun = new THREE.DirectionalLight(0xfff0d6, 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 200 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

/* ---------------- Helpers ---------------- */
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra });
function add(parent, geo, material, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  parent.add(m);
  return m;
}
const colliders = []; // {x, z, r, h?} — h: the player can jump over it
function rand(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const rnd = rand(42);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const UP = new THREE.Vector3(0, 1, 0);
function beamGeo(a, b, r, seg = 6) {
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3().subVectors(b, a).normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}
const softTex = canvasTex(64, 64, (g) => {
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
});

/** Entity = holder group + placeholder child; swapModel() replaces the placeholder with a GLB */
function makeHolder(x = 0, z = 0) {
  const holder = new THREE.Group();
  const ph = new THREE.Group();
  holder.add(ph);
  holder.position.set(x, 0, z);
  holder.userData.ph = ph;
  scene.add(holder);
  return holder;
}

/* ---------------- GLB loading (optional custom models) ---------------- */
const loader = new GLTFLoader();
const gltfCache = {};
const mixers = [];
function loadGLB(file) {
  if (!gltfCache[file]) {
    gltfCache[file] = fetch(MODEL_DIR + file, { method: "HEAD" })
      .then((r) => (r.ok ? loader.loadAsync(MODEL_DIR + file) : null))
      .catch(() => null);
  }
  return gltfCache[file];
}
async function swapModel(holder, file, height, { clone = false, rotateY = 0 } = {}) {
  const gltf = await loadGLB(file);
  if (!gltf) return false;
  const model = clone ? gltf.scene.clone(true) : gltf.scene;
  model.rotation.y = rotateY;
  const box = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(height / (box.getSize(new THREE.Vector3()).y || 1));
  box.setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  model.position.set(-c.x, -box.min.y, -c.z);
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  holder.userData.ph.visible = false;
  holder.add(model);
  holder.userData.custom = true;
  if (!clone && gltf.animations.length) {
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    gltf.animations.forEach((clip) => (actions[clip.name.toLowerCase()] = mixer.clipAction(clip)));
    holder.userData.mixer = mixer;
    holder.userData.actions = actions;
    mixers.push(mixer);
    playAnim(holder, "idle");
  }
  return true;
}
function playAnim(holder, want) {
  const { actions } = holder.userData;
  if (!actions || holder.userData.anim === want) return;
  const keys = Object.keys(actions);
  const k = keys.find((n) => n.includes(want)) || (want === "run" ? keys.find((n) => n.includes("walk")) : null) ||
    (want === "walk" ? keys.find((n) => n.includes("run")) : null) || keys[0];
  const next = actions[k], prev = holder.userData.current;
  holder.userData.anim = want;
  if (next === prev) return;
  next.reset().fadeIn(0.2).play();
  if (prev) prev.fadeOut(0.2);
  holder.userData.current = next;
}

/* ---------------- Paths (smoothed) ---------------- */
const pathPts = PATHS.map((p) => new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal").getSpacedPoints(Math.max(8, p.length * 10)));
function distToPaths(x, z) {
  let best = Infinity;
  for (const pts of pathPts) for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], abx = b.x - a.x, abz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz || 1)));
    best = Math.min(best, Math.hypot(x - a.x - abx * t, z - a.z - abz * t));
  }
  return best;
}

/* ---------------- World: sea ---------------- */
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
const water = new Water(new THREE.PlaneGeometry(1600, 1600), {
  textureWidth: LOW ? 256 : 512, textureHeight: LOW ? 256 : 512, waterNormals,
  sunDirection: SUN_DIR.clone(), sunColor: 0xfff2dd, waterColor: 0x0e7f93, distortionScale: 2.2, fog: true,
});
water.rotation.x = -Math.PI / 2;
water.position.y = -0.45;
water.material.uniforms.size.value = 3;
scene.add(water);

/* ---------------- World: island ground ---------------- */
function groundShape(x, z) {   // visual height (gameplay stays on y = 0 inside ISLAND_R)
  const r = Math.hypot(x, z);
  const n = vnoise(x * 0.12, z * 0.12);
  if (r < 46) return (n - 0.5) * 0.12;
  if (r < 57.5) return -0.06 - (r - 46) * 0.012;
  return -0.2 - (r - 57.5) * 0.3;
}
{
  const geo = new THREE.RingGeometry(0, 78, 160, LOW ? 50 : 80);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cols = [], c = new THREE.Color();
  const grassA = new THREE.Color(0x7fb45a), grassB = new THREE.Color(0x9cc76a), grassC = new THREE.Color(0x5f9a48);
  const sand = new THREE.Color(0xe8d2a2), wet = new THREE.Color(0xc2a878), deep = new THREE.Color(0x6aa7a0);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z);
    pos.setY(i, groundShape(x, z));
    const n = vnoise(x * 0.08, z * 0.08), n2 = vnoise(x * 0.3 + 5, z * 0.3);
    const edge = 44 + (n - 0.5) * 4;
    c.copy(grassA).lerp(grassB, n).lerp(grassC, smooth(0.55, 0.9, n2) * 0.6);
    c.lerp(sand, smooth(edge - 1, edge + 1.5, r));
    c.lerp(wet, smooth(55.5, 57.5, r));
    c.lerp(deep, smooth(58.5, 66, r));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const ground = add(scene, geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 0, 0, 0, { cast: false });
  ground.receiveShadow = true;

  // surf foam ring at the shoreline
  const foamTex = canvasTex(512, 32, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * w, y = h * 0.5 + (rnd() - 0.5) * h * 0.6, r = 2 + rnd() * 7;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, "rgba(255,255,255,.85)"); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  });
  foamTex.repeat.set(8, 1);
  const foam = new THREE.Mesh(new THREE.RingGeometry(57.2, 60.5, 160, 1), new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.7, depthWrite: false, fog: true }));
  // map the ring's u along the circumference
  const fp = foam.geometry.attributes.position, fu = foam.geometry.attributes.uv;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i); fu.setXY(i, (Math.atan2(y, x) / (Math.PI * 2) + 0.5), (Math.hypot(x, y) - 57.2) / 3.3); }
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = -0.38;
  scene.add(foam);
  scene.userData.foam = foam;
}

/* Stone-tile paths */
{
  const tex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = "#cdbb98"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -21 : 0; x < w; x += 42) {
      const s = 0.85 + rnd() * 0.25;
      g.fillStyle = `rgb(${Math.round(226 * s)},${Math.round(212 * s)},${Math.round(184 * s)})`;
      g.fillRect(x + 2, y + 2, 38, 28);
    }
    g.fillStyle = "rgba(120,96,60,.35)"; g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
  });
  const P = [], U = [], I = [];
  for (const pts of pathPts) {
    const base = P.length / 3;
    let v = 0;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
      if (i) v += p.distanceTo(pts[i - 1]);
      for (const s of [-1, 1]) {
        const x = p.x - (tz / l) * s * 1.7, z = p.z + (tx / l) * s * 1.7;
        P.push(x, Math.max(0.03, groundShape(x, z) + 0.04), z); U.push(s < 0 ? 0 : 1, v / 4);
      }
    });
    for (let i = 0; i < pts.length - 1; i++) { const A = base + i * 2; I.push(A, A + 1, A + 2, A + 1, A + 3, A + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = add(scene, g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0, 0, { cast: false });
  m.receiveShadow = true;
}

/* ---------------- Distant islands, clouds, boats, seagulls ---------------- */
{
  const islandGeo = (r, h, seed) => {
    const g = new THREE.ConeGeometry(r, h, 18, 6);
    const p = g.attributes.position, rr = rand(seed);
    const bumps = Array.from({ length: 5 }, () => rr() * 6.28);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      const k = 1 + bumps.reduce((s, b, j) => s + Math.sin(a * (j + 2) + b) * 0.06, 0);
      p.setXYZ(i, x * k, y * (0.85 + 0.25 * Math.sin(a * 3 + bumps[0])), z * k);
    }
    g.computeVertexNormals();
    return g;
  };
  const green = mat(0x4f8a52), sandM = mat(0xe8d3a5);
  [[-150, -130, 34, 26], [130, -170, 46, 34], [190, 40, 28, 18], [-190, 70, 26, 16], [40, 210, 34, 14], [-60, -230, 52, 40]].forEach(([x, z, r, h], i) => {
    add(scene, islandGeo(r, h, 7 + i), green, x, h / 2 - 1.5, z, { cast: false, receive: false }).scale.z = 0.7;
    add(scene, new THREE.CylinderGeometry(r * 1.02, r * 1.08, 1, 24), sandM, x, -0.3, z, { cast: false, receive: false }).scale.z = 0.7;
  });
}
const clouds = [];
{
  const ctex = canvasTex(256, 128, (g, w) => {
    for (let i = 0; i < 22; i++) {
      const x = 40 + rnd() * 176, y = 52 + rnd() * 36, r = 18 + rnd() * 30;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, "rgba(255,255,255,.7)"); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    void w;
  });
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex, transparent: true, depthWrite: false, fog: false, opacity: 0.9 }));
    const a = rnd() * 6.28, r = 220 + rnd() * 360;
    s.position.set(Math.cos(a) * r, 70 + rnd() * 70, Math.sin(a) * r);
    const sc = 120 + rnd() * 160; s.scale.set(sc, sc * 0.42, 1);
    s.userData.speed = 1.5 + rnd() * 2;
    scene.add(s); clouds.push(s);
  }
}
const boats = [];
{
  const hullBlue = mat(0x2b6fa8), hullRed = mat(0xc8463a), wood = mat(0x7a5530), white = mat(0xf2efe6), basket = mat(0x6e4f2c, { side: THREE.DoubleSide });
  const fishing = (x, z, rot) => {
    const g = new THREE.Group();
    add(g, new THREE.BoxGeometry(2.4, 0.9, 7), hullBlue, 0, 0.2, 0);
    const bow = add(g, new THREE.ConeGeometry(1.2, 2.2, 4), hullBlue, 0, 0.2, 4.4); bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1, 1, 0.55);
    add(g, new THREE.BoxGeometry(2.5, 0.2, 7.1), hullRed, 0, 0.6, 0);
    add(g, new THREE.BoxGeometry(1.8, 1.4, 2), white, 0, 1.3, -1.6);
    add(g, new THREE.CylinderGeometry(0.06, 0.06, 4, 5), wood, 0, 2.6, 1.2);
    const flag = add(g, new THREE.PlaneGeometry(0.9, 0.6), mat(0xd8342c, { side: THREE.DoubleSide }), 0.45, 4.3, 1.2);
    flag.userData.flag = true;
    g.position.set(x, -0.3, z); g.rotation.y = rot; g.userData.phase = rnd() * 6;
    scene.add(g); boats.push(g);
  };
  fishing(-74, -30, 0.7); fishing(70, -46, -1.2); fishing(20, -78, 2.2); fishing(-30, 76, 0.3);
  for (let i = 0; i < 6; i++) {   // basket boats (thúng chai) near the village beach & offshore
    const a = Math.PI * 1.05 + i * 0.14, r = i < 3 ? 56 : 64;
    const b = makeHolder(Math.cos(a) * r, Math.sin(a) * r);
    const bowl = add(b.userData.ph, new THREE.SphereGeometry(1.2, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), basket, 0, 0.75, 0);
    bowl.scale.y = 0.6;
    add(b.userData.ph, new THREE.TorusGeometry(1.2, 0.07, 5, 18), wood, 0, 0.75, 0).rotation.x = Math.PI / 2;
    add(b.userData.ph, new THREE.CylinderGeometry(0.04, 0.04, 2.4, 4), wood, 0.6, 1, 0).rotation.z = 0.9;
    b.position.y = i < 3 ? 0 : -0.55;
    b.userData.phase = rnd() * 6; b.userData.float = i >= 3;
    boats.push(b);
    swapModel(b, MODEL_FILES.boat, 1, { clone: true });
  }
}
const gulls = new THREE.Group();
{
  const m = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, side: THREE.DoubleSide, roughness: 0.8 });
  const wing = new THREE.PlaneGeometry(1.2, 0.35).translate(0.6, 0, 0);
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Group(), l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m);
    l.rotation.x = r.rotation.x = -Math.PI / 2; r.scale.x = -1;
    b.add(l, r, new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.4, 3, 6).rotateX(Math.PI / 2), m));
    b.userData = { l, r, rad: 20 + rnd() * 45, sp: 0.15 + rnd() * 0.15, ph: rnd() * 6, y: 16 + rnd() * 10 };
    gulls.add(b);
  }
  scene.add(gulls);
}

/* ---------------- Landmarks ---------------- */
const brickTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = "#6e3520"; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 16; r++) for (let c = -1; c < 5; c++) {
    const s = 0.8 + rnd() * 0.35;
    g.fillStyle = `rgb(${Math.round(176 * s)},${Math.round(88 * s)},${Math.round(54 * s)})`;
    g.fillRect(c * 32 + (r % 2) * 16 + 1, r * 8 + 1, 30, 6);
  }
});
brickTex.repeat.set(1.5, 1.5);
const brick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.92 });
const brickDark = new THREE.MeshStandardMaterial({ map: brickTex, color: 0xa07a6a, roughness: 0.95 });
const stoneM = mat(0xd9cfbd), whiteStone = mat(0xf6f4ee, { roughness: 0.55 }), roofRed = mat(0xb8432b), woodM = mat(0x7a5530);

/* ---- Long Sơn: grassy hill, stairway, white Buddha, pagoda hall, bell tower ---- */
{
  const [lx, lz] = LANDMARKS[0].pos;
  const prof = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(10.8 - 3.6 * Math.pow(t, 1.6) - 0.3 * t, 3.4 * Math.sin(t * Math.PI / 2))); }
  prof.push(new THREE.Vector2(0, 3.4));
  add(scene, new THREE.LatheGeometry(prof, 32), mat(0x6eaa58), lx, -0.05, lz);
  add(scene, new THREE.CylinderGeometry(6.4, 6.6, 0.3, 32), stoneM, lx, 3.45, lz);
  // stairway with balustrades down the south face
  for (let i = 0; i < 9; i++) add(scene, new THREE.BoxGeometry(3.2, 0.38 * (i + 1), 0.62), stoneM, lx, 0.19 * (i + 1), lz + 11 - i * 0.62);
  for (const s of [-1, 1]) {
    const rail = add(scene, new THREE.BoxGeometry(0.35, 0.6, 6.2), mat(0xe6dccb), lx + s * 1.8, 2.1, lz + 8.4);
    rail.rotation.x = -0.52;
  }
  colliders.push({ x: lx, z: lz, r: 10.4 });

  const buddha = makeHolder(lx, lz);
  buddha.position.y = 3.6;
  const ph = buddha.userData.ph;
  add(ph, new THREE.CylinderGeometry(3, 3.4, 1.2, 16), mat(0xf1d9d2), 0, 0.6, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const petal = add(ph, new THREE.ConeGeometry(0.9, 1.8, 4), mat(0xf4c6c6), Math.cos(a) * 3, 1.1, Math.sin(a) * 3);
    petal.rotation.z = Math.cos(a) * -0.5; petal.rotation.x = Math.sin(a) * 0.5;
  }
  add(ph, new THREE.CylinderGeometry(2.6, 2.8, 1.4, 16), whiteStone, 0, 1.9, 0.2).scale.z = 0.8;
  add(ph, new THREE.SphereGeometry(2, 16, 12), whiteStone, 0, 4.2, 0).scale.set(1, 1.35, 0.85);
  add(ph, new THREE.SphereGeometry(1.05, 16, 12), whiteStone, 0, 7.3, 0);
  add(ph, new THREE.SphereGeometry(0.45, 10, 8), whiteStone, 0, 8.35, 0);
  add(ph, new THREE.TorusGeometry(1.6, 0.12, 6, 24), mat(0xffe3a6, { emissive: 0x664400 }), 0, 7.4, -0.5);
  swapModel(buddha, MODEL_FILES.buddha, 9.5);

  // pagoda hall with a two-tier curved roof
  const hall = new THREE.Group();
  add(hall, new THREE.BoxGeometry(7, 3, 5), mat(0xf3e6c8), 0, 1.5, 0);
  for (let i = -1; i <= 1; i++) add(hall, new THREE.CylinderGeometry(0.2, 0.2, 3, 8), roofRed, i * 2.4, 1.5, 2.7);
  const r1 = add(hall, new THREE.ConeGeometry(5.8, 1.8, 4), roofRed, 0, 3.9, 0); r1.rotation.y = Math.PI / 4; r1.scale.z = 0.75;
  add(hall, new THREE.BoxGeometry(3.6, 1, 2.6), mat(0xf3e6c8), 0, 4.8, 0);
  const r2 = add(hall, new THREE.ConeGeometry(3.6, 1.4, 4), roofRed, 0, 5.9, 0); r2.rotation.y = Math.PI / 4; r2.scale.z = 0.75;
  add(hall, new THREE.BoxGeometry(1.4, 2, 0.2), mat(0x7a3219), 0, 1, 2.55);
  hall.position.set(lx + 17, 0, lz + 4);
  scene.add(hall);
  colliders.push({ x: lx + 17, z: lz + 4, r: 4.3 });
}

/* ---- Po Nagar: laterite platform, three brick towers, mandapa columns ---- */
{
  const [px, pz] = LANDMARKS[1].pos;
  add(scene, new THREE.BoxGeometry(20, 1, 13), mat(0x8c5a3f), px, 0.5, pz);
  add(scene, new THREE.BoxGeometry(21, 0.3, 14), mat(0x7a4a33), px, 0.15, pz);
  for (let i = 0; i < 3; i++) add(scene, new THREE.BoxGeometry(4, 0.33 * (i + 1), 0.6), mat(0x8c5a3f), px, 0.165 * (i + 1), pz + 7.9 - i * 0.6);
  colliders.push({ x: px - 5, z: pz, r: 7.5 }, { x: px + 5, z: pz, r: 7.5 });
  const towers = makeHolder(px, pz);
  towers.position.y = 1;
  const ph = towers.userData.ph;
  function chamTower(x, z, s) {
    const t = new THREE.Group();
    add(t, new THREE.BoxGeometry(5, 6, 5), brick, 0, 3, 0);
    for (const [cx, cz] of [[-2.55, 0], [2.55, 0], [0, -2.55], [0, 2.55]]) add(t, new THREE.BoxGeometry(cx ? 0.3 : 1.2, 5.6, cz ? 0.3 : 1.2), brickDark, cx, 2.8, cz);   // pilasters
    add(t, new THREE.BoxGeometry(5.7, 0.5, 5.7), brickDark, 0, 6.2, 0);
    add(t, new THREE.BoxGeometry(4, 2.4, 4), brick, 0, 7.6, 0);
    add(t, new THREE.BoxGeometry(4.5, 0.4, 4.5), brickDark, 0, 8.9, 0);
    add(t, new THREE.BoxGeometry(3, 1.8, 3), brick, 0, 9.9, 0);
    const top = add(t, new THREE.ConeGeometry(2.1, 2.8, 4), brick, 0, 12.2, 0); top.rotation.y = Math.PI / 4;
    add(t, new THREE.BoxGeometry(1.5, 2.8, 0.4), mat(0x2d140b), 0, 1.4, 2.5);
    add(t, new THREE.ConeGeometry(1.1, 1, 4), brickDark, 0, 3.2, 2.6).rotation.y = Math.PI / 4;   // arch over the door
    for (const [cx, cz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      add(t, new THREE.ConeGeometry(0.5, 1.2, 4), brickDark, cx, 6.9, cz).rotation.y = Math.PI / 4;
      add(t, new THREE.ConeGeometry(0.35, 0.9, 4), brickDark, cx * 0.75, 9.5, cz * 0.75).rotation.y = Math.PI / 4;
    }
    t.position.set(x, 0, z); t.scale.setScalar(s); ph.add(t);
  }
  chamTower(0, -1.5, 1.1); chamTower(-6.5, 0, 0.7); chamTower(6.5, 0, 0.75);
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
    add(scene, new THREE.CylinderGeometry(0.42, 0.5, 4, 8), brick, px + side * 2.5, 2, pz + 9 + i * 2.6);
    add(scene, new THREE.BoxGeometry(1.2, 0.4, 1.2), brickDark, px + side * 2.5, 0.2, pz + 9 + i * 2.6);
    colliders.push({ x: px + side * 2.5, z: pz + 9 + i * 2.6, r: 0.6 });
  }
  // incense burner at the gate
  add(scene, new THREE.CylinderGeometry(0.6, 0.45, 0.8, 10), mat(0x9a7a3a, { metalness: 0.5, roughness: 0.4 }), px, 0.4, pz + 19.5);
  colliders.push({ x: px, z: pz + 19.5, r: 0.7, h: 0.8 });
  swapModel(towers, MODEL_FILES.ponagar, 14);
}

/* ---- Trầm Hương: tiled plaza, fountain ring, tower (glowing bud) ---- */
{
  const [tx, tz] = LANDMARKS[2].pos;
  const plazaTex = canvasTex(256, 256, (g, w) => {
    g.fillStyle = "#e3d6bb"; g.fillRect(0, 0, w, w);
    g.strokeStyle = "rgba(150,120,80,.35)"; g.lineWidth = 3;
    for (let r = 20; r < 128; r += 22) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
    for (let a = 0; a < 16; a++) { g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a / 16 * 6.28) * 128, 128 + Math.sin(a / 16 * 6.28) * 128); g.stroke(); }
  });
  add(scene, new THREE.CylinderGeometry(7.5, 7.6, 0.1, 40), new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.85 }), tx, 0.05, tz, { cast: false });
  add(scene, new THREE.TorusGeometry(4.2, 0.3, 6, 40), stoneM, tx, 0.3, tz).rotation.x = Math.PI / 2;
  const pool = add(scene, new THREE.RingGeometry(3.1, 4, 40), new THREE.MeshStandardMaterial({ color: 0x4cc7dc, roughness: 0.1, metalness: 0.2 }), tx, 0.32, tz, { cast: false });
  pool.rotation.x = -Math.PI / 2;
  const tower = makeHolder(tx, tz);
  const ph = tower.userData.ph;
  add(ph, new THREE.CylinderGeometry(2.6, 3, 0.8, 12), mat(0xcfc3a8), 0, 0.4, 0);
  add(ph, new THREE.CylinderGeometry(1.2, 2, 9, 10), mat(0xe9dcc2), 0, 5.2, 0);
  for (let i = 0; i < 4; i++) add(ph, new THREE.TorusGeometry(1.75 - i * 0.14, 0.08, 5, 20), mat(0xb08a5a), 0, 2 + i * 2, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = add(ph, new THREE.ConeGeometry(0.9, 3.6, 5), mat(0x8b5a3c), Math.cos(a) * 1.4, 11, Math.sin(a) * 1.4);
    petal.rotation.z = -Math.cos(a) * 0.45; petal.rotation.x = Math.sin(a) * 0.45;
  }
  add(ph, new THREE.SphereGeometry(0.9, 12, 10), mat(0xffc35a, { emissive: 0xaa6a10, emissiveIntensity: 0.8 }), 0, 11.5, 0);
  colliders.push({ x: tx, z: tz, r: 3 });
  swapModel(tower, MODEL_FILES.tramhuong, 12.5);
}

/* ---- Hòn Chồng granite boulders (small ones can be hopped) ---- */
{
  const rockM = mat(0x948c80);
  [[-47, 28, 3], [-43, 32, 2.2], [-50, 22, 2.4], [-41, 27, 1.6], [-47, 28, 1.8, 4.6], [-52, 31, 1.2], [-38, 33, 1]].forEach(([x, z, r, y]) => {
    const rock = add(scene, new THREE.DodecahedronGeometry(r, 1), rockM, x, y ?? r * 0.55, z);
    rock.rotation.set(rnd(), rnd(), rnd());
    rock.scale.y = 0.8;
    if (y === undefined) colliders.push(r < 1.4 ? { x, z, r: r * 0.9, h: r * 1.05 } : { x, z, r: r * 0.92 });
  });
}

/* ---- Fishing village: stilt huts with thatched roofs, fish racks, nets ---- */
{
  const thatch = mat(0xc9a465), wall = mat(0xb08a5e), stilt = mat(0x6b4a2a), net = mat(0x4c6f7a, { side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
  [[-31, -44, 0.6], [-43, -32, 0.9], [-21, -49, 0.35]].forEach(([x, z, rot]) => {
    const g = new THREE.Group();
    for (const [sx, sz] of [[-1.6, -1.4], [1.6, -1.4], [-1.6, 1.4], [1.6, 1.4]]) add(g, new THREE.CylinderGeometry(0.12, 0.12, 1.2, 5), stilt, sx, 0.6, sz);
    add(g, new THREE.BoxGeometry(4, 0.2, 3.6), stilt, 0, 1.2, 0);
    add(g, new THREE.BoxGeometry(3.6, 2, 3.2), wall, 0, 2.3, 0);
    add(g, new THREE.BoxGeometry(0.9, 1.4, 0.1), mat(0x3b2614), 0, 2, 1.65);
    const roof = add(g, new THREE.ConeGeometry(3.6, 2, 4), thatch, 0, 4.3, 0); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.9;
    g.position.set(x, 0, z); g.rotation.y = rot;
    scene.add(g);
    colliders.push({ x, z, r: 3 });
  });
  // fish drying rack + hanging net
  const rack = new THREE.Group();
  for (const s of [-1.5, 1.5]) add(rack, new THREE.CylinderGeometry(0.07, 0.07, 1.4, 4), stilt, s, 0.7, 0);
  add(rack, new THREE.BoxGeometry(3.4, 0.08, 1.4), mat(0xa58a5a), 0, 1.35, 0);
  for (let i = 0; i < 8; i++) add(rack, new THREE.BoxGeometry(0.25, 0.06, 0.7), mat(0xc9c2b0, { metalness: 0.3 }), -1.3 + i * 0.37, 1.42, 0);
  rack.position.set(-36, 0, -40); rack.rotation.y = 0.5; scene.add(rack);
  colliders.push({ x: -36, z: -40, r: 1.4, h: 1.45 });
  const netM = add(scene, new THREE.PlaneGeometry(3, 1.6, 6, 3), net, -27, 1, -38); netM.rotation.y = 0.9;
  for (const s of [-1.5, 1.5]) add(scene, new THREE.CylinderGeometry(0.06, 0.06, 2, 4), stilt, -27 + Math.cos(0.9) * s, 1, -38 - Math.sin(0.9) * s);
}

/* ---- Vendor carts (xe đẩy) with striped umbrellas ---- */
{
  const stripes = canvasTex(64, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#ffffff" : "#e2463a"; g.fillRect(i * 8, 0, 8, 64); } });
  const umbM = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.7, side: THREE.DoubleSide });
  [[-6, 39, 0.4, 0x2f8fb5], [36, 13, -1.1, 0xf2b52e]].forEach(([x, z, rot, col]) => {
    const g = new THREE.Group();
    add(g, new THREE.BoxGeometry(2.2, 1, 1.2), mat(col), 0, 0.9, 0);
    add(g, new THREE.BoxGeometry(2.1, 0.5, 1.1), mat(0xe8f4f7, { transparent: true, opacity: 0.5, roughness: 0.1 }), 0, 1.65, 0);
    for (const s of [-0.8, 0.8]) add(g, new THREE.TorusGeometry(0.35, 0.08, 6, 14), mat(0x333333), s, 0.35, 0.62);
    add(g, new THREE.CylinderGeometry(0.04, 0.04, 2.6, 4), mat(0xdddddd), 0, 2.2, 0);
    add(g, new THREE.ConeGeometry(1.8, 0.7, 8, 1, true), umbM, 0, 3.4, 0);
    g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    colliders.push({ x, z, r: 1.5 });
  });
}

/* ---- Hedges & benches you can jump over (the monkey must go around) ---- */
{
  const hedgeM = mat(0x4f8f3e), flowerCols = [0xff6f91, 0xffd166, 0xffffff, 0xc77dff];
  for (const [[x0, z0], [x1, z1]] of HEDGES) {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
    const h = add(scene, new THREE.BoxGeometry(1.1, 1, len, 1, 1, Math.ceil(len)), hedgeM, (x0 + x1) / 2, 0.5, (z0 + z1) / 2);
    h.rotation.y = ang;
    const p = h.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (hash(p.getZ(i), p.getX(i)) - 0.5) * 0.25);
    h.geometry.computeVertexNormals();
    for (let s = 0; s <= len; s += 1) {
      const x = x0 + ((x1 - x0) * s) / len, z = z0 + ((z1 - z0) * s) / len;
      colliders.push({ x, z, r: 0.75, h: 1.05 });
      if (rnd() < 0.6) add(scene, new THREE.IcosahedronGeometry(0.13, 0), mat(flowerCols[Math.floor(rnd() * 4)]), x + (rnd() - 0.5) * 0.6, 1.05, z + (rnd() - 0.5) * 0.6, { cast: false });
    }
  }
  for (const [x, z, rot] of BENCHES) {
    const g = new THREE.Group();
    add(g, new THREE.BoxGeometry(2.4, 0.12, 0.7), woodM, 0, 0.55, 0);
    add(g, new THREE.BoxGeometry(2.4, 0.5, 0.1), woodM, 0, 0.85, -0.32);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.1, 0.55, 0.6), mat(0x3d4247), s * 1.05, 0.27, 0);
    g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    colliders.push({ x: x + Math.cos(rot) * 0.6, z: z - Math.sin(rot) * 0.6, r: 0.6, h: 0.95 }, { x: x - Math.cos(rot) * 0.6, z: z + Math.sin(rot) * 0.6, r: 0.6, h: 0.95 });
  }
}

/* ---- Street lamps along the paths ---- */
const lampSpots = [];
{
  for (const pts of pathPts) for (let i = 4; i < pts.length - 2; i += 10) {
    const a = pts[i - 1], b = pts[i + 1], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz);
    const x = pts[i].x - (tz / l) * 2.4, z = pts[i].z + (tx / l) * 2.4;
    if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1) || Math.hypot(x, z) > 50) continue;
    lampSpots.push([x, z]);
    colliders.push({ x, z, r: 0.3 });
  }
  const geos = [];
  lampSpots.forEach(([x, z]) => {
    geos.push(new THREE.CylinderGeometry(0.07, 0.11, 3.2, 6).translate(x, 1.6, z));
    geos.push(new THREE.CylinderGeometry(0.22, 0.12, 0.3, 6).translate(x, 3.3, z));
  });
  if (geos.length) add(scene, mergeGeometries(geos), mat(0x2f3a40, { metalness: 0.5 }), 0, 0, 0);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffd27a, emissiveIntensity: 1.2 }), lampSpots.length);
  lampSpots.forEach(([x, z], i) => bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 3.15, z)));
  scene.add(bulbs);
}

/* ---- Palms (curved trunks, textured fronds) ---- */
const frondTex = canvasTex(64, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = "#5f7d32"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  for (let y = 6; y < h - 4; y += 6) {
    const len = (w / 2 - 2) * Math.sin((y / h) * Math.PI) + 4;
    g.strokeStyle = ["#3e8a33", "#56a040", "#367a2c"][y % 3]; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 - len, y + 10); g.stroke();
    g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + len, y + 10); g.stroke();
  }
});
const frondGeo = (() => {
  const g = new THREE.PlaneGeometry(1.8, 4.6, 1, 5).translate(0, 2.3, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, -0.07 * y * y); }
  g.computeVertexNormals();
  return g;
})();
const frondMat = new THREE.MeshStandardMaterial({ map: frondTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
const trunkMat = mat(0x8a6a45), coconutMat = mat(0x6b4a2a);
function buildPalm(ph, h) {
  const seg = 6, lean = 0.5 + rnd() * 0.6;
  let x = 0;
  for (let i = 0; i < seg; i++) {
    const nx = lean * Math.pow((i + 1) / seg, 2);
    const a = new THREE.Vector3(x, (i * h) / seg, 0), b = new THREE.Vector3(nx, ((i + 1) * h) / seg, 0);
    const m = add(ph, beamGeo(a, b, 0.34 - i * 0.03, 7), trunkMat);
    m.userData.trunk = true;
    x = nx;
  }
  const crown = new THREE.Group();
  crown.position.set(x, h, 0);
  for (let i = 0; i < 8; i++) {
    const f = add(crown, frondGeo, frondMat, 0, 0, 0);
    f.rotation.set(0, (i / 8) * Math.PI * 2 + rnd() * 0.3, 0);
    f.rotateX(1 + rnd() * 0.45);
  }
  for (let i = 0; i < 3; i++) add(crown, new THREE.SphereGeometry(0.22, 7, 5), coconutMat, Math.cos(i * 2) * 0.32, -0.3, Math.sin(i * 2) * 0.32);
  ph.add(crown);
  ph.userData.crown = crown;
}
const palms = [];
{
  const spots = [];
  for (let i = 0; i < 34; i++) {
    const a = rnd() * Math.PI * 2, r = 47 + rnd() * 8;
    spots.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  spots.push([-8, 18], [10, 12], [-30, 10], [32, 4], [4, -32], [-10, -36], [20, 40], [44, 24], [-46, -20]);
  for (const [x, z] of spots) {
    if (Math.hypot(x - START.x, z - START.z) < 7 || distToPaths(x, z) < 2.2) continue;
    if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.2)) continue;
    if (ITEMS.some((it) => Math.hypot(it.pos[0] - x, it.pos[1] - z) < 3.5)) continue;
    const p = makeHolder(x, z);
    p.rotation.y = rnd() * Math.PI * 2;
    buildPalm(p.userData.ph, 5.5 + rnd() * 3);
    p.userData.phase = rnd() * 6;
    colliders.push({ x, z, r: 0.55 });
    palms.push(p);
  }
  palms.forEach((p) => swapModel(p, MODEL_FILES.palm, 7, { clone: true }));
}

/* ---- Garden scatter: bushes, flowers, grass tufts (instanced) ---- */
{
  const clear = (x, z, pad) => Math.hypot(x, z) < 43 && distToPaths(x, z) > 2.4 + pad &&
    !colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.8 + pad) &&
    ![...ITEMS.map((i) => i.pos), ...BANANA_SPOTS, [START.x, START.z]].some(([ix, iz]) => Math.hypot(ix - x, iz - z) < 3.2);
  const o = new THREE.Object3D(), col = new THREE.Color();
  const bushes = [], flowers = [], tufts = [];
  for (let t = 0; t < 4000; t++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 43, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const pick = rnd();
    if (pick < 0.18 && bushes.length < (LOW ? 40 : 80) && clear(x, z, 0.6)) bushes.push([x, z]);
    else if (pick < 0.5 && flowers.length < (LOW ? 120 : 260) && clear(x, z, 0)) flowers.push([x, z]);
    else if (tufts.length < (LOW ? 200 : 500) && clear(x, z, -0.6)) tufts.push([x, z]);
  }
  const bushMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.9, 1), mat(0xffffff), bushes.length);
  bushes.forEach(([x, z], i) => {
    o.position.set(x, 0.45, z); o.rotation.set(0, rnd() * 6, 0); const s = 0.8 + rnd() * 0.8; o.scale.set(s, s * 0.75, s); o.updateMatrix();
    bushMesh.setMatrixAt(i, o.matrix); bushMesh.setColorAt(i, col.setHex([0x3f7d34, 0x4e8f3c, 0x5e9b45][i % 3]));
  });
  bushMesh.castShadow = true; bushMesh.receiveShadow = true;
  const flowerMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ roughness: 0.7 }), flowers.length);
  const fc = [0xff6f91, 0xffd166, 0xffffff, 0xc77dff, 0xff8c42];
  flowers.forEach(([x, z], i) => {
    o.position.set(x, 0.22, z); o.rotation.set(0, 0, 0); o.scale.setScalar(0.8 + rnd() * 0.6); o.updateMatrix();
    flowerMesh.setMatrixAt(i, o.matrix); flowerMesh.setColorAt(i, col.setHex(fc[Math.floor(rnd() * fc.length)]));
  });
  const tuftMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.18, 0.6, 4).translate(0, 0.3, 0), mat(0x6fa24c), tufts.length);
  tufts.forEach(([x, z], i) => {
    o.position.set(x, 0, z); o.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3); o.scale.setScalar(0.7 + rnd() * 0.8); o.updateMatrix();
    tuftMesh.setMatrixAt(i, o.matrix);
  });
  tuftMesh.receiveShadow = true;
  scene.add(bushMesh, flowerMesh, tuftMesh);
}

/* ---------------- Player (áo bà ba + nón lá) ---------------- */
function limb(parent, len, r, material, x, y, z) {   // pivot at the top
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  add(pivot, new THREE.CapsuleGeometry(r, len - r * 2, 3, 8), material, 0, -len / 2, 0);
  parent.add(pivot);
  return pivot;
}
const player = makeHolder(START.x, START.z);
{
  const ph = player.userData.ph;
  const shirt = mat(0xf4efe2), skin = mat(0xf1c27d), pants = mat(0x2b3a55), hat = mat(0xf0dca6), bag = mat(0xb5532f);
  ph.userData.legL = limb(ph, 0.75, 0.13, pants, -0.17, 0.75, 0);
  ph.userData.legR = limb(ph, 0.75, 0.13, pants, 0.17, 0.75, 0);
  add(ph, new THREE.CapsuleGeometry(0.36, 0.5, 4, 10), shirt, 0, 1.18, 0);
  for (let i = 0; i < 3; i++) add(ph, new THREE.SphereGeometry(0.035, 6, 4), mat(0x8a7a5a), 0.12, 1.32 - i * 0.16, 0.33);   // áo bà ba buttons
  ph.userData.armL = limb(ph, 0.7, 0.1, shirt, -0.45, 1.5, 0);
  ph.userData.armR = limb(ph, 0.7, 0.1, shirt, 0.45, 1.5, 0);
  for (const a of [ph.userData.armL, ph.userData.armR]) add(a, new THREE.SphereGeometry(0.1, 8, 6), skin, 0, -0.72, 0);
  add(ph, new THREE.SphereGeometry(0.32, 14, 12), skin, 0, 1.98, 0);
  add(ph, new THREE.SphereGeometry(0.33, 14, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x1d1a18), 0, 2.02, -0.04);   // hair
  add(ph, new THREE.SphereGeometry(0.045, 6, 4), mat(0x111111), -0.11, 2.02, 0.29);
  add(ph, new THREE.SphereGeometry(0.045, 6, 4), mat(0x111111), 0.11, 2.02, 0.29);
  add(ph, new THREE.ConeGeometry(0.72, 0.42, 20), hat, 0, 2.36, 0);
  add(ph, new THREE.TorusGeometry(0.66, 0.025, 4, 24), mat(0xc9a465), 0, 2.16, 0).rotation.x = Math.PI / 2;
  add(ph, new THREE.BoxGeometry(0.48, 0.55, 0.25), bag, 0, 1.25, -0.42);
}
swapModel(player, MODEL_FILES.player, 2.2);
// soft blob shadow that stays on the ground while jumping
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
blob.rotation.x = -Math.PI / 2;
scene.add(blob);

/* ---------------- Monkey (limbs, swinging tail, faces) ---------------- */
const monkey = makeHolder(MONKEY_HOME.x, MONKEY_HOME.z);
{
  const ph = monkey.userData.ph;
  const fur = mat(0x7b4a2a), face = mat(0xe8bf95), dark = mat(0x111111);
  const body = add(ph, new THREE.SphereGeometry(0.5, 12, 10), fur, 0, 0.85, 0); body.scale.set(0.95, 1.1, 0.85);
  add(ph, new THREE.SphereGeometry(0.3, 10, 8), face, 0, 0.8, 0.26).scale.set(1, 1.2, 0.6);
  const head = new THREE.Group(); head.position.set(0, 1.55, 0.05); ph.add(head);
  add(head, new THREE.SphereGeometry(0.4, 12, 10), fur, 0, 0, 0);
  add(head, new THREE.SphereGeometry(0.28, 12, 10), face, 0, -0.05, 0.2).scale.set(1.1, 0.95, 0.8);
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.15, 8, 6), face, s * 0.4, 0.08, 0);
    add(head, new THREE.SphereGeometry(0.06, 6, 5), dark, s * 0.11, 0.06, 0.4);
  }
  add(head, new THREE.SphereGeometry(0.05, 6, 4), mat(0x5a3020), 0, -0.07, 0.44);
  ph.userData.head = head;
  ph.userData.armL = limb(ph, 0.75, 0.09, fur, -0.42, 1.15, 0.05);
  ph.userData.armR = limb(ph, 0.75, 0.09, fur, 0.42, 1.15, 0.05);
  ph.userData.legL = limb(ph, 0.55, 0.1, fur, -0.22, 0.55, 0);
  ph.userData.legR = limb(ph, 0.55, 0.1, fur, 0.22, 0.55, 0);
  // tail: chain of segments that sways
  const tail = []; let parent = ph, y = 0.6, z = -0.4;
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Group(); s.position.set(0, y, z); parent.add(s);
    add(s, new THREE.CapsuleGeometry(0.05, 0.22, 3, 6), fur, 0, 0.13, 0);
    tail.push(s); parent = s; y = 0.26; z = 0;
  }
  tail[0].rotation.x = -1.2;
  ph.userData.tail = tail;
  // banana it holds while eating
  const held = add(ph, new THREE.TorusGeometry(0.22, 0.06, 6, 12, Math.PI * 0.9), mat(0xf5d33a), 0, 1.15, 0.45);
  held.visible = false; ph.userData.held = held;
}
swapModel(monkey, MODEL_FILES.monkey, 1.4);
// status bubble above the monkey (💤 / ❗ / 🍌)
const bubbleCanvas = document.createElement("canvas"); bubbleCanvas.width = bubbleCanvas.height = 96;
const bubbleTex = new THREE.CanvasTexture(bubbleCanvas);
const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex, depthTest: false, transparent: true }));
bubble.scale.setScalar(1.3); bubble.renderOrder = 10;
scene.add(bubble);
let bubbleIcon = "";
function setBubble(icon) {
  if (icon === bubbleIcon) return;
  bubbleIcon = icon;
  const g = bubbleCanvas.getContext("2d");
  g.clearRect(0, 0, 96, 96);
  if (icon) {
    g.fillStyle = "rgba(255,255,255,.92)"; g.beginPath(); g.arc(48, 44, 38, 0, 7); g.fill();
    g.beginPath(); g.moveTo(40, 78); g.lineTo(48, 94); g.lineTo(58, 78); g.fill();
    g.font = "46px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(icon, 48, 46);
  }
  bubbleTex.needsUpdate = true;
  bubble.visible = !!icon;
}

/* ---------------- Items & bananas ---------------- */
function buildItemPlaceholder(id, ph) {
  switch (id) {
    case "nonla": add(ph, new THREE.ConeGeometry(0.75, 0.5, 20), mat(0xf3e2b3), 0, 0, 0); break;
    case "tramhuong":
      for (let i = 0; i < 3; i++) add(ph, new THREE.CylinderGeometry(0.12, 0.16, 1, 6), mat(0x6b3f22), (i - 1) * 0.28, 0, 0).rotation.z = (i - 1) * 0.25;
      break;
    case "yensao": add(ph, new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xf5ecd7, { side: THREE.DoubleSide }), 0, 0.2, 0).scale.y = 0.6; break;
    case "ngoctrai":
      add(ph, new THREE.SphereGeometry(0.6, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xe8b8b0, { side: THREE.DoubleSide }), 0, 0, 0).scale.y = 0.4;
      add(ph, new THREE.SphereGeometry(0.25, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.5 }), 0, 0.1, 0);
      break;
    case "nem":
      add(ph, new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), mat(0xd9b77a), 0, 0, 0).rotation.z = Math.PI / 2;
      for (let i = 0; i < 3; i++) add(ph, new THREE.CapsuleGeometry(0.15, 0.25, 4, 8), mat(0x9b4a25), (i - 1) * 0.42, 0, 0).rotation.z = Math.PI / 2;
      break;
  }
}
const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending });
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
const sparkleMat = new THREE.PointsMaterial({ map: softTex, color: 0xffe3a0, size: 0.35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const items = ITEMS.map((data) => {
  const holder = makeHolder(data.pos[0], data.pos[1]);
  const spin = new THREE.Group(); spin.position.y = 1.2; holder.add(spin);
  holder.remove(holder.userData.ph); spin.add(holder.userData.ph);
  buildItemPlaceholder(data.id, holder.userData.ph);
  add(holder, new THREE.CylinderGeometry(0.5, 0.9, 30, 16, 1, true), beamMat, 0, 15, 0, { cast: false, receive: false });
  const ring = add(holder, new THREE.RingGeometry(0.9, 1.15, 32), ringMat, 0, 0.08, 0, { cast: false, receive: false });
  ring.rotation.x = -Math.PI / 2;
  const sp = [];
  for (let i = 0; i < 14; i++) sp.push((rnd() - 0.5) * 1.6, rnd() * 2.4, (rnd() - 0.5) * 1.6);
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  const sparkles = new THREE.Points(sg, sparkleMat); holder.add(sparkles);
  swapModel({ userData: { ph: holder.userData.ph }, add: (m) => spin.add(m) }, data.model, 0.9);
  return { ...data, holder, spin, ring, sparkles, collected: false };
});
const landmarks = LANDMARKS.map((d) => ({ ...d, stamped: false, correct: false }));

const bananaGeo = (() => {
  const geos = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.TorusGeometry(0.32, 0.08, 6, 12, Math.PI * 0.85);
    g.rotateZ(Math.PI * 0.55 + i * 0.25).rotateY(i * 0.5).translate(0, 0.25 + i * 0.03, 0);
    geos.push(g);
  }
  return mergeGeometries(geos);
})();
const bananaMat = mat(0xf5d33a, { emissive: 0x3a2a00 });
const bananaPickups = BANANA_SPOTS.map(([x, z]) => {
  const m = add(scene, bananaGeo, bananaMat, x, 0.3, z);
  return { mesh: m, x, z, respawn: 0 };
});
const thrown = [];   // { mesh, vel, landed, life }

/* ---------------- Dust particles ---------------- */
const dust = [];
{
  const m = new THREE.SpriteMaterial({ map: softTex, color: 0xe9dcc0, transparent: true, depthWrite: false, opacity: 0 });
  for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(m.clone()); s.visible = false; scene.add(s); dust.push({ s, life: 0 }); }
}
let dustIdx = 0;
function puff(x, z, n = 1, spread = 0.4) {
  for (let i = 0; i < n; i++) {
    const d = dust[dustIdx++ % dust.length];
    d.s.position.set(x + (rnd() - 0.5) * spread, 0.25, z + (rnd() - 0.5) * spread);
    d.life = 1; d.s.visible = true;
  }
}

/* ---------------- HUD / DOM ---------------- */
const $ = (id) => document.getElementById(id);
$("slots").innerHTML = ITEMS.map((i) => `<div class="slot" id="slot-${i.id}" title="${i.name}">${i.icon}</div>`).join("");
$("stamps").innerHTML = LANDMARKS.map((l) => `<div class="stamp" id="stamp-${l.id}" title="${l.name}">${l.icon}</div>`).join("");

const toastQueue = [];
let toastBusy = false;
function toast(title, text, color = "#b5532f") { toastQueue.push({ title, text, color }); if (!toastBusy) nextToast(); }
function nextToast() {
  const t = toastQueue.shift();
  if (!t) { toastBusy = false; return; }
  toastBusy = true;
  $("toastTitle").textContent = t.title; $("toastText").textContent = t.text;
  $("toast").style.borderLeftColor = t.color;
  $("toast").classList.add("show");
  setTimeout(() => { $("toast").classList.remove("show"); setTimeout(nextToast, 450); }, 5600);
}
let bannerTimer = null;
function banner(text, ms = 2600, kind = "") {
  const b = $("banner");
  b.textContent = text; b.className = "banner show " + kind;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove("show"), ms);
}
function flash() { $("flash").classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => $("flash").classList.remove("on"))); }
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function syncMute() { $("muteBtn").textContent = SFX.muted ? "🔇" : "🔊"; $("pMute").textContent = SFX.muted ? "🔇 Sound off" : "🔊 Sound on"; }

/* ---------------- Input ---------------- */
const keys = new Set();
const pressed = new Set();   // one-shot presses
window.addEventListener("keydown", (e) => {
  if (!keys.has(e.code)) pressed.add(e.code);
  keys.add(e.code);
  if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
  if ((e.code === "Escape" || e.code === "KeyP") && state.running && !state.quiz) togglePause();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => { keys.clear(); if (state.running && !state.paused && !state.quiz) togglePause(); });
let camDist = isTouch ? 22 : 20;
window.addEventListener("wheel", (e) => { camDist = THREE.MathUtils.clamp(camDist + Math.sign(e.deltaY) * 1.5, 12, 34); }, { passive: true });

const joy = { x: 0, y: 0, active: false, id: null };
const joyEl = $("joy"), knob = $("knob");
joyEl.addEventListener("pointerdown", (e) => { joy.active = true; joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); moveJoy(e); });
joyEl.addEventListener("pointermove", (e) => { if (joy.active && e.pointerId === joy.id) moveJoy(e); });
const endJoy = () => { joy.active = false; joy.x = joy.y = 0; knob.style.transform = ""; };
joyEl.addEventListener("pointerup", endJoy);
joyEl.addEventListener("pointercancel", endJoy);
function moveJoy(e) {
  const r = joyEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2 - 10, d = Math.hypot(dx, dy);
  if (d > max) { dx *= max / d; dy *= max / d; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  joy.x = dx / max; joy.y = dy / max;
}
let sprintTouch = false;
function holdBtn(el, on, off) {
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); on(); el.classList.add("on"); });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => el.addEventListener(ev, () => { off(); el.classList.remove("on"); }));
}
holdBtn($("sprintBtn"), () => (sprintTouch = true), () => (sprintTouch = false));
holdBtn($("jumpBtn"), () => pressed.add("Space"), () => {});
holdBtn($("throwBtn"), () => pressed.add("KeyF"), () => {});
holdBtn($("actBtn"), () => pressed.add("KeyE"), () => {});

/* ---------------- Game state ---------------- */
let diffKey = localStorage.getItem("nt-explorer-diff") || "normal";
let DIFF = DIFFS[diffKey];
const state = {
  running: false, finished: false, paused: false, quiz: null, time: 0, stamina: 100, steals: 0, bananas: 0,
  collected: [], monkey: { mode: "sleep", timer: 0, cooldown: 0, bait: null, chatter: 0 },
  vy: 0, onGround: true, prompt: null,
};
let facing = 0;
if (location.search.includes("debug")) window.__game = { state, player, monkey, items, landmarks, setDiff: (k) => selectDiff(k) };

function resolveCollisions(pos, radius, isPlayer) {
  for (const c of colliders) {
    if (isPlayer && c.h && pos.y > c.h - 0.15) continue;   // hopping over it
    const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
    if (d < min && d > 0.0001) { pos.x = c.x + (dx / d) * min; pos.z = c.z + (dz / d) * min; }
  }
  const r = Math.hypot(pos.x, pos.z);
  if (r > ISLAND_R) { pos.x *= ISLAND_R / r; pos.z *= ISLAND_R / r; }
}
function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/* ---------------- Player update ---------------- */
let dustTimer = 0;
function updatePlayer(dt, t) {
  let ix = 0, iz = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) iz -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) iz += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
  ix += joy.x; iz += joy.y;
  const len = Math.hypot(ix, iz), moving = len > 0.15;
  const wantSprint = keys.has("ShiftLeft") || keys.has("ShiftRight") || sprintTouch;
  const sprinting = moving && wantSprint && state.stamina > 0;
  state.stamina = sprinting ? Math.max(0, state.stamina - 30 * dt) : Math.min(100, state.stamina + 16 * dt);
  $("stamina").style.width = state.stamina + "%";
  $("stamina").classList.toggle("low", state.stamina < 25);

  // jump
  if (pressed.has("Space") && state.onGround) { state.vy = 9.2; state.onGround = false; SFX.play("jump"); }
  if (!state.onGround) {
    state.vy -= 26 * dt;
    player.position.y += state.vy * dt;
    if (player.position.y <= 0) { player.position.y = 0; state.vy = 0; state.onGround = true; puff(player.position.x, player.position.z, 5, 0.9); SFX.play("land"); }
  }

  if (moving) {
    const speed = (sprinting ? 13 : 8) * Math.min(1, len) * (state.onGround ? 1 : 0.92);
    const nx = ix / Math.max(1, len), nz = iz / Math.max(1, len);
    player.position.x += nx * speed * dt;
    player.position.z += nz * speed * dt;
    resolveCollisions(player.position, 0.5, true);
    facing = angleLerp(facing, Math.atan2(nx, nz), Math.min(1, dt * 12));
    player.rotation.y = facing;
    dustTimer -= dt;
    if (sprinting && state.onGround && dustTimer <= 0) { puff(player.position.x, player.position.z); dustTimer = 0.07; }
  }
  if (player.userData.mixer) playAnim(player, !state.onGround ? "jump" : moving ? (sprinting ? "run" : "walk") : "idle");
  else {
    const u = player.userData.ph.userData;
    const f = sprinting ? 16 : 11, sw = moving && state.onGround ? Math.sin(t * f) : 0;
    player.userData.ph.position.y = moving && state.onGround ? Math.abs(sw) * 0.1 : Math.sin(t * 2) * 0.015;
    u.legL.rotation.x = sw * 0.75; u.legR.rotation.x = -sw * 0.75;
    u.armL.rotation.x = -sw * 0.7; u.armR.rotation.x = sw * 0.7;
    if (!state.onGround) { u.armL.rotation.z = -2.4; u.armR.rotation.z = 2.4; u.legL.rotation.x = -0.6; u.legR.rotation.x = 0.3; }
    else { u.armL.rotation.z = -0.08; u.armR.rotation.z = 0.08; }
    player.userData.ph.rotation.x = sprinting ? 0.15 : 0;
  }
  blob.position.set(player.position.x, 0.04, player.position.z);
  blob.scale.setScalar(1 / (1 + player.position.y * 0.35));
  blob.material.opacity = 0.25 / (1 + player.position.y * 0.5);
}

/* ---------------- Bananas ---------------- */
function updateBananas(dt, t) {
  for (const b of bananaPickups) {
    if (b.respawn > 0) { b.respawn -= dt; if (b.respawn <= 0) b.mesh.visible = true; continue; }
    b.mesh.rotation.y = t * 1.2; b.mesh.position.y = 0.3 + Math.sin(t * 2.5 + b.x) * 0.12;
    if (state.bananas < 3 && Math.hypot(player.position.x - b.x, player.position.z - b.z) < 1.6 && player.position.y < 1.5) {
      state.bananas++; b.mesh.visible = false; b.respawn = 20;
      SFX.play("pickup"); banner(`🍌 Banana! (${state.bananas}/3) — press F to throw it`, 1800, "good");
    }
  }
  if (pressed.has("KeyF") || pressed.has("KeyQ")) {
    if (state.bananas > 0) {
      state.bananas--;
      const m = add(scene, bananaGeo, bananaMat, player.position.x, player.position.y + 1.6, player.position.z);
      thrown.push({ mesh: m, vel: new THREE.Vector3(Math.sin(facing) * 10, 6.5, Math.cos(facing) * 10), landed: false, life: 12 });
      SFX.play("throw");
    } else banner("No bananas — find 🍌 around the island", 1500);
  }
  for (let i = thrown.length - 1; i >= 0; i--) {
    const b = thrown[i];
    if (!b.landed) {
      b.vel.y -= 22 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += dt * 12;
      if (b.mesh.position.y <= 0.25) { b.mesh.position.y = 0.25; b.landed = true; b.mesh.rotation.set(0, rnd() * 6, 0); resolveCollisions(b.mesh.position, 0.3, false); }
    } else {
      b.life -= dt;
      if (b.life <= 0 || b.eaten) { scene.remove(b.mesh); thrown.splice(i, 1); }
    }
  }
  $("bananaCount").textContent = state.bananas;
}

/* ---------------- Monkey AI ---------------- */
function updateMonkey(dt, t) {
  const m = state.monkey, pos = monkey.position;
  const toP = new THREE.Vector3().subVectors(player.position, pos); toP.y = 0;
  const dist = toP.length();
  m.cooldown = Math.max(0, m.cooldown - dt);
  let speed = 0, dir = null;
  if (DIFF.earlyWake && m.mode === "sleep" && state.time > DIFF.earlyWake) wake("🐒 The monkey woke up early — it's coming for you!");

  // bananas lure it from anywhere within 32 m
  if ((m.mode === "chase" || m.mode === "flee") && !m.bait) {
    const b = thrown.find((x) => x.landed && !x.eaten && x.mesh.position.distanceTo(pos) < 32);
    if (b) { m.mode = "bait"; m.bait = b; SFX.play("monkey"); }
  }
  if (m.mode === "sleep") {
    monkey.userData.ph.rotation.z = 0.9; monkey.userData.ph.position.y = -0.3;
  } else if (m.mode === "chase") {
    speed = Math.min(DIFF.speedMax, DIFF.speed + state.collected.length * 0.6);
    dir = toP.normalize();
    if (dist < 1.4 && m.cooldown <= 0 && player.position.y < 1.0) catchPlayer();
  } else if (m.mode === "flee") {
    speed = 10.5; dir = toP.normalize().negate();
    m.timer -= dt; if (m.timer <= 0) m.mode = "chase";
  } else if (m.mode === "bait") {
    if (!m.bait || m.bait.eaten || !thrown.includes(m.bait)) { m.mode = "chase"; m.bait = null; }
    else {
      const tb = new THREE.Vector3().subVectors(m.bait.mesh.position, pos); tb.y = 0;
      if (tb.length() < 0.9) { m.mode = "eat"; m.timer = DIFF.distract; m.bait.eaten = true; SFX.play("munch"); }
      else { speed = Math.max(DIFF.speedMax, 9); dir = tb.normalize(); }
    }
  } else if (m.mode === "eat") {
    m.timer -= dt;
    if (Math.floor(m.timer * 3) !== Math.floor((m.timer + dt) * 3) && rnd() < 0.3) SFX.play("munch");
    if (m.timer <= 0) { m.mode = "chase"; m.bait = null; m.cooldown = 1.2; SFX.play("monkey"); }
  }
  if (m.mode !== "sleep") { monkey.userData.ph.rotation.z = 0; monkey.userData.ph.position.y = 0; }

  if (dir && speed) {
    if (m.detour > 0) { m.detour -= dt; dir.applyAxisAngle(UP, 1.3 * m.side); }
    const before = pos.clone();
    pos.addScaledVector(dir, speed * dt);
    resolveCollisions(pos, 0.45, false);
    if (before.distanceTo(pos) < speed * dt * 0.35 && !(m.detour > 0)) { m.detour = 1.2; m.side = Math.random() < 0.5 ? -1 : 1; }
    monkey.rotation.y = angleLerp(monkey.rotation.y, Math.atan2(dir.x, dir.z), Math.min(1, dt * 10));
  }
  m.chatter -= dt;
  if (m.mode === "chase" && dist < 14 && m.chatter <= 0) { SFX.play("monkey"); m.chatter = 2.5 + rnd() * 2; }

  // procedural animation
  const u = monkey.userData.ph.userData;
  if (!monkey.userData.mixer) {
    const run = speed > 0, f = run ? 15 : 3, s = Math.sin(t * f);
    monkey.userData.ph.position.y = run ? Math.abs(s) * 0.25 : monkey.userData.ph.position.y;
    u.armL.rotation.x = run ? -1 + s * 0.9 : m.mode === "eat" ? -1.6 : 0.1;
    u.armR.rotation.x = run ? -1 - s * 0.9 : m.mode === "eat" ? -1.4 + Math.sin(t * 8) * 0.25 : 0.1;
    u.legL.rotation.x = run ? -s * 0.9 : m.mode === "eat" ? -1.4 : 0;
    u.legR.rotation.x = run ? s * 0.9 : m.mode === "eat" ? -1.4 : 0;
    u.head.rotation.x = m.mode === "eat" ? Math.sin(t * 8) * 0.15 : 0;
    u.held.visible = m.mode === "eat";
    u.tail.forEach((seg, i) => { if (i) seg.rotation.x = Math.sin(t * (run ? 9 : 2) - i * 0.6) * 0.35 + 0.15; seg.rotation.z = Math.sin(t * 1.7 - i * 0.5) * 0.25; });
  } else playAnim(monkey, speed ? "run" : "idle");
  setBubble({ sleep: "💤", chase: dist < 12 ? "❗" : "", flee: "😜", bait: "🍌", eat: "😋" }[m.mode] || "");
  bubble.position.set(pos.x, 2.9 + Math.sin(t * 3) * 0.1, pos.z);
}
function wake(msg) {
  const m = state.monkey;
  if (m.mode !== "sleep") return;
  m.mode = "chase"; m.cooldown = 2;
  banner(msg, 3600, "warn");
  SFX.play("monkey");
}
function catchPlayer() {
  const m = state.monkey;
  flash();
  if (state.collected.length) {
    const it = state.collected.pop();
    it.collected = false; it.holder.visible = true;
    $("slot-" + it.id).classList.remove("got");
    state.steals++;
    $("stealCount").textContent = state.steals;
    banner(`🐒 The monkey stole your ${it.icon} ${it.name.split(" · ")[0]}! It's back where you found it.`, 3200, "bad");
    SFX.play("steal");
  } else {
    banner("🐒 Hehe! Nothing to steal… yet!", 2000);
    SFX.play("monkey");
  }
  m.mode = "flee"; m.timer = 3; m.cooldown = DIFF.cooldown;
}

/* ---------------- Pickups, prompts, stamps ---------------- */
function checkPickups() {
  for (const it of items) {
    if (it.collected) continue;
    if (Math.hypot(player.position.x - it.holder.position.x, player.position.z - it.holder.position.z) < 2.3) {
      it.collected = true; it.holder.visible = false;
      state.collected.push(it);
      $("slot-" + it.id).classList.add("got");
      toast(`${it.icon} ${it.name}`, it.info, "#f6a84b");
      SFX.play("pickup");
      wake("🐒 A cheeky monkey from Hòn Lao Island wants your souvenirs! Sprint, jump hedges, throw bananas!");
    }
  }
  // interaction prompt: closest un-stamped landmark in range
  let prompt = null;
  for (const lm of landmarks) {
    if (lm.stamped) continue;
    if (Math.hypot(player.position.x - lm.pos[0], player.position.z - lm.pos[1]) < lm.trigger) prompt = lm;
  }
  if (prompt !== state.prompt) {
    state.prompt = prompt;
    $("prompt").classList.toggle("show", !!prompt);
    $("actBtn").classList.toggle("show", !!prompt);
    if (prompt) $("promptText").textContent = `Get your passport stamp · ${prompt.name}`;
  }
  if (prompt && pressed.has("KeyE")) openStampQuiz(prompt);
  $("lmCount").textContent = `${landmarks.filter((l) => l.stamped).length}/3`;
  if (state.collected.length === items.length && landmarks.every((l) => l.stamped)) win();
}
function openStampQuiz(lm) {
  state.quiz = lm;
  keys.clear();
  const opts = lm.o.map((t, i) => ({ t, i })).sort(() => Math.random() - 0.5);
  $("qIcon").textContent = lm.icon;
  $("qName").textContent = lm.name;
  $("qText").textContent = lm.q;
  $("qFact").textContent = "";
  $("qFact").className = "q-fact";
  $("qDone").classList.add("hidden");
  $("qStamp").className = "q-stamp";
  const box = $("qOpts"); box.innerHTML = "";
  opts.forEach((o, k) => {
    const b = document.createElement("button");
    b.className = "q-opt"; b.innerHTML = `<span class="key">${k + 1}</span><span></span>`;
    b.lastChild.textContent = o.t;
    b.onclick = () => answerStamp(lm, o.i === lm.a, b, box);
    box.appendChild(b);
  });
  $("quizOv").classList.remove("hidden");
  SFX.play("click");
}
function answerStamp(lm, ok, btn, box) {
  if (lm.stamped) return;
  lm.stamped = true; lm.correct = ok;
  [...box.children].forEach((b, k) => { b.disabled = true; if (b.lastChild.textContent === lm.o[lm.a]) b.classList.add("correct"); });
  if (!ok) btn.classList.add("wrong");
  SFX.play(ok ? "correct" : "wrong");
  setTimeout(() => SFX.play("stamp"), 350);
  $("qStamp").textContent = lm.icon;
  $("qStamp").className = "q-stamp slam" + (ok ? " gold" : "");
  $("qFact").textContent = (ok ? "✅ Correct! Bonus star earned. " : "❌ Not quite — the stamp is yours anyway. ") + lm.info;
  $("qFact").className = "q-fact show";
  $("qDone").classList.remove("hidden");
  $("stamp-" + lm.id).classList.add("got");
  if (ok) $("stamp-" + lm.id).classList.add("gold");
}
function closeStampQuiz() {
  $("quizOv").classList.add("hidden");
  state.quiz = null;
  pressed.clear(); keys.clear();
  clock.getDelta();
}

function updateHint() {
  const targets = [
    ...items.filter((i) => !i.collected).map((i) => ({ label: `${i.icon} ${i.name.split(" · ")[0]}`, x: i.holder.position.x, z: i.holder.position.z })),
    ...landmarks.filter((l) => !l.stamped).map((l) => ({ label: `${l.icon} ${l.name}`, x: l.pos[0], z: l.pos[1] })),
  ];
  if (!targets.length) return;
  let best = null, bd = Infinity;
  for (const tg of targets) { const d = Math.hypot(tg.x - player.position.x, tg.z - player.position.z); if (d < bd) { bd = d; best = tg; } }
  $("hintText").textContent = `${best.label} · ${Math.round(bd)} m`;
  $("arrow").style.transform = `rotate(${Math.atan2(best.x - player.position.x, -(best.z - player.position.z))}rad)`;
}

/* ---------------- Minimap ---------------- */
const mm = $("minimap"), mg = mm.getContext("2d");
const MM = mm.width, MS = (MM / 2 - 6) / 60;
const mmBase = document.createElement("canvas"); mmBase.width = mmBase.height = MM;
{
  const g = mmBase.getContext("2d"), c = MM / 2;
  g.fillStyle = "#1a8ea3"; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  g.fillStyle = "#ecd8a8"; g.beginPath(); g.arc(c, c, 58 * MS, 0, 7); g.fill();
  g.fillStyle = "#86bd63"; g.beginPath(); g.arc(c, c, 45 * MS, 0, 7); g.fill();
  g.strokeStyle = "#f5ecd5"; g.lineWidth = 2.2; g.lineCap = "round";
  for (const pts of pathPts) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(c + p.x * MS, c + p.z * MS) : g.moveTo(c + p.x * MS, c + p.z * MS))); g.stroke(); }
  g.fillStyle = "#3f7d34";
  for (const [[x0, z0], [x1, z1]] of HEDGES) { g.strokeStyle = "#3f7d34"; g.lineWidth = 2; g.beginPath(); g.moveTo(c + x0 * MS, c + z0 * MS); g.lineTo(c + x1 * MS, c + z1 * MS); g.stroke(); }
}
function drawMinimap(t) {
  const c = MM / 2, P = (x, z) => [c + x * MS, c + z * MS];
  mg.clearRect(0, 0, MM, MM);
  mg.save(); mg.beginPath(); mg.arc(c, c, c - 1, 0, 7); mg.clip();
  mg.drawImage(mmBase, 0, 0);
  mg.font = "13px serif"; mg.textAlign = "center"; mg.textBaseline = "middle";
  for (const l of landmarks) { const [x, y] = P(...l.pos); mg.globalAlpha = l.stamped ? 0.45 : 1; mg.fillText(l.stamped ? "✅" : l.icon, x, y); }
  mg.globalAlpha = 1;
  for (const it of items) if (!it.collected) {
    const [x, y] = P(it.holder.position.x, it.holder.position.z);
    mg.fillStyle = "#ffd23f"; mg.beginPath(); mg.arc(x, y, 3.2 + Math.sin(t * 5) * 0.8, 0, 7); mg.fill();
    mg.strokeStyle = "#7a3219"; mg.lineWidth = 1; mg.stroke();
  }
  for (const b of bananaPickups) if (b.mesh.visible) { const [x, y] = P(b.x, b.z); mg.fillStyle = "#f5d33a"; mg.fillRect(x - 1.5, y - 1.5, 3, 3); }
  if (state.monkey.mode !== "sleep") {
    const [x, y] = P(monkey.position.x, monkey.position.z);
    mg.fillStyle = "#e2463a"; mg.beginPath(); mg.arc(x, y, 4, 0, 7); mg.fill();
    mg.strokeStyle = "#fff"; mg.lineWidth = 1.2; mg.stroke();
  }
  const [px, py] = P(player.position.x, player.position.z);
  mg.translate(px, py); mg.rotate(Math.PI - facing);
  mg.fillStyle = "#ffffff"; mg.strokeStyle = "#06324a"; mg.lineWidth = 1.5;
  mg.beginPath(); mg.moveTo(0, -6); mg.lineTo(4.5, 5); mg.lineTo(0, 2.5); mg.lineTo(-4.5, 5); mg.closePath(); mg.fill(); mg.stroke();
  mg.restore();
}

/* ---------------- Win / stars ---------------- */
function win() {
  state.finished = true; state.running = false;
  SFX.play("win"); SFX.ambience(false);
  const correct = landmarks.filter((l) => l.correct).length;
  const checks = [
    { ok: true, label: "Collected every treasure and all 3 stamps" },
    { ok: state.time <= DIFF.par, label: `Finished within ${fmt(DIFF.par)}` },
    { ok: correct === 3 && state.steals <= 1, label: "All 3 culture questions right & robbed at most once" },
  ];
  const stars = checks.filter((c) => c.ok).length;
  const key = "nt-explorer-best-" + diffKey;
  const prev = JSON.parse(localStorage.getItem(key) || "null");
  const isBest = !prev || stars > prev.stars || (stars === prev.stars && state.time < prev.time);
  if (isBest) localStorage.setItem(key, JSON.stringify({ stars, time: +state.time.toFixed(1) }));
  $("winStars").innerHTML = [0, 1, 2].map((i) => `<span class="star ${i < stars ? "on" : ""}" style="animation-delay:${0.3 + i * 0.25}s">★</span>`).join("");
  $("winChecks").innerHTML = checks.map((c) => `<li class="${c.ok ? "ok" : ""}">${c.ok ? "✔" : "✖"} ${c.label}</li>`).join("");
  $("wTime").textContent = fmt(state.time);
  $("wSteals").textContent = state.steals;
  $("wQuiz").textContent = `${correct}/3`;
  $("wDiff").textContent = DIFF.label;
  $("winBest").textContent = isBest ? "🎉 New personal best on " + DIFF.label + "!" : `Best on ${DIFF.label}: ${"★".repeat(prev.stars)} in ${fmt(prev.time)}`;
  $("winOv").classList.remove("hidden");
  $("hud").classList.add("hidden");
}

/* ---------------- Pause ---------------- */
function togglePause(force) {
  state.paused = force ?? !state.paused;
  $("pauseOv").classList.toggle("hidden", !state.paused);
  if (!state.paused) clock.getDelta();
  SFX.play("click");
}

/* ---------------- Loop ---------------- */
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3(), lookTarget = new THREE.Vector3(), camLook = new THREE.Vector3();
let mmTick = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  water.material.uniforms.time.value += dt * 0.5;
  const foam = scene.userData.foam;
  foam.material.map.offset.x += dt * 0.004;
  foam.material.opacity = 0.55 + Math.sin(t * 1.3) * 0.2;
  foam.scale.setScalar(1 + Math.sin(t * 1.3) * 0.006);

  clouds.forEach((c) => { c.position.x += dt * c.userData.speed; if (c.position.x > 600) c.position.x = -600; });
  boats.forEach((b) => {
    const ph = b.userData.phase;
    if (b.userData.float !== false) b.position.y = (b.userData.float ? -0.55 : -0.3) + Math.sin(t * 1.2 + ph) * 0.15;
    b.rotation.z = Math.sin(t * 0.9 + ph) * 0.06; b.rotation.x = Math.cos(t * 0.8 + ph) * 0.04;
  });
  gulls.children.forEach((g) => {
    const d = g.userData, a = t * d.sp + d.ph;
    g.position.set(Math.cos(a) * d.rad, d.y + Math.sin(a * 2) * 1.5, Math.sin(a) * d.rad);
    g.rotation.y = -a;
    const flap = Math.sin(t * 7 + d.ph) * 0.5; d.l.rotation.y = flap; d.r.rotation.y = -flap;
  });
  palms.forEach((p) => { const cr = p.userData.ph.userData.crown; if (cr) cr.rotation.z = Math.sin(t * 1.1 + p.userData.phase) * 0.05; });
  items.forEach((it, i) => {
    it.spin.rotation.y = t * 1.5 + i;
    it.spin.position.y = 1.2 + Math.sin(t * 2 + i) * 0.2;
    it.ring.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.12);
    it.sparkles.rotation.y = -t * 0.8;
  });
  dust.forEach((d) => {
    if (d.life <= 0) return;
    d.life -= dt * 1.8;
    d.s.material.opacity = Math.max(0, d.life) * 0.5;
    d.s.scale.setScalar(0.4 + (1 - d.life) * 1.1);
    d.s.position.y += dt * 0.6;
    if (d.life <= 0) d.s.visible = false;
  });

  const playing = state.running && !state.paused && !state.quiz;
  if (playing) {
    state.time += dt;
    $("timer").textContent = fmt(state.time);
    updatePlayer(dt, t);
    updateBananas(dt, t);
    updateMonkey(dt, t);
    checkPickups();
    updateHint();
  } else if (!state.running && !state.finished) {
    player.rotation.y = Math.sin(t * 0.5) * 0.6;
    updateMonkey(0, t);
  }
  pressed.clear();
  if (state.running && (mmTick++ & 1) === 0) drawMinimap(t);
  mixers.forEach((m) => m.update(dt));

  // camera: orbit on the title screen, chase cam while playing (scroll to zoom)
  if (!state.running && !state.finished) {
    const a = t * 0.06;
    camTarget.set(Math.sin(a) * 78, 34, Math.cos(a) * 78);
    lookTarget.set(0, 2, 0);
  } else {
    camTarget.set(player.position.x, player.position.y * 0.3 + camDist * 0.72, player.position.z + camDist * 0.7);
    lookTarget.set(player.position.x + Math.sin(facing) * 2, 1.2 + player.position.y * 0.3, player.position.z + Math.cos(facing) * 2);
  }
  camera.position.lerp(camTarget, Math.min(1, dt * (state.running ? 4 : 1.2)));
  camLook.lerp(lookTarget, Math.min(1, dt * 5));
  camera.lookAt(camLook);

  const focus = state.running ? player.position : camLook;
  sun.position.set(focus.x + SUN_DIR.x * 80, SUN_DIR.y * 80, focus.z + SUN_DIR.z * 80);
  sun.target.position.set(focus.x, 0, focus.z);
  renderer.render(scene, camera);
}
camera.position.set(0, 34, 78);
camLook.set(0, 2, 0);
frame();

/* ---------------- Screens ---------------- */
function renderBest() {
  const prev = JSON.parse(localStorage.getItem("nt-explorer-best-" + diffKey) || "null");
  $("loadMsg").textContent = prev ? `Your best on ${DIFF.label}: ${"★".repeat(prev.stars)}${"☆".repeat(3 - prev.stars)} · ${fmt(prev.time)}` : `No record on ${DIFF.label} yet — go for 3 stars!`;
}
function selectDiff(k) {
  diffKey = k; DIFF = DIFFS[k];
  localStorage.setItem("nt-explorer-diff", k);
  document.querySelectorAll(".diff button").forEach((b) => b.classList.toggle("on", b.dataset.diff === k));
  $("diffBadge").textContent = DIFF.label;
  $("parInfo").textContent = `3★ target: finish within ${fmt(DIFF.par)}, answer all 3 stamp questions, lose at most 1 treasure.`;
  renderBest();
}
document.querySelectorAll(".diff button").forEach((b) => b.addEventListener("click", () => { selectDiff(b.dataset.diff); SFX.play("click"); }));
selectDiff(diffKey);
syncMute();

$("playBtn").addEventListener("click", () => {
  $("startOv").classList.add("hidden");
  $("hud").classList.remove("hidden");
  state.running = true;
  clock.getDelta();
  camera.position.set(player.position.x, 30, player.position.z + 30);
  SFX.play("click"); SFX.ambience(true);
  banner("Find 5 treasures 🌟 and collect 3 passport stamps 🏛️", 3000);
});
$("againBtn").addEventListener("click", () => location.reload());
$("changeBtn").addEventListener("click", () => { localStorage.setItem("nt-explorer-diff", diffKey); location.reload(); });
$("qDone").addEventListener("click", () => { closeStampQuiz(); SFX.play("click"); });
document.addEventListener("keydown", (e) => {
  if (!state.quiz) return;
  const btns = [...$("qOpts").children];
  if (["1", "2", "3", "4"].includes(e.key) && !state.quiz.stamped) btns[+e.key - 1]?.click();
  else if ((e.key === "Enter" || e.key === " ") && state.quiz.stamped) { e.preventDefault(); closeStampQuiz(); }
});
$("resumeBtn").addEventListener("click", () => togglePause(false));
$("restartBtn").addEventListener("click", () => location.reload());
$("pauseBtn").addEventListener("click", () => { if (state.running && !state.quiz) togglePause(); });
const mute = () => { SFX.toggle(); syncMute(); if (!SFX.muted && state.running) SFX.ambience(true); };
$("muteBtn").addEventListener("click", mute);
$("pMute").addEventListener("click", mute);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
