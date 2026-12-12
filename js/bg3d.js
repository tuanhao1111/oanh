/* =========================================================
   Nha Trang — fixed 3D background (Three.js, semi-realistic)
   - Reflective ocean (Water), physically based sky (Sky)
   - Procedural terrain laid out like the real city (north → south):
     Hòn Chồng rocks · Cái river + Xóm Bóng bridge · Po Nagar on the north bank
     · city centre with Long Sơn Buddha, Stone Cathedral, Trầm Hương tower on
     Trần Phú beach · Cầu Đá port and the sea cable car to Hòn Tre island
   - Roads (Trần Phú boulevard + street grid), traffic, beach umbrellas
   - Bloom post-processing + sky-based environment lighting
   Axes: sea is −x (east), land is +x (west), north is +z.
   Time of day follows the page scroll: elements with data-time="0..1"
   in index.html are the keyframes (dawn → noon → sunset → night).
   Optional: drop ponagar.glb / longson-buddha.glb / tramhuong-tower.glb
   into assets/models/ and they replace the built-in landmarks.
   ========================================================= */
import * as THREE from "three";
import { Water } from "three/addons/objects/Water.js";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const canvas = document.querySelector(".bg3d");
const isMobile = matchMedia("(max-width: 768px), (pointer: coarse)").matches;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const MODEL_DIR = "assets/bg/"; // landmark models for the page background (the game keeps its own in assets/models/)

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: "high-performance" });
} catch (e) {
  document.documentElement.classList.add("no-webgl");
  canvas && canvas.remove();
}
// Loading progress for the preloader (js/main.js listens to "bg3d:progress")
function report(p) {
  window.__bg3dProgress = p;
  if (location.search.includes("debug")) (window.__bg3dLog ||= []).push([p, Math.round(performance.now())]);
  window.dispatchEvent(new CustomEvent("bg3d:progress", { detail: p }));
  return new Promise((r) => {   // let the loader paint (rAF), but don't stall in a background tab
    let done = false;
    const go = () => { if (!done) { done = true; setTimeout(r, 0); } };
    requestAnimationFrame(go);
    setTimeout(go, 60);
  });
}
if (renderer) init().catch((e) => { console.error(e); report(1); });
else report(1);

async function init() {
  await report(0.04);
  const W = () => window.innerWidth, H = () => window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1 : 1.5));
  renderer.setSize(W(), H(), false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.45;
  const SHADOWS = !isMobile;   // soft sun shadows on desktop
  if (SHADOWS) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 450, 3000);
  scene.environmentIntensity = 0.7;
  const camera = new THREE.PerspectiveCamera(48, W() / H(), 1, 8000);

  /* ---------------- Utilities ---------------- */
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const gauss = (v, c, s) => Math.exp(-(((v - c) / s) ** 2));
  function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, z * f); f *= 2; a *= 0.5; } return s; }
  function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  /* ---------------- Geography (modelled on the real map) ---------------- */
  // Long straight Trần Phú beach, with the Hòn Chồng headland in the north and the Cầu Đá headland in the south.
  const coast = (z) => 28 + 4 * Math.sin(z * 0.007) + 2 * Math.sin(z * 0.021 + 1.3) - 24 * gauss(z, 205, 40) - 30 * gauss(z, -355, 38);
  const TP_D = 20, TP_W = 11;                     // Trần Phú: distance from the shoreline, width
  const tpX = (z) => coast(z) + TP_D;
  // Cái river: reaches the sea north of the centre, wider at the mouth
  const CR = coast(80);
  const riverZ = (x) => 80 + 8 * Math.sin((x - 30) * 0.014) + 0.06 * Math.max(0, x - 80);
  const riverHW = (x) => 8 + 7 * smooth(CR + 70, CR, x);
  const RZ_TP = riverZ(tpX(80)), HW_TP = riverHW(tpX(80));      // where Trần Phú crosses (Xóm Bóng bridge)
  const deckY = (z) => 2.8 * smooth(HW_TP + 24, HW_TP + 8, Math.abs(z - RZ_TP));

  const PO_NAGAR = { x: coast(114) + 60, z: 114 };            // Cù Lao hill, north bank of the Cái river
  const LONG_SON = { x: coast(15) + 150, z: 15 };             // spur of Trại Thủy hill, west of the centre
  const CATHEDRAL = { x: coast(-12) + 80, z: -12 };           // Stone Church on its small hill
  const TRAM_HUONG = { x: coast(-80) + 8, z: -80 };            // middle of Trần Phú beach
  const CHO_DAM = { x: coast(35) + 80, z: 35, r: 13 };          // round market: the city block between streets z 15/55 and d 60/100
  const HON_CHONG_Z = 205, CAU_DA_Z = -352;
  const ISLANDS = [
    [-175, -345, 75, 55],   // Hòn Tre (Vinpearl) — reached by the cable car
    [-262, -175, 32, 18], [-335, -50, 45, 26], [-430, -270, 55, 30], [-95, -205, 11, 6],
    [-500, 60, 70, 40], [-42, 238, 9, 7],   // … and Hòn Đỏ off Hòn Chồng
  ];
  // Hòn Tre: polar coordinates around the island centre; the resort occupies the city-facing arc
  const HT = { x: -175, z: -345 }, HT_SHORE = 92;
  function resortAt(x, z) {
    const dx = x - HT.x, dz = z - HT.z, dist = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    const w = dist > 40 && dist < 118 ? smooth(0.02, 0.2, a) * smooth(0.98, 0.78, a) * smooth(45, 62, dist) : 0;
    return { dist, a, w };
  }
  const htPoint = (a, dist) => [HT.x + Math.cos(a) * dist, HT.z + Math.sin(a) * dist];
  const WHEEL = (() => { const [x, z] = htPoint(0.86, 70); return { a: 0.86, x, z }; })();     // Ferris wheel
  const COASTER = (() => { const [x, z] = htPoint(0.55, 47); return { x, z }; })();           // roller coaster
  const SIGN = (() => { const [x, z] = htPoint(-0.42, 52); return { a: -0.42, dist: 52, x, z }; })();   // hillside letters
  const bump = (x, z, cx, cz, r, h) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  const cityMask = (d, z) => smooth(10, 22, d) * smooth(175, 140, d) * smooth(-390, -345, z) * smooth(250, 205, z);
  function baseHeight(x, z) {
    const d = x - coast(z);
    let y = d < 0 ? Math.max(-22, d * 0.14) : 0.5 + Math.min(d, 12) * 0.07 + Math.max(0, d - 12) * 0.025;
    const rz = riverZ(x), hw = riverHW(x), dz = Math.abs(z - rz);
    let mount = smooth(150, 340, x) * (35 + 140 * fbm(x * 0.0035 + 3, z * 0.0035));
    if (d > -14) mount *= 0.04 + 0.96 * smooth(hw + 20, hw + 240, dz);   // broad Cái river valley
    y += mount;
    if (d > 10) y += (fbm(x * 0.025, z * 0.025) - 0.5) * 5 * Math.min(1, (d - 10) / 30) * (1 - 0.9 * cityMask(d, z));
    y += bump(x, z, LONG_SON.x + 48, LONG_SON.z + 14, 52, 34);   // Trại Thủy hill behind Long Sơn
    // Cô Tiên ("sleeping fairy") mountain behind Hòn Chồng: head, chest, feet
    if (z > 150) y += bump(x, z, 118, 238, 38, 62) + bump(x, z, 135, 285, 46, 88) + bump(x, z, 125, 335, 42, 58);
    return y;
  }
  // Landmark hills: an exactly level summit sized to the monument, then an S-shaped, slightly irregular slope.
  const HILLS = [
    { ...PO_NAGAR, top: 12, base: 30, h: 11, pave: 0x9a7a62 },
    { ...LONG_SON, top: 10, base: 34, h: 16, pave: 0xd8d2c4 },
    { ...CATHEDRAL, top: 9.5, pad: 1, base: 16, clear: 27, h: 3.5, pave: 0xa8a297 },   // fits between the two parallel streets
  ];
  HILLS.forEach((hl) => (hl.Y = baseHeight(hl.x, hl.z) + hl.h));
  function hillInfo(x, z) {   // → { hill, r } of the nearest landmark hill, or null
    for (const hl of HILLS) { const r = Math.hypot(x - hl.x, z - hl.z); if (r < hl.base + 8) return { hl, r }; }
    return null;
  }
  function heightAt(x, z) {
    const d = x - coast(z);
    let y = baseHeight(x, z);
    const rz = riverZ(x), hw = riverHW(x), dz = Math.abs(z - rz), nearRiver = d > -14;
    for (const hl of HILLS) {
      const r = Math.hypot(x - hl.x, z - hl.z);
      if (r > hl.base * 1.2) continue;
      const flat = hl.top + (hl.pad ?? 3);   // level a little beyond the paving so no triangle dips under it
      const rr = r <= flat ? r : flat + (r - flat) * (0.88 + 0.3 * fbm(x * 0.09 + 7, z * 0.09));
      y = Math.max(y, y + (hl.Y - y) * (1 - smooth(flat, hl.base, rr)));
    }
    if (nearRiver) {
      const bank = smooth(hw - 2, hw + 6 + Math.max(0, y) * 0.5, dz);
      y = Math.min(y, -3 + (y + 3) * bank);
    }
    // embankment ramps up to the bridge
    const ad = Math.abs(d - TP_D);
    if (ad < 9) y = Math.max(y, (deckY(z) - 0.35) * smooth(9, 6, ad) * smooth(HW_TP + 8, HW_TP + 11, Math.abs(z - RZ_TP)));
    for (const [ix, iz, r, h] of ISLANDS) {
      const g = Math.exp(-((x - ix) ** 2 + (z - iz) ** 2) / (r * r));
      if (g > 0.01) y = Math.max(y, -22 + (h + 24) * Math.pow(g, 0.8) * (0.45 + 1.0 * fbm(x * 0.05 + ix, z * 0.05)));
    }
    // Hòn Tre resort cove (faces the city): white beach, then terraces climbing the hill
    const ht = resortAt(x, z);
    if (ht.w > 0) {
      const sd = HT_SHORE - ht.dist;
      const target = sd < 0 ? Math.max(-6, sd * 0.35) : Math.min(sd * 0.16, 2.2) + Math.max(0, sd - 14) * 0.7;
      y += (target - y) * ht.w;
    }
    return y;
  }
  const tpRoadY = (x, z) => Math.max(heightAt(x, z), deckY(z));

  /* ---------------- Time-of-day keyframes ---------------- */
  const KEYS = [
    { t: 0.0, sun: [-0.7, 0.035, -0.78], turb: 9, ray: 2.6, mie: 0.006, mieG: 0.86, exp: 0.3, light: "#ffc79a", li: 2.4, hemi: 0.55, water: "#0b4a5f", fog: "#e4b8a2", night: 0, bloom: 0.25, glowCol: "#ffa262", glow: 0.35, fogN: 240, fogF: 2300 },
    { t: 0.35, sun: [-0.25, 1.1, -0.35], turb: 2, ray: 1.7, mie: 0.004, mieG: 0.8, exp: 0.34, light: "#fff4e4", li: 3.4, hemi: 0.75, water: "#0b7586", fog: "#bfd9e6", night: 0, bloom: 0.12, glowCol: "#fff6e0", glow: 0.0, fogN: 650, fogF: 3800 },
    { t: 0.7, sun: [1, 0.24, -0.85], turb: 10, ray: 3.2, mie: 0.006, mieG: 0.86, exp: 0.3, light: "#ff9a5c", li: 2.4, hemi: 0.4, water: "#11405a", fog: "#b87458", night: 0.12, bloom: 0.3, glowCol: "#ff6a2c", glow: 0.7, fogN: 380, fogF: 2700 },
    { t: 1.0, sun: [-0.6, -0.25, -0.6], turb: 2, ray: 0.4, mie: 0.003, mieG: 0.7, exp: 0.5, light: "#9fb2ff", li: 0.45, hemi: 0.16, water: "#04131f", fog: "#0a1322", night: 1, bloom: 0.95, glowCol: "#000000", glow: 0.0, fogN: 360, fogF: 2600 },
  ].map((k) => ({ ...k, sun: new THREE.Vector3(...k.sun).normalize(), light: new THREE.Color(k.light), glowCol: new THREE.Color(k.glowCol), water: new THREE.Color(k.water), fog: new THREE.Color(k.fog) }));
  const MOON_DIR = new THREE.Vector3(-0.75, 0.42, -0.55).normalize();

  // dawn: sunrise over the bay, Hòn Tre + cable car → noon: Po Nagar & Cái river
  // → sunset: Long Sơn Buddha & city centre → night: Trần Phú lit up
  const camPos = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 12, -40), new THREE.Vector3(-50, 38, 30), new THREE.Vector3(-70, 38, 50), new THREE.Vector3(-85, 48, -175),
  ]);
  const camLook = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-175, 15, -345), new THREE.Vector3(PO_NAGAR.x, HILLS[0].Y + 4, PO_NAGAR.z), new THREE.Vector3(LONG_SON.x, HILLS[1].Y + 6, LONG_SON.z), new THREE.Vector3(45, 4, -60),
  ]);

  /* ---------------- Sky + environment ---------------- */
  const sky = new Sky();
  sky.scale.setScalar(5000);
  scene.add(sky);
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(5000);
  envScene.add(envSky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null, lastEnvT = -1;

  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < (isMobile ? 900 : 2200); i++) {
    const th = rnd() * Math.PI * 2, ph = Math.acos(0.05 + rnd() * 0.95);
    sp.push(Math.sin(ph) * Math.cos(th) * 3500, Math.cos(ph) * 3500, Math.sin(ph) * Math.sin(th) * 3500);
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  const glowTex = canvasTex(128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.25, "rgba(255,240,210,0.85)"); grd.addColorStop(1, "rgba(255,210,150,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xe8eeff, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  moon.scale.setScalar(160);
  scene.add(moon);
  // Warm halo around the sun (golden hour colour even when the sun is behind mountains)
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff8844, transparent: true, opacity: 0, fog: false, depthWrite: false, toneMapped: false }));
  sunGlow.scale.setScalar(4200);
  scene.add(sunGlow);

  /* ---------------- Lights ---------------- */
  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x3a4a30, 0.5);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  scene.add(hemi, sun, sun.target);
  if (SHADOWS) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 10, far: 1400 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.9;
  }

  /* ---------------- Ocean ---------------- */
  // Procedural, tileable normal map (sum of integer-frequency waves) — no external texture needed.
  const waterNormals = (() => {
    const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
    const g = c.getContext("2d"), img = g.createImageData(N, N);
    const waves = [];
    for (let i = 0; i < 48; i++) {
      const kx = Math.round((rnd() - 0.5) * 60), kz = Math.round((rnd() - 0.5) * 60);
      if (!kx && !kz) continue;
      waves.push({ kx, kz, a: 1 / Math.hypot(kx, kz), p: rnd() * 6.283 });
    }
    const h = (u, v) => waves.reduce((s, w) => s + w.a * Math.sin(6.283 * (w.kx * u + w.kz * v) + w.p), 0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, e = 1 / N;
      const dx = (h(u + e, v) - h(u - e, v)) * 3, dz = (h(u, v + e) - h(u, v - e)) * 3;
      const len = Math.hypot(dx, dz, 1), i = (y * N + x) * 4;
      img.data[i] = (-dx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (-dz / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const water = new Water(new THREE.PlaneGeometry(9000, 9000), {
    textureWidth: isMobile ? 256 : 512, textureHeight: isMobile ? 256 : 512,
    waterNormals, sunDirection: new THREE.Vector3(), sunColor: 0xffffff, waterColor: 0x0b6e8a,
    distortionScale: 0.9, fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  water.material.uniforms.size.value = 7;
  // Clear shallow water: the sea floor (and reefs) show through close to the camera, open sea stays deep blue.
  const fsBefore = water.material.fragmentShader;
  water.material.uniforms.alpha.value = 0.8;
  water.material.fragmentShader = fsBefore.replace(
    "gl_FragColor = vec4( outgoingLight, alpha );",
    "float wDist = length( worldPosition.xyz - eye );\n\t\t\t\tgl_FragColor = vec4( outgoingLight, mix( alpha, 1.0, smoothstep( 220.0, 650.0, wDist ) ) );"
  );
  water.material.transparent = water.material.fragmentShader !== fsBefore;   // stay opaque if the shader ever changes
  water.renderOrder = -1;   // first of the see-through things, so glows and sprites draw on top of the sea
  scene.add(water);

  await report(0.12);
  /* ---------------- Terrain ---------------- */
  {
    const seg = isMobile ? 240 : 420;
    const geo = new THREE.PlaneGeometry(2200, 2200, seg, seg);
    geo.rotateX(-Math.PI / 2);
    geo.translate(-100, 0, -150);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal, colors = [];
    const col = new THREE.Color(), sand = new THREE.Color(0xe9d3a6), wetSand = new THREE.Color(0xa89870), grass = new THREE.Color(0x4f7a3a), grass2 = new THREE.Color(0x6d8f44), rock = new THREE.Color(0x77736a), forest = new THREE.Color(0x2f5a2c), urban = new THREE.Color(0x8e8a82);
    const dryGrass = new THREE.Color(0x8d8a4e), paddy = new THREE.Color(0x8fb04a), paddy2 = new THREE.Color(0x6f9a3c);
    const shallowBed = new THREE.Color(0xa9d3c0), deepBed = new THREE.Color(0x0e3f52);
    const coral = ["#e0795f", "#d65f8a", "#f0b45a", "#8a6cc0", "#4fb3a0"].map((c) => new THREE.Color(c));
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = nrm.getY(i);
      const d = x - coast(z);
      const n = fbm(x * 0.02, z * 0.02);
      const hill = hillInfo(x, z);
      const big = fbm(x * 0.004 + 9, z * 0.004);
      if (y < -0.5) {
        const depth = -y;
        col.copy(shallowBed).lerp(deepBed, smooth(1, 15, depth));
        // coral gardens in the clear shallows around the islands and headlands
        let nearIsland = 0;
        for (const [ix, iz, r] of ISLANDS) nearIsland = Math.max(nearIsland, smooth(r * 1.9 + 30, r * 1.1, Math.hypot(x - ix, z - iz)));
        const reef = smooth(0.5, 0.66, fbm(x * 0.05 + 31, z * 0.05 - 7)) * smooth(0.8, 2.5, depth) * (1 - smooth(8, 14, depth)) * nearIsland;
        if (reef > 0) col.lerp(coral[Math.floor(hash(Math.floor(x / 4), Math.floor(z / 4)) * coral.length)], reef * 0.75);
      }
      else if (hill && hill.r < hill.hl.top + 1) col.setHex(hill.hl.pave).multiplyScalar(0.92 + 0.12 * n);   // summit paving
      else if (y < 2.6 && (d < 11.5 || (y < 0.7 && d < 80))) col.copy(sand);
      else {
        col.copy(grass).lerp(grass2, n).lerp(dryGrass, smooth(0.55, 0.75, big) * 0.6);
        if (y > 18) col.lerp(forest, smooth(18, 50, y) * 0.85);
        const hillSlope = hill ? 1 - smooth(hill.hl.base, hill.hl.base + 8, hill.r) : 0;
        col.lerp(forest, hillSlope * 0.55);
        col.lerp(rock, smooth(0.6, 0.4, ny) * 0.65 * (1 - 0.8 * hillSlope) + smooth(150, 200, y) * 0.4);
        col.lerp(urban, smooth(27, 33, d) * cityMask(d, z) * (0.6 + 0.3 * n) * (1 - hillSlope));
        // rice paddies on the flat valley floor of the Cái river
        const dzr = Math.abs(z - riverZ(x)) - riverHW(x);
        if (d > 165 && dzr > 3 && dzr < 85 && y < 16 && ny > 0.97) {
          const plot = (Math.floor((x + z * 0.35) / 9) + Math.floor((z - x * 0.2) / 13)) & 1;
          col.copy(plot ? paddy : paddy2).lerp(dryGrass, hash(Math.floor(x / 9), Math.floor(z / 13)) * 0.35);
        }
      }
      colors.push(col.r, col.g, col.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
  }

  await report(0.42);
  /* ---------------- Roads: Trần Phú boulevard + street grid ---------------- */
  const asphalt = (g, w, h) => {
    g.fillStyle = "#3b3e42"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { const v = 50 + rnd() * 25; g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  };
  const roadMat = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  // Trần Phú: 2 × 2 lanes, planted median, dashed lane lines (texture u spans the 11-unit width)
  const tranPhuMat = roadMat(canvasTex(256, 256, (g, w, h) => {
    asphalt(g, w, h);
    const U = (off) => ((off + TP_W / 2) / TP_W) * w;
    g.fillStyle = "#c9c4b8"; g.fillRect(0, 0, U(-5.25), h); g.fillRect(U(5.25), 0, w - U(5.25), h);       // kerbs
    g.fillStyle = "#e8e6df"; g.fillRect(U(-4.95), 0, 2, h); g.fillRect(U(4.95) - 2, 0, 2, h);              // edge lines
    for (const off of [-2.85, 2.85]) for (let v = 0; v < h; v += 64) { g.fillRect(U(off) - 1.5, v, 3, 34); } // lane dashes
    g.fillStyle = "#cfcabd"; g.fillRect(U(-0.8), 0, U(0.8) - U(-0.8), h);                                    // median kerb
    g.fillStyle = "#4c7a36"; g.fillRect(U(-0.6), 0, U(0.6) - U(-0.6), h);                                    // median planting
    for (let v = 8; v < h; v += 32) { g.fillStyle = "#6a9a45"; g.beginPath(); g.arc(w / 2, v, 6, 0, 7); g.fill(); }
  }));
  const streetMat = roadMat(canvasTex(128, 256, (g, w, h) => {
    asphalt(g, w, h);
    g.fillStyle = "#c9c4b8"; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
    g.fillStyle = "#e8e6df"; g.fillRect(10, 0, 2, h); g.fillRect(w - 12, 0, 2, h);
    for (let v = 0; v < h; v += 64) g.fillRect(w / 2 - 1.5, v, 3, 32);
  }));
  function ribbon(out, pts, width, yFn, yOff) {
    const base = out.p.length / 3;
    let v = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1];
      const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i > 0) v += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      for (const s of [-1, 1]) {
        const x = p[0] - tz * s * width / 2, z = p[1] + tx * s * width / 2;
        out.p.push(x, yFn(x, z) + yOff, z); out.n.push(0, 1, 0); out.u.push(s < 0 ? 0 : 1, v / out.rep);
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const A = base + i * 2, B = A + 1, C = A + 2, D = A + 3;
      out.i.push(A, B, C, B, D, C);
    }
  }
  const meshFrom = (out, material) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(out.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(out.u, 2));
    g.setIndex(out.i);
    const m = new THREE.Mesh(g, material);
    scene.add(m);
    return m;
  };
  const PERP_Z = [-318, -270, -222, -175, -128, -80, -38, 15, 55];   // Lê Thánh Tôn, Yersin, 23/10 … (simplified grid)
  const PAR_D = [60, 100];                                              // streets parallel to the beach
  const ROAD_Z0 = -362, ROAD_Z1 = 258;
  {
    const tp = { p: [], n: [], u: [], i: [], rep: 16 };
    const pts = [];
    for (let z = ROAD_Z0; z <= ROAD_Z1; z += 3) pts.push([tpX(z), z]);
    ribbon(tp, pts, TP_W, tpRoadY, 0.3);
    meshFrom(tp, tranPhuMat);

    const st = { p: [], n: [], u: [], i: [], rep: 14 };
    for (const d of PAR_D) {
      const p = [];
      for (let z = PERP_Z[0] - 3.5; z <= PERP_Z[PERP_Z.length - 1] + 3.5; z += 5) p.push([coast(z) + d, z]);
      ribbon(st, p, 7, heightAt, 0.24);
    }
    for (const z of PERP_Z) {
      const p = [];
      const dEnd = z === LONG_SON.z ? 106 : PAR_D[1] + 3.5;   // 23/10 runs on towards Long Sơn
      for (let d = TP_D + TP_W / 2 - 0.3; d <= dEnd; d += 4) p.push([coast(z) + d, z]);
      ribbon(st, p, 7, heightAt, 0.22);
    }
    meshFrom(st, streetMat);
  }

  // Xóm Bóng bridge over the Cái river
  {
    const zA = RZ_TP - HW_TP - 10, zB = RZ_TP + HW_TP + 10, zc = (zA + zB) / 2, len = zB - zA;
    const g = new THREE.Group();
    const concrete = new THREE.MeshStandardMaterial({ color: 0xbdb8ae, roughness: 0.85 });
    const rail = new THREE.MeshStandardMaterial({ color: 0x5b6670, roughness: 0.6, metalness: 0.4 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(12.6, 1.2, len), concrete);
    slab.position.y = 2.8 - 0.35;
    g.add(slab);
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1, len), rail);
      r.position.set(s * 6.1, 3.55, 0); g.add(r);
      for (let z = -len / 2 + 6; z < len / 2 - 4; z += 9) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 7, 10), concrete);
        pier.position.set(s * 3.5, -1.6, z); g.add(pier);
      }
    }
    g.position.set(tpX(zc), 0, zc);
    g.rotation.y = Math.atan2(tpX(zB) - tpX(zA), len);
    scene.add(g);
  }

  await report(0.5);
  /* ---------------- City (merged, textured, lit windows) ---------------- */
  function facadeTextures(wall, glass) {
    const lit = [];
    const map = canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = wall; g.fillRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) {
        g.fillStyle = "rgba(0,0,0,0.06)"; g.fillRect(0, r * 24 + 21, w, 3); // floor line
        for (let c = 0; c < 8; c++) {
          g.fillStyle = glass; g.fillRect(c * 32 + 7, r * 24 + 5, 18, 13);
          lit.push(rnd() < 0.45);
        }
      }
    });
    const emissive = canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
      let k = 0;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        if (lit[k++]) { g.fillStyle = ["#ffcf8a", "#ffe2b0", "#ffd49a", "#cfe6ff"][(r + c) % 4]; g.fillRect(c * 32 + 7, r * 24 + 5, 18, 13); }
      }
    });
    return { map, emissive };
  }
  const facadeVariants = [facadeTextures("#efe8dc", "#3e5566"), facadeTextures("#f7f5f0", "#4a6475"), facadeTextures("#dfe6e8", "#2f4757"), facadeTextures("#f3dfb8", "#405868"), facadeTextures("#e9cfc2", "#354b5a")]
    .map(({ map, emissive }) => new THREE.MeshStandardMaterial({ map, emissiveMap: emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.75, metalness: 0.05 }));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9a9690, roughness: 0.9 });
  const wallData = facadeVariants.map(() => ({ p: [], n: [], u: [] }));
  const roofData = { p: [], n: [], u: [] };
  const clearOf = (x, z, pad) =>
    Math.abs(z - riverZ(x)) > riverHW(x) + 8 + pad &&
    HILLS.every((hl) => Math.hypot(x - hl.x, z - hl.z) > (hl.clear ?? hl.base + 5) + pad) &&   // church grounds / temple parks
    Math.hypot(x - CHO_DAM.x, z - CHO_DAM.z) > CHO_DAM.r + pad;                                  // Chợ Đầm market square
  function addBuilding(x, z, w, dd, h) {
    if (!clearOf(x, z, Math.max(w, dd) / 2)) return;
    const y0 = Math.min(heightAt(x - w / 2, z - dd / 2), heightAt(x + w / 2, z - dd / 2), heightAt(x - w / 2, z + dd / 2), heightAt(x + w / 2, z + dd / 2));
    if (y0 > 8) return;
    const box = new THREE.BoxGeometry(w, h, dd).toNonIndexed();
    box.translate(x, y0 - 1 + h / 2, z);
    const P = box.attributes.position.array, Nn = box.attributes.normal.array, U = box.attributes.uv.array;
    const faceW = [dd, dd, w, w, w, w];
    const wall = wallData[Math.floor(rnd() * wallData.length)];
    for (let f = 0; f < 6; f++) {
      if (f === 3) continue; // bottom
      const target = f === 2 ? roofData : wall;
      for (let v = f * 6; v < f * 6 + 6; v++) {
        target.p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
        target.n.push(Nn[v * 3], Nn[v * 3 + 1], Nn[v * 3 + 2]);
        if (f === 2) target.u.push(U[v * 2], U[v * 2 + 1]);
        else target.u.push(U[v * 2] * faceW[f] / 20, U[v * 2 + 1] * h / 15);
      }
    }
  }
  function fillBlock(d0, d1, z0, z1, hMin, hMax, skip, mult = 1, towers = false) {
    for (let d = d0; d < d1 - 5;) {
      const dep = Math.min(d1 - d, 9 + rnd() * 9);
      for (let z = z0; z < z1 - 5;) {
        const wz = Math.min(z1 - z, 7 + rnd() * 8);
        if (rnd() > skip) {
          let h = hMin + Math.pow(rnd(), 1.5) * (hMax - hMin);
          if (towers && rnd() < 0.12) h *= 1.5;   // the odd hotel tower
          const zc = z + wz / 2;
          addBuilding(coast(zc) + d + dep / 2, zc, dep - 1.8, wz - 1.8, h * mult);
        }
        z += wz;
      }
      d += dep;
    }
  }
  {
    const skip = isMobile ? 0.4 : 0.1;
    const edges = [-345, ...PERP_Z, 72];
    const ZONES = [[31, 56, 14, 32], [64, 96, 7, 18], [104, 142, 5, 11]];   // beachfront hotels → mid-rise → low-rise
    for (let i = 0; i < edges.length - 1; i++) {
      const z0 = edges[i] + (i === 0 ? 0 : 4.5), z1 = edges[i + 1] - (i + 1 === edges.length - 1 ? 0 : 4.5);
      ZONES.forEach(([d0, d1, h0, h1], k) => {
        const centre = k === 0 && z0 > -190 && z1 < 20 ? 1.3 : 1;   // tallest around Trầm Hương
        fillBlock(d0, d1, z0, z1, h0, h1, skip, centre, k === 0);
      });
    }
    fillBlock(30, 92, 96, 188, 4, 11, isMobile ? 0.55 : 0.3);   // Vĩnh Phước, north of the river
  }
  const buildMesh = (data, material) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(data.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(data.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(data.u, 2));
    scene.add(new THREE.Mesh(g, material));
  };
  wallData.forEach((d, i) => buildMesh(d, facadeVariants[i]));
  buildMesh(roofData, roofMat);

  /* ---------------- Street lamps + night lights ---------------- */
  const posts = [], glow = [];
  for (let z = ROAD_Z0 + 4; z < ROAD_Z1 - 2; z += isMobile ? 14 : 9) {
    for (const d of [TP_D - TP_W / 2 + 0.4, TP_D + TP_W / 2 - 0.4]) { const x = coast(z) + d; posts.push([x, tpRoadY(x, z), z]); }
  }
  for (const d of PAR_D) for (let z = PERP_Z[0]; z < PERP_Z[PERP_Z.length - 1]; z += 16) { const x = coast(z) + d + 3.8; posts.push([x, heightAt(x, z), z]); }
  for (const z of PERP_Z) for (let d = 32; d < PAR_D[1]; d += 16) { const x = coast(z) + d; posts.push([x, heightAt(x, z + 3.8), z + 3.8]); }
  for (const [x, y, z] of posts) glow.push(x, y + 5.3, z);
  // Vinpearl resort on Hòn Tre
  for (let n = 0, tries = 0; n < 90 && tries < 4000; tries++) {
    const x = -140 + rnd() * 60, z = -405 + rnd() * 120, y = heightAt(x, z);
    if (y > 0.8 && y < 12) { glow.push(x, y + 1.5, z); n++; }
  }
  {
    const postMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 5.3, 5).translate(0, 2.65, 0), new THREE.MeshStandardMaterial({ color: 0x3d4247, roughness: 0.5, metalness: 0.5 }), posts.length);
    const m = new THREE.Matrix4();
    posts.forEach(([x, y, z], i) => postMesh.setMatrixAt(i, m.makeTranslation(x, y, z)));
    scene.add(postMesh);
  }
  const lampGeo = new THREE.BufferGeometry();
  lampGeo.setAttribute("position", new THREE.Float32BufferAttribute(glow, 3));
  const lampMat = new THREE.PointsMaterial({ map: glowTex, color: 0xffc77a, size: 6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  scene.add(new THREE.Points(lampGeo, lampMat));

  await report(0.58);
  /* ---------------- Landmarks ---------------- */
  const brickTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#6e3520"; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) for (let c = -1; c < 9; c++) {
      const s = 0.8 + rnd() * 0.35;
      g.fillStyle = `rgb(${Math.round(168 * s)},${Math.round(84 * s)},${Math.round(52 * s)})`;
      g.fillRect(c * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
    }
  });
  const brick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.92 });
  const brickDark = new THREE.MeshStandardMaterial({ map: brickTex, color: 0xb08a7a, roughness: 0.95 });
  const loader = new GLTFLoader();
  async function tryGLB(file, holder, height, onLoad) {
    try {
      const r = await fetch(MODEL_DIR + file, { method: "HEAD" });
      if (!r.ok) return;
      const gltf = await loader.loadAsync(MODEL_DIR + file);
      const m = gltf.scene;
      const box = new THREE.Box3().setFromObject(m);
      m.scale.setScalar(height / (box.getSize(new THREE.Vector3()).y || 1));
      box.setFromObject(m);
      const c = box.getCenter(new THREE.Vector3());
      m.position.set(-c.x, -box.min.y, -c.z);
      m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
      holder.clear();
      holder.add(m);
      if (onLoad) onLoad(m);
    } catch (e) { /* keep built-in model */ }
  }
  const addMesh = (parent, geo, material, x, y, z) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); parent.add(m); return m; };
  const LANDMARK_OBJ = {};   // id → Object3D, clickable in explore mode
  function fitFootprint(m, maxSpan) {   // after tryGLB: keep the base inside the plaza, re-centred on the holder
    m.parent.updateWorldMatrix(true, false);   // the holder may not have been rendered yet
    m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), size = b.getSize(new THREE.Vector3());
    const k = Math.min(1, maxSpan / Math.max(size.x, size.z));
    if (k < 1) m.scale.multiplyScalar(k);
    m.updateMatrixWorld(true);
    b.setFromObject(m);
    const c = b.getCenter(new THREE.Vector3()), base = m.parent.worldToLocal(new THREE.Vector3(c.x, b.min.y, c.z));
    m.position.sub(base);
  }

  // Po Nagar
  {
    const holder = new THREE.Group();
    const tower = (x, z, s) => {
      const t = new THREE.Group();
      addMesh(t, new THREE.BoxGeometry(5, 6, 5), brick, 0, 3, 0);
      addMesh(t, new THREE.BoxGeometry(5.7, 0.5, 5.7), brickDark, 0, 6.2, 0);
      addMesh(t, new THREE.BoxGeometry(4, 2.4, 4), brick, 0, 7.6, 0);
      addMesh(t, new THREE.BoxGeometry(4.5, 0.4, 4.5), brickDark, 0, 8.9, 0);
      addMesh(t, new THREE.BoxGeometry(3, 1.8, 3), brick, 0, 9.9, 0);
      addMesh(t, new THREE.ConeGeometry(2.1, 3, 4), brick, 0, 12.3, 0).rotation.y = Math.PI / 4;
      t.position.set(x, 0, z); t.scale.setScalar(s); holder.add(t);
    };
    tower(0, -1.5, 1.05); tower(-6.5, 1, 0.68); tower(6.5, 1.5, 0.72);
    holder.position.set(PO_NAGAR.x, HILLS[0].Y + 0.15, PO_NAGAR.z);
    holder.rotation.y = -Math.PI / 2;
    scene.add(holder);
    LANDMARK_OBJ.ponagar = holder;
    tryGLB("ponagar.glb", holder, 14);
  }
  // Long Sơn white Buddha
  {
    const holder = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.55 });
    addMesh(holder, new THREE.CylinderGeometry(3.4, 3.8, 1.4, 24), new THREE.MeshStandardMaterial({ color: 0xead2cc, roughness: 0.6 }), 0, 0.7, 0);
    addMesh(holder, new THREE.CylinderGeometry(2.8, 3, 1.6, 24), stone, 0, 2.2, 0).scale.z = 0.85;
    addMesh(holder, new THREE.SphereGeometry(2, 24, 18), stone, 0, 4.6, 0).scale.set(1, 1.35, 0.85);
    addMesh(holder, new THREE.SphereGeometry(1.05, 24, 18), stone, 0, 7.8, 0);
    addMesh(holder, new THREE.SphereGeometry(0.45, 16, 12), stone, 0, 8.9, 0);
    holder.position.set(LONG_SON.x, HILLS[1].Y + 0.15, LONG_SON.z);
    holder.rotation.y = -Math.PI / 2;
    holder.scale.setScalar(1.4);
    scene.add(holder);
    LANDMARK_OBJ.longson = holder;
    tryGLB("longson-buddha.glb", holder, 9.5);
  }
  // Trầm Hương tower (glows at night)
  const towerGlow = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb347, emissiveIntensity: 0 });
  let towerHalo = null;
  {
    const holder = new THREE.Group();
    addMesh(holder, new THREE.CylinderGeometry(1.6, 2.6, 13, 16), new THREE.MeshStandardMaterial({ color: 0xece2cb, roughness: 0.6 }), 0, 6.5, 0);
    const petalMat = new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.7 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = addMesh(holder, new THREE.ConeGeometry(1, 4.4, 10), petalMat, Math.cos(a) * 1.6, 14.5, Math.sin(a) * 1.6);
      p.rotation.z = -Math.cos(a) * 0.45; p.rotation.x = Math.sin(a) * 0.45;
    }
    addMesh(holder, new THREE.SphereGeometry(1.2, 16, 12), towerGlow, 0, 15, 0);
    addMesh(holder, new THREE.CylinderGeometry(6, 6.4, 0.6, 24), new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.8 }), 0, 0.1, 0); // plaza
    holder.scale.setScalar(0.75);
    holder.position.set(TRAM_HUONG.x, heightAt(TRAM_HUONG.x, TRAM_HUONG.z), TRAM_HUONG.z);
    scene.add(holder);
    LANDMARK_OBJ.tramhuong = holder;
    tryGLB("tramhuong-tower.glb", holder, 16, () => {
      // keep the night glow at the top of the tower once the real model replaces the simple one
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: canvasTex(64, 64, (g, w, h) => {
          g.clearRect(0, 0, w, h);
          const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
          grd.addColorStop(0, "rgba(255,236,190,1)"); grd.addColorStop(0.3, "rgba(255,180,80,.55)"); grd.addColorStop(1, "rgba(255,150,60,0)");
          g.fillStyle = grd; g.fillRect(0, 0, w, h);
        }),
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0,
      }));
      halo.position.set(0, 14.5, 0); halo.scale.setScalar(9);
      holder.add(halo);
      towerHalo = halo;
    });
  }
  // Stone Church (Nhà thờ Núi): grey gothic nave + bell tower, facing the sea
  {
    const g = new THREE.Group();
    const stoneC = new THREE.MeshStandardMaterial({ color: 0x9b958b, roughness: 0.9 });
    const roofC = new THREE.MeshStandardMaterial({ color: 0x55595f, roughness: 0.8 });
    addMesh(g, new THREE.BoxGeometry(18, 7, 7.5), stoneC, 10, 3.5, 0);
    const tri = new THREE.Shape([new THREE.Vector2(-4.1, 0), new THREE.Vector2(4.1, 0), new THREE.Vector2(0, 3.4)]);
    const roof = addMesh(g, new THREE.ExtrudeGeometry(tri, { depth: 18, bevelEnabled: false }), roofC, 1, 7, 0);
    roof.rotation.y = Math.PI / 2;
    addMesh(g, new THREE.BoxGeometry(4.6, 17, 4.6), stoneC, 0, 8.5, 0);
    addMesh(g, new THREE.ConeGeometry(2.7, 7.5, 4), roofC, 0, 20.7, 0).rotation.y = Math.PI / 4;
    for (const [px, pz] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) addMesh(g, new THREE.ConeGeometry(0.45, 2.4, 4), stoneC, px, 18.2, pz);
    addMesh(g, new THREE.BoxGeometry(0.25, 2.2, 0.25), roofC, 0, 25.4, 0);
    addMesh(g, new THREE.BoxGeometry(0.25, 0.25, 1.3), roofC, 0, 25.8, 0);
    g.scale.setScalar(0.85);
    g.position.set(-7, 0, 0);
    const holder = new THREE.Group();
    holder.add(g);
    holder.position.set(CATHEDRAL.x, HILLS[2].Y + 0.1, CATHEDRAL.z);
    scene.add(holder);
    LANDMARK_OBJ.church = holder;
    // AI model: bell tower + entrance face the camera (+z) in the model → turn them towards the sea (−x)
    tryGLB("stone-church.glb", holder, 17, (m) => { m.rotation.y = -Math.PI / 2; fitFootprint(m, 18.5); });
  }
  // Hill dressing: paved summits (with a retaining rim), stone stairways facing the city, lanterns
  {
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x8f877b, roughness: 0.95 });
    const stepMat = new THREE.MeshStandardMaterial({ color: 0xa79f92, roughness: 0.95 });
    const steps = [], lanterns = [];
    HILLS.forEach((hl, k) => {
      const pave = addMesh(scene, new THREE.CylinderGeometry(hl.top + 0.6, hl.top + 0.9, 0.5, 40), new THREE.MeshStandardMaterial({ color: hl.pave, roughness: 0.9 }), hl.x, hl.Y - 0.1, hl.z);
      pave.receiveShadow = true;
      const rim = addMesh(scene, new THREE.TorusGeometry(hl.top + 0.6, 0.22, 6, 48), rimMat, hl.x, hl.Y + 0.25, hl.z);
      rim.rotation.x = Math.PI / 2;
      // stairway down the sea-facing (−x) side
      const width = [4, 3.2, 3][k];
      for (let r = hl.top + 0.9; r < hl.base * 1.05; r += 1.3) {
        const x = hl.x - r, z = hl.z;
        const y = Math.max(heightAt(x, z - width / 2), heightAt(x, z + width / 2), heightAt(x, z));
        if (hl.Y - y < 0.3 && r > hl.top + 2) continue;
        steps.push([x, y + 0.12, z, width]);
        if (k < 2 && Math.round(r / 1.3) % 4 === 0) for (const s of [-1, 1]) lanterns.push(x, y + 1.3, z + s * (width / 2 + 0.5));
      }
    });
    const stairMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 3, 1).translate(0, -1.5, 0), stepMat, steps.length);
    const m = new THREE.Matrix4();
    steps.forEach(([x, y, z, w], i) => stairMesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, w))));
    scene.add(stairMesh);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(lanterns, 3));
    scene.add(new THREE.Points(lg, lampMat));

    // Long Sơn pagoda main hall at the foot of the stairs (two-tier curved roof)
    const hall = new THREE.Group();
    const roofMatP = new THREE.MeshStandardMaterial({ color: 0x9c4a2c, roughness: 0.7, side: THREE.DoubleSide });
    const wallP = new THREE.MeshStandardMaterial({ color: 0xf1e6cf, roughness: 0.8 });
    addMesh(hall, new THREE.BoxGeometry(9, 4.5, 14), wallP, 0, 2.25, 0);
    const roofA = addMesh(hall, new THREE.ConeGeometry(9.4, 3.2, 4, 1, true), roofMatP, 0, 6, 0);
    roofA.rotation.y = Math.PI / 4; roofA.scale.set(0.82, 1, 1.25);
    addMesh(hall, new THREE.BoxGeometry(6, 2, 9), wallP, 0, 7.4, 0);
    const roofB = addMesh(hall, new THREE.ConeGeometry(6.6, 2.6, 4, 1, true), roofMatP, 0, 9.4, 0);
    roofB.rotation.y = Math.PI / 4; roofB.scale.set(0.8, 1, 1.25);
    const hx = coast(LONG_SON.z) + 111, hz = LONG_SON.z;
    hall.position.set(hx, Math.min(heightAt(hx - 4.5, hz), heightAt(hx + 4.5, hz)) - 0.2, hz);
    scene.add(hall);
  }
  // Hòn Chồng: granite boulders on the northern headland (with the famous balanced rock)
  {
    const granite = new THREE.MeshStandardMaterial({ color: 0x8a7e70, roughness: 0.85, flatShading: true });
    const rockGeo = new THREE.IcosahedronGeometry(1, 1);
    const xc = coast(HON_CHONG_Z);
    const place = (x, z, s, lift = 0) => {
      const r = addMesh(scene, rockGeo, granite, x, Math.max(heightAt(x, z), -1.5) + s * 0.45 + lift, z);
      r.scale.set(s * (0.9 + rnd() * 0.4), s * (0.7 + rnd() * 0.3), s * (0.9 + rnd() * 0.4));
      r.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      return r;
    };
    const before = scene.children.length;
    for (let i = 0; i < 16; i++) place(xc - 6 + rnd() * 16, HON_CHONG_Z - 14 + rnd() * 28, 2.5 + rnd() * 4.5);
    place(xc + 1, HON_CHONG_Z + 2, 5.5);
    place(xc + 1.5, HON_CHONG_Z + 2.5, 3.6, 7.2);   // the balanced boulder
    const rocks = scene.children.splice(before);      // gather the built-in boulders into one holder
    const holder = new THREE.Group();
    rocks.forEach((r) => holder.add(r));
    scene.add(holder);
    LANDMARK_OBJ.honchong = holder;
    const hc = new THREE.Group();
    hc.position.set(xc + 1, Math.max(heightAt(xc + 1, HON_CHONG_Z), -1.2) - 0.6, HON_CHONG_Z);
    tryGLB("hon-chong.glb", hc, 14, (m) => {
      m.rotation.y = Math.PI * 0.5;   // the balanced boulder faces the sea
      fitFootprint(m, 34);
      holder.clear();
      holder.add(hc);
    });
    scene.add(hc);
  }

  // Chợ Đầm: round market with a lotus-petal roof, on its square between the two parallel streets
  {
    const holder = new THREE.Group();
    const wallM = new THREE.MeshStandardMaterial({ color: 0xeee2c2, roughness: 0.8 });
    const roofM = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.6 });
    addMesh(holder, new THREE.CylinderGeometry(10, 10.5, 9, 32), wallM, 0, 4.5, 0);
    for (let i = 0; i < 16; i++) {   // ring of petal canopies
      const a = (i / 16) * Math.PI * 2;
      const pe = addMesh(holder, new THREE.SphereGeometry(3.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), roofM, Math.cos(a) * 7.8, 9.2, Math.sin(a) * 7.8);
      pe.scale.set(1, 0.55, 0.7); pe.rotation.y = -a;
    }
    addMesh(holder, new THREE.CylinderGeometry(13.5, 14, 0.4, 40), new THREE.MeshStandardMaterial({ color: 0xbdb5a6, roughness: 0.95 }), 0, 0.15, 0);   // market square
    const y0 = Math.min(heightAt(CHO_DAM.x - 11, CHO_DAM.z), heightAt(CHO_DAM.x + 11, CHO_DAM.z), heightAt(CHO_DAM.x, CHO_DAM.z - 11), heightAt(CHO_DAM.x, CHO_DAM.z + 11));
    holder.position.set(CHO_DAM.x, y0 - 0.1, CHO_DAM.z);
    scene.add(holder);
    LANDMARK_OBJ.chodam = holder;
    const plaza = holder.children[holder.children.length - 1];
    tryGLB("cho-dam.glb", holder, 10, (m) => { fitFootprint(m, 22); holder.add(plaza); });
  }

  /* ---------------- Sea cable car (Cầu Đá → Hòn Tre): lattice towers, cabins, stations ---------------- */
  const UP = new THREE.Vector3(0, 1, 0);
  function beamGeo(a, b, r, seg = 5) {
    const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3().subVectors(b, a).normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return g;
  }
  function boxUV(w, h, d) {   // box whose side UVs tile the facade texture by size
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
    const faceW = [d, d, w, w, w, w];
    for (let f = 0; f < 6; f++) for (let v = f * 4; v < f * 4 + 4; v++) {
      if (f === 2 || f === 3) uv.setXY(v, 0.02, 0.02);
      else uv.setXY(v, uv.getX(v) * faceW[f] / 20, uv.getY(v) * h / 15);
    }
    return g;
  }
  const nightMats = [];   // emissive materials that light up after dusk: [material, strength]
  const gondolas = [];
  let cablePaths = [], towerLightMat, towerLightGeo, towerLightY = [], towerLightK = [];
  {
    const white = new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.55 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.45, metalness: 0.55 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0xa9a59c, roughness: 0.9 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x27414f, roughness: 0.15, metalness: 0.6, emissive: 0xffd9a0, emissiveIntensity: 0 });
    nightMats.push([glass, 0.9]);

    const st = new THREE.Vector3(coast(CAU_DA_Z) + 4, 0, CAU_DA_Z);
    const en = new THREE.Vector3(-100, 0, -340);
    const stBase = heightAt(st.x, st.z), enBase = heightAt(en.x, en.z);
    st.y = stBase + 7.5; en.y = enBase + 7.5;

    // stations: white hall with a vaulted roof, glazed end where the cables enter
    function station(p, base, dir) {
      const g = new THREE.Group();
      addMesh(g, new THREE.BoxGeometry(12, 6, 13), white, 0, 3, 0);
      const roof = addMesh(g, new THREE.CylinderGeometry(7, 7, 14, 20, 1, false, -Math.PI / 2, Math.PI), white, 0, 6, 0);
      roof.rotation.x = -Math.PI / 2; roof.scale.set(1, 1, 0.45);
      addMesh(g, new THREE.BoxGeometry(0.4, 4.4, 11), glass, dir * 6.05, 3.6, 0);
      addMesh(g, new THREE.BoxGeometry(12.6, 0.5, 13.6), concrete, 0, 0.2, 0);
      for (const s of [-1, 1]) addMesh(g, new THREE.TorusGeometry(1, 0.18, 6, 16), steel, dir * 5, 7.3, s * 1.3);
      g.position.set(p.x - dir * 4, base - 0.3, p.z);
      scene.add(g);
    }
    station(st, stBase, -1);
    station(en, enBase, 1);
    addMesh(scene, new THREE.BoxGeometry(22, 1, 3.5), concrete, coast(-322) - 9, 0.9, -322);   // Cầu Đá pier

    // lattice towers standing in the sea (Eiffel-style, white steel)
    const supports = [st];
    const tops = [44, 52, 44];
    const lights = [];
    [0.26, 0.52, 0.77].forEach((f, k) => {
      const p = new THREE.Vector3().lerpVectors(st, en, f);
      const top = tops[k], geos = [];
      const half = (y) => THREE.MathUtils.lerp(4, 0.9, Math.pow((y + 3) / (top + 3), 0.8));
      const corner = (y, sx, sz) => new THREE.Vector3(p.x + sx * half(y), y, p.z + sz * half(y));
      const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const levels = isMobile ? 6 : 9;
      for (let i = 0; i < levels; i++) {
        const y0 = -3 + (i * (top + 3)) / levels, y1 = -3 + ((i + 1) * (top + 3)) / levels;
        for (let c = 0; c < 4; c++) {
          const [ax, az] = C[c], [bx, bz] = C[(c + 1) % 4];
          geos.push(beamGeo(corner(y0, ax, az), corner(y1, ax, az), 0.26));
          geos.push(beamGeo(corner(y1, ax, az), corner(y1, bx, bz), 0.12));
          geos.push(beamGeo(corner(y0, ax, az), corner(y1, bx, bz), 0.07, 4));
          geos.push(beamGeo(corner(y0, bx, bz), corner(y1, ax, az), 0.07, 4));
        }
      }
      const arm = new THREE.BoxGeometry(1.4, 0.9, 6.2); arm.translate(p.x, top + 0.45, p.z); geos.push(arm);
      for (const s of [-1.3, 1.3]) {
        const wheel = new THREE.TorusGeometry(0.8, 0.16, 6, 16); wheel.translate(p.x, top + 1.1, p.z + s); geos.push(wheel);
      }
      scene.add(new THREE.Mesh(mergeGeometries(geos), steel));
      addMesh(scene, new THREE.CylinderGeometry(4.6, 5.2, 5, 16), concrete, p.x, -1.6, p.z);   // foundation
      // LED strings running up the four legs
      for (let y = 1.5; y < top; y += 2.2) for (const [sx, sz] of C) {
        const c = corner(y, sx * 1.08, sz * 1.08);
        lights.push(c.x, c.y, c.z); towerLightY.push(y / top); towerLightK.push(k);
      }
      p.y = top + 1.9;
      supports.push(p);
    });
    supports.push(en);

    // two loops of rope (track + haul) on each side, sagging between supports
    const ropeMat = new THREE.LineBasicMaterial({ color: 0x262b31 });
    for (const off of [1.3, -1.3]) {
      const pts = [];
      for (let i = 0; i < supports.length - 1; i++) {
        const a = supports[i], b = supports[i + 1], L = a.distanceTo(b);
        for (let s = 0; s < 24; s++) {
          const t = s / 24, q = new THREE.Vector3().lerpVectors(a, b, t);
          q.y -= Math.sin(Math.PI * t) * L * 0.03; q.z += off;
          pts.push(q);
        }
      }
      pts.push(en.clone().setZ(en.z + off));
      const path = off > 0 ? pts : pts.slice().reverse();
      const cum = [0];
      for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + path[i].distanceTo(path[i - 1]));
      cablePaths.push({ pts: path, cum, len: cum[cum.length - 1] });
      for (const dy of [0, 0.45]) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map((v) => v.clone().setY(v.y + dy))), ropeMat));
    }

    // cabins: coloured body, wrap-around windows (glow at night), roof, hanger arm and grip
    const bodyCols = [0xd8443c, 0xf2efe8, 0x2f7fc1, 0xf0b62e].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.2 }));
    const nG = isMobile ? 8 : 18;
    for (let i = 0; i < nG; i++) {
      const g = new THREE.Group(), cab = new THREE.Group();
      addMesh(cab, new THREE.BoxGeometry(1.7, 1.1, 1.5), bodyCols[i % 4], 0, -3.3, 0);
      addMesh(cab, new THREE.BoxGeometry(1.74, 0.75, 1.54), glass, 0, -2.4, 0);
      addMesh(cab, new THREE.BoxGeometry(1.8, 0.22, 1.6), bodyCols[i % 4], 0, -1.95, 0);
      addMesh(cab, new THREE.BoxGeometry(0.12, 1.7, 0.12), steel, 0, -1, 0);
      addMesh(cab, new THREE.BoxGeometry(0.7, 0.3, 0.3), steel, 0, -0.1, 0);
      g.add(cab);
      g.userData = { path: cablePaths[i % 2], u: (Math.floor(i / 2) / Math.ceil(nG / 2) + (i % 2) * 0.03) % 1, cab, phase: rnd() * 6 };
      scene.add(g);
      gondolas.push(g);
    }

    towerLightGeo = new THREE.BufferGeometry();
    towerLightGeo.setAttribute("position", new THREE.Float32BufferAttribute(lights, 3));
    towerLightGeo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(lights.length), 3));
    towerLightMat = new THREE.PointsMaterial({ map: glowTex, vertexColors: true, size: 3.2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    scene.add(new THREE.Points(towerLightGeo, towerLightMat));
  }
  function pathAt(path, u, out) {
    const L = u * path.len, { cum, pts } = path;
    let i = 0;
    while (i < cum.length - 2 && cum[i + 1] < L) i++;
    return out.lerpVectors(pts[i], pts[i + 1], (L - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]));
  }
  const _gp = new THREE.Vector3(), _gq = new THREE.Vector3(), _hsl = new THREE.Color();
  function updateCable(dt, time) {
    gondolas.forEach((g) => {
      const d = g.userData;
      d.u = (d.u + dt * 0.01) % 1;
      pathAt(d.path, d.u, g.position);
      pathAt(d.path, Math.min(1, d.u + 0.002), _gq);
      g.rotation.y = Math.atan2(_gq.x - g.position.x, _gq.z - g.position.z);
      d.cab.rotation.x = Math.sin(time * 1.3 + d.phase) * 0.04;   // gentle swing
    });
    if (towerLightMat.opacity > 0.01) {   // rainbow chase up the towers
      const col = towerLightGeo.attributes.color;
      for (let i = 0; i < col.count; i++) {
        const h = towerLightY[i] * 0.8 - time * 0.12 + towerLightK[i] * 0.33;
        _hsl.setHSL(h - Math.floor(h), 0.9, 0.6);
        col.setXYZ(i, _hsl.r, _hsl.g, _hsl.b);
      }
      col.needsUpdate = true;
    }
  }

  /* ---------------- Hòn Tre island resort ---------------- */
  let updateResort = () => {};
  {
    const wheelLightMat = new THREE.PointsMaterial({ map: glowTex, vertexColors: true, size: 2.4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const groundY = (x, z) => heightAt(x, z);
    const o = new THREE.Object3D();
    const place = (a, dist) => { const [x, z] = htPoint(a, dist); return { x, z, y: groundY(x, z), rotY: -a }; };   // local +x faces the city

    // Hotel: two long terraced blocks behind the beach, windows lit at night
    const hotelWall = facadeVariants[1], roofM = new THREE.MeshStandardMaterial({ color: 0x8d8880, roughness: 0.9 });
    for (const [a, len, h] of [[0.35, 26, 18], [0.58, 24, 14]]) {   // clear of the cable car terminal
      const p = place(a, 70);
      const g = new THREE.Group();
      const yb = Math.min(...[-1, 1].flatMap((s) => [-1, 1].map((t) => groundY(p.x + Math.cos(a) * s * 6 - Math.sin(a) * t * len / 2, p.z + Math.sin(a) * s * 6 + Math.cos(a) * t * len / 2))));
      const mats = [hotelWall, hotelWall, roofM, roofM, hotelWall, hotelWall];
      addMesh(g, boxUV(11, h, len), mats, 0, h / 2, 0);
      addMesh(g, boxUV(7, 6, len * 0.7), mats, -1.5, h + 3, 0);   // stepped top floors
      addMesh(g, new THREE.BoxGeometry(13, 0.6, len + 2), roofM, 0, 0.3, 0);
      g.position.set(p.x, yb - 1, p.z); g.rotation.y = p.rotY;
      scene.add(g);
    }
    // Pool + deck in front of the hotel
    {
      const p = place(0.43, 79.5);
      const g = new THREE.Group();
      addMesh(g, new THREE.BoxGeometry(7, 0.5, 18), new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.8 }), 0, 0, 0);
      const poolMat = new THREE.MeshStandardMaterial({ color: 0x3cc8e8, roughness: 0.1, metalness: 0.1, emissive: 0x1aa6d6, emissiveIntensity: 0 });
      nightMats.push([poolMat, 1.2]);
      addMesh(g, new THREE.BoxGeometry(4, 0.12, 14), poolMat, 0, 0.27, 0);
      g.position.set(p.x, Math.max(p.y, 1.2) + 0.1, p.z); g.rotation.y = p.rotY;
      scene.add(g);
    }
    // Villas with terracotta roofs scattered on the terraces
    {
      const spots = [];
      for (let t = 0; t < 400 && spots.length < (isMobile ? 18 : 36); t++) {
        const a = 0.08 + rnd() * 0.85, dist = 55 + rnd() * 21;
        if (a > 0.2 && a < 0.68 && dist > 63) continue;                                        // hotel
        const [x, z] = htPoint(a, dist);
        if (Math.hypot(x - COASTER.x, z - COASTER.z) < 20 || Math.hypot(x - WHEEL.x, z - WHEEL.z) < 13) continue;
        if (spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 6)) continue;
        spots.push([x, z, a]);
      }
      const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 2.6, 4.6).translate(0, 1.3, 0), new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.8 }), spots.length);
      const roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(3.6, 1.8, 4).rotateY(Math.PI / 4).translate(0, 3.5, 0), new THREE.MeshStandardMaterial({ color: 0xb5532f, roughness: 0.75 }), spots.length);
      const villaLights = [];
      spots.forEach(([x, z, a], i) => {
        o.position.set(x, groundY(x, z) - 0.4, z); o.rotation.set(0, -a, 0); o.scale.setScalar(1); o.updateMatrix();
        walls.setMatrixAt(i, o.matrix); roofs.setMatrixAt(i, o.matrix);
        villaLights.push(x + Math.cos(a) * 2.6, o.position.y + 1.4, z + Math.sin(a) * 2.6);
      });
      scene.add(walls, roofs);
      const vg = new THREE.BufferGeometry();
      vg.setAttribute("position", new THREE.Float32BufferAttribute(villaLights, 3));
      scene.add(new THREE.Points(vg, lampMat));
    }
    // Beach umbrellas + loungers on the resort beach
    {
      const spots = [];
      for (let a = 0.1; a < 0.92; a += isMobile ? 0.05 : 0.024) for (const dist of [86, 88.6]) if (rnd() > 0.25) spots.push(htPoint(a + (rnd() - 0.5) * 0.008, dist));
      const canopy = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 0.7, 8).translate(0, 2.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), spots.length);
      const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 4).translate(0, 1.2, 0), new THREE.MeshStandardMaterial({ color: 0xdddddd }), spots.length);
      const lounger = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.3, 2).translate(0.9, 0.25, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), spots.length);
      const cols = [new THREE.Color(0xf6f3ea), new THREE.Color(0x2f7fc1)];
      spots.forEach(([x, z], i) => {
        o.position.set(x, Math.max(groundY(x, z), 0.2) - 0.05, z); o.rotation.set(0, rnd() * 6, 0); o.updateMatrix();
        canopy.setMatrixAt(i, o.matrix); pole.setMatrixAt(i, o.matrix); lounger.setMatrixAt(i, o.matrix);
        canopy.setColorAt(i, cols[i % 2]);
      });
      scene.add(canopy, pole, lounger);
    }
    // Marina pier pointing at the city, with speedboats shuttling to Cầu Đá
    const pierA = 0.5, pierEnd = htPoint(pierA, 114);
    {
      const mid = htPoint(pierA, 100);
      const deck = new THREE.MeshStandardMaterial({ color: 0x9a7b5a, roughness: 0.9 });
      const g = new THREE.Group();
      addMesh(g, new THREE.BoxGeometry(28, 0.5, 3), deck, 0, 0, 0);
      addMesh(g, new THREE.BoxGeometry(3, 0.5, 12), deck, 14, 0, 0);
      for (let i = -12; i <= 14; i += 4) for (const s of [-1.3, 1.3]) addMesh(g, new THREE.CylinderGeometry(0.15, 0.15, 4, 5), deck, i, -1.8, s);
      g.position.set(mid[0], 1.1, mid[1]); g.rotation.y = -pierA;
      scene.add(g);
    }
    const ferries = [];
    {
      const A = new THREE.Vector3(pierEnd[0] + 4, 0, pierEnd[1] + 3), B = new THREE.Vector3(coast(-322) - 22, 0, -318);
      const hullM = new THREE.MeshStandardMaterial({ color: 0xf7f7f2, roughness: 0.35 });
      const wakeM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
      for (let i = 0; i < (isMobile ? 2 : 3); i++) {
        const g = new THREE.Group();
        addMesh(g, new THREE.BoxGeometry(1.9, 0.9, 5.2), hullM, 0, 0.4, 0);
        addMesh(g, new THREE.ConeGeometry(0.95, 1.6, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.6, 1), hullM, 0, 0.45, 3.3);
        addMesh(g, new THREE.BoxGeometry(1.5, 0.8, 1.8), new THREE.MeshStandardMaterial({ color: 0x24313b, roughness: 0.2, metalness: 0.5 }), 0, 1.2, 0.3);
        const wake = addMesh(g, new THREE.PlaneGeometry(2.2, 11), wakeM.clone(), 0, 0.08, -8);
        wake.rotation.x = -Math.PI / 2;
        g.userData = { t: i / 3, wake, A, B };
        scene.add(g);
        ferries.push(g);
      }
    }
    // Ferris wheel on the northern terrace, facing the city
    const wheel = new THREE.Group(), wheelRot = new THREE.Group(), wheelCabins = [];
    {
      const R = 10, HUB = 12.5, n = 18;
      const steelW = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4, metalness: 0.5 });
      const geos = [];
      for (const z of [-0.8, 0.8]) { const t = new THREE.TorusGeometry(R, 0.22, 6, 64); t.translate(0, 0, z); geos.push(t); }
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, rim = new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0);
        for (const z of [-0.8, 0.8]) geos.push(beamGeo(new THREE.Vector3(0, 0, z * 0.4), rim.clone().setZ(z), 0.07, 4));
      }
      wheelRot.add(new THREE.Mesh(mergeGeometries(geos), steelW));
      addMesh(wheelRot, new THREE.CylinderGeometry(0.8, 0.8, 2.4, 12).rotateX(Math.PI / 2), steelW, 0, 0, 0);
      const wl = [], wc = [];
      for (let k = 0; k < n * 2; k++) {
        const a = (k / (n * 2)) * Math.PI * 2; wl.push(Math.cos(a) * R, Math.sin(a) * R, 0.95);
        const c = new THREE.Color().setHSL(k / (n * 2), 0.9, 0.6); wc.push(c.r, c.g, c.b);
      }
      const wlg = new THREE.BufferGeometry();
      wlg.setAttribute("position", new THREE.Float32BufferAttribute(wl, 3));
      wlg.setAttribute("color", new THREE.Float32BufferAttribute(wc, 3));
      wheelRot.add(new THREE.Points(wlg, wheelLightMat));
      wheelRot.position.y = HUB;
      wheel.add(wheelRot);
      const legs = [];
      for (const sx of [-6, 6]) for (const sz of [-2.4, 2.4]) legs.push(beamGeo(new THREE.Vector3(sx, -1, sz), new THREE.Vector3(0, HUB, sz * 0.45), 0.28, 6));
      wheel.add(new THREE.Mesh(mergeGeometries(legs), steelW));
      const cabCols = [0xe94f64, 0x2f9fd8, 0xf2c230, 0x4fbf7a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
      for (let k = 0; k < n; k++) {
        const c = addMesh(wheel, new THREE.BoxGeometry(1.1, 1.3, 1.1), cabCols[k % 4], 0, 0, 0);
        c.userData.a0 = (k / n) * Math.PI * 2;
        wheelCabins.push(c);
      }
      wheel.position.set(WHEEL.x, groundY(WHEEL.x, WHEEL.z) - 0.3, WHEEL.z);
      wheel.rotation.y = Math.PI / 2 - WHEEL.a;
      scene.add(wheel);
    }
    // Roller coaster looping over the hill behind the resort
    const coasterCars = [];
    let coasterCurve;
    {
      const pts = [];
      let hb = 0;
      for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2, r = 13 + 4 * Math.sin(3 * t); hb = Math.max(hb, groundY(COASTER.x + Math.cos(t) * r, COASTER.z + Math.sin(t) * r)); }
      for (let i = 0; i < 24; i++) {
        const t = (i / 24) * Math.PI * 2, r = 13 + 4 * Math.sin(3 * t);
        pts.push(new THREE.Vector3(COASTER.x + Math.cos(t) * r, hb + 5 + 4.5 * Math.sin(2 * t) + 2 * Math.sin(5 * t + 1), COASTER.z + Math.sin(t) * r));
      }
      coasterCurve = new THREE.CatmullRomCurve3(pts, true);
      const trackM = new THREE.MeshStandardMaterial({ color: 0xd8343a, roughness: 0.4, metalness: 0.4 });
      for (const off of [-0.45, 0.45]) {
        const railPts = coasterCurve.getSpacedPoints(200).map((p, i, arr) => {
          const tan = arr[(i + 1) % arr.length].clone().sub(p).normalize();
          return p.clone().add(new THREE.Vector3(-tan.z, 0, tan.x).normalize().multiplyScalar(off));
        });
        scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts, true), 200, 0.14, 5, true), trackM));
      }
      const sup = [];
      coasterCurve.getSpacedPoints(36).forEach((p) => sup.push(beamGeo(new THREE.Vector3(p.x, groundY(p.x, p.z) - 1, p.z), new THREE.Vector3(p.x, p.y - 0.2, p.z), 0.13, 4)));
      scene.add(new THREE.Mesh(mergeGeometries(sup), new THREE.MeshStandardMaterial({ color: 0xbfbfbf, roughness: 0.5, metalness: 0.5 })));
      const carM = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.4 });
      for (let i = 0; i < 4; i++) { const c = addMesh(scene, new THREE.BoxGeometry(1.2, 0.8, 1.8), carM, 0, 0, 0); c.userData.k = i; coasterCars.push(c); }
    }
    // Hillside letters facing the city (glow at night)
    {
      const text = "HON TRE";
      const tangent = new THREE.Vector3(-Math.sin(SIGN.a), 0, Math.cos(SIGN.a));
      const offs = [...text].map((_, i) => (i - (text.length - 1) / 2) * 6.4);
      const baseY = Math.max(...offs.map((o2) => groundY(SIGN.x - tangent.x * o2, SIGN.z - tangent.z * o2))) + 4.2;   // one straight baseline
      const legM = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.6, metalness: 0.5 });
      let k = 0;
      for (const ch of text) {
        const off = (k - (text.length - 1) / 2) * 6.4; k++;
        if (ch === " ") continue;
        const tex = canvasTex(128, 128, (g, w, h) => {
          g.clearRect(0, 0, w, h);
          g.fillStyle = "#fff"; g.font = "bold 118px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
          g.fillText(ch, w / 2, h / 2 + 6);
        });
        tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
        const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, roughness: 0.6 });
        nightMats.push([m, 2.2]);
        const x = SIGN.x - tangent.x * off, z = SIGN.z - tangent.z * off;
        const letter = addMesh(scene, new THREE.PlaneGeometry(7, 7), m, x, baseY, z);
        for (const s2 of [-1.6, 1.6]) {   // steel legs down to the slope
          const lx = x - tangent.x * s2, lz = z - tangent.z * s2;
          addMesh(scene, new THREE.CylinderGeometry(0.12, 0.12, baseY - groundY(lx, lz) + 1, 5), legM, lx, (baseY + groundY(lx, lz)) / 2 - 1.5, lz);
        }
        letter.rotation.y = Math.PI / 2 - SIGN.a;
      }
    }

    const _p = new THREE.Vector3(), _q = new THREE.Vector3();
    updateResort = (dt, time, lit) => {
      nightMats.forEach(([m, s]) => (m.emissiveIntensity = lit * s));
      wheelLightMat.opacity = lit;
      if (reduceMotion && dt > 0) return;
      const phi = time * 0.08;
      wheelRot.rotation.z = phi;
      wheelCabins.forEach((c) => { const a = c.userData.a0 + phi; c.position.set(Math.cos(a) * 10, 12.5 + Math.sin(a) * 10 - 1, 0); });
      coasterCars.forEach((c) => {
        const u = (time * 0.05 + c.userData.k * 0.012) % 1;
        coasterCurve.getPointAt(u, _p); coasterCurve.getPointAt((u + 0.004) % 1, _q);
        c.position.copy(_p).y += 0.5; c.lookAt(_q.x, _q.y + 0.5, _q.z);
      });
      ferries.forEach((f) => {
        const d = f.userData;
        d.t = (d.t + dt * 0.018) % 2;
        const leg = d.t < 1 ? d.t : 2 - d.t, dir = d.t < 1 ? 1 : -1;
        const e = smooth(0, 1, Math.min(1, Math.max(0, (leg - 0.04) / 0.92)));
        f.position.lerpVectors(d.A, d.B, e);
        f.position.y = Math.sin(time * 2 + d.A.x) * 0.15;
        f.rotation.y = Math.atan2((d.B.x - d.A.x) * dir, (d.B.z - d.A.z) * dir);
        d.wake.material.opacity = 0.4 * Math.sin(Math.PI * e);
      });
    };
    updateResort(0, 0, 0);
  }

  const windU = { value: 0 };
  /* ---------------- Palms (instanced): Trần Phú park strip + beach ---------------- */
  {
    const spots = [];
    for (let z = ROAD_Z0; z < ROAD_Z1; z += (isMobile ? 9 : 5.5) + rnd() * 2) {
      if (Math.abs(z - RZ_TP) < HW_TP + 12) continue;
      spots.push([coast(z) + 11.5 + rnd() * 2.5, z]);
    }
    for (let i = 0; i < (isMobile ? 15 : 40); i++) {
      const z = -340 + rnd() * 400;
      if (Math.abs(z - RZ_TP) > HW_TP + 10) spots.push([coast(z) + 2 + rnd() * 8, z]);
    }
    for (let a = 0.12; a < 0.9; a += isMobile ? 0.07 : 0.035) spots.push(htPoint(a + rnd() * 0.01, 81 + rnd() * 3));   // Hòn Tre resort beach
    const frondTex = canvasTex(64, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = "#5f7d32"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
      for (let y = 6; y < h - 4; y += 6) {
        const len = (w / 2 - 2) * Math.sin((y / h) * Math.PI) + 4;
        g.strokeStyle = ["#3e7a33", "#4b8a3a", "#36692c"][y % 3];
        g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 - len, y + 10); g.stroke();
        g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + len, y + 10); g.stroke();
      }
    });
    const count = spots.length;
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 8, 7);
    trunkGeo.translate(0, 4, 0);
    const frondGeo = new THREE.PlaneGeometry(2, 5.5, 1, 4);
    frondGeo.translate(0, 2.75, 0);
    const p = frondGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const yy = p.getY(i); p.setZ(i, -0.05 * yy * yy); } // droop
    frondGeo.computeVertexNormals();
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x7d6446, roughness: 1 }), count);
    const frondMat = new THREE.MeshStandardMaterial({ map: frondTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
    frondMat.onBeforeCompile = (sh) => {   // fronds sway in the sea breeze, each palm out of step with the next
      sh.uniforms.uWind = windU;
      sh.vertexShader = "uniform float uWind;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.21;
        float bend = position.y * position.y * 0.012;
        transformed.x += sin(uWind * 1.7 + ph) * bend;
        transformed.z += (0.5 + 0.5 * sin(uWind * 1.1 + ph * 1.7)) * bend * 0.8;`);
    };
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, count * 8);
    const palm = new THREE.Object3D(), frond = new THREE.Object3D();
    palm.add(frond);
    spots.forEach(([x, z], i) => {
      palm.position.set(x, heightAt(x, z) - 0.2, z);
      palm.rotation.set((rnd() - 0.5) * 0.25, rnd() * 6.28, (rnd() - 0.5) * 0.25);
      palm.scale.setScalar(0.8 + rnd() * 0.5);
      palm.updateMatrixWorld();
      trunks.setMatrixAt(i, palm.matrixWorld);
      for (let k = 0; k < 8; k++) {
        frond.position.set(0, 8, 0);
        frond.rotation.set(0, (k / 8) * Math.PI * 2 + rnd() * 0.3, 0);
        frond.rotateX(1.0 + rnd() * 0.5);
        frond.updateMatrixWorld();
        fronds.setMatrixAt(i * 8 + k, frond.matrixWorld);
      }
    });
    scene.add(trunks, fronds);
  }

  await report(0.68);
  /* ---------------- Forests, street trees and rock outcrops (instanced) ---------------- */
  {
    const slopeY = (x, z) => { // y-component of the terrain normal
      const e = 2, dx = heightAt(x + e, z) - heightAt(x - e, z), dz = heightAt(x, z + e) - heightAt(x, z - e);
      return 2 * e / Math.hypot(dx, 2 * e, dz);
    };
    const trees = [];   // [x, y, z, scale, colourIndex]
    const rocks = [];
    const onRoadOrCity = (x, z) => {
      const d = x - coast(z);
      return cityMask(d, z) * smooth(24, 30, d) > 0.25;
    };
    // mainland hills & mountains
    const nMain = isMobile ? 900 : 2600, nIsl = isMobile ? 260 : 800;
    for (let n = 0, t = 0; n < nMain && t < nMain * 12; t++) {
      const x = 40 + rnd() * 700, z = -620 + rnd() * 1080;
      const y = heightAt(x, z), d = x - coast(z);
      if (y < 2 || d < 14 || Math.abs(z - riverZ(x)) < riverHW(x) + 1) continue;
      const hill = hillInfo(x, z);
      if (hill && hill.r < hill.hl.top + 2.5) continue;                        // keep summits clear
      if (hill && Math.abs(z - hill.hl.z) < 3.5 && x < hill.hl.x) continue;   // keep the stairway clear
      if (!hill && onRoadOrCity(x, z)) continue;
      const ny = slopeY(x, z);
      if (ny < (hill ? 0.45 : 0.5)) { if (!hill && rnd() < 0.3) rocks.push([x, y, z, 2 + rnd() * 4]); continue; }
      if (y > 170 && rnd() < smooth(170, 230, y)) continue;                    // thinner up high
      trees.push([x, y, z, (hill ? 1.3 : 2) + rnd() * (hill ? 1.1 : 2.2), Math.floor(rnd() * 5)]);
      n++;
    }
    // denser woods on the landmark hills (summit and stairway kept clear)
    HILLS.forEach((hl) => {
      for (let i = 0; i < (isMobile ? 25 : 70); i++) {
        const a = rnd() * 6.283, r = hl.top + 3.5 + rnd() * (hl.base - hl.top);
        const x = hl.x + Math.cos(a) * r, z = hl.z + Math.sin(a) * r;
        if ((Math.abs(z - hl.z) < 4 && x < hl.x) || !hillInfo(x, z) || onRoadOrCity(x, z) && r > hl.base) continue;
        trees.push([x, heightAt(x, z), z, 1.1 + rnd() * 0.9, Math.floor(rnd() * 5)]);
      }
    });
    // islands
    for (let n = 0, t = 0; n < nIsl && t < nIsl * 15; t++) {
      const [ix, iz, r] = ISLANDS[Math.floor(rnd() * ISLANDS.length)];
      const a = rnd() * 6.283, rr = Math.sqrt(rnd()) * r * 1.2, x = ix + Math.cos(a) * rr, z = iz + Math.sin(a) * rr;
      const y = heightAt(x, z);
      if (resortAt(x, z).w > 0.05 || Math.hypot(x - SIGN.x, z - SIGN.z) < 26) continue;   // resort grounds & hillside letters
      if (y < 1.5) { if (y > -1.5 && rnd() < 0.08) rocks.push([x, y, z, 1.5 + rnd() * 3]); continue; }
      if (slopeY(x, z) < 0.6) { if (rnd() < 0.3) rocks.push([x, y, z, 1.5 + rnd() * 3.5]); continue; }
      trees.push([x, y, z, 1.6 + rnd() * 2, Math.floor(rnd() * 5)]);
      n++;
    }
    // street trees along the cross streets, and trees lining the river banks
    for (const z of PERP_Z) for (let d = 31; d < PAR_D[1] - 4; d += isMobile ? 14 : 8) {
      for (const s of [-1, 1]) { const x = coast(z) + d, zz = z + s * 4.4; if (clearOf(x, zz, 0)) trees.push([x, heightAt(x, zz), zz, 1 + rnd() * 0.4, 5]); }
    }
    for (let x = CR + 30; x < CR + 420; x += isMobile ? 12 : 6) {
      for (const s of [-1, 1]) {
        const z = riverZ(x) + s * (riverHW(x) + 4 + rnd() * 3), y = heightAt(x, z);
        if (y > 0.6 && Math.abs(x - tpX(z)) > 9 && !onRoadOrCity(x, z)) trees.push([x, y, z, 1.2 + rnd() * 0.8, 5]);
      }
    }
    const greens = ["#2f5a2a", "#3b6a2f", "#28502a", "#4a7535", "#365f34", "#4f8a3a"].map((c) => new THREE.Color(c));
    const canopyGeo = new THREE.IcosahedronGeometry(1, 0);
    canopyGeo.scale(1, 1.15, 1).translate(0, 1.9, 0);
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 1.2, 5).translate(0, 0.6, 0);
    const canopies = new THREE.InstancedMesh(canopyGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), trees.length);
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }), trees.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    trees.forEach(([x, y, z, s, ci], i) => {
      o.position.set(x, y - 0.25, z);
      o.rotation.set(0, rnd() * 6.28, 0);
      o.scale.set(s * (0.85 + rnd() * 0.3), s * (0.8 + rnd() * 0.45), s * (0.85 + rnd() * 0.3));
      o.updateMatrix();
      canopies.setMatrixAt(i, o.matrix);
      trunks.setMatrixAt(i, o.matrix);
      canopies.setColorAt(i, c.copy(greens[ci]).multiplyScalar(0.85 + rnd() * 0.3));
    });
    scene.add(canopies, trunks);

    const rockMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x847b70, roughness: 0.95, flatShading: true }), rocks.length);
    rocks.forEach(([x, y, z, s], i) => {
      o.position.set(x, y - s * 0.3, z);
      o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      o.scale.set(s * (0.8 + rnd() * 0.6), s * (0.5 + rnd() * 0.4), s * (0.8 + rnd() * 0.6));
      o.updateMatrix();
      rockMesh.setMatrixAt(i, o.matrix);
    });
    scene.add(rockMesh);
  }

  await report(0.8);
  /* ---------------- Thatched beach umbrellas along Trần Phú beach ---------------- */
  {
    const spots = [];
    for (let z = -330; z < 58; z += isMobile ? 7 : 4.2) {
      if (Math.abs(z - TRAM_HUONG.z) < 10 || Math.abs(z - RZ_TP) < HW_TP + 14) continue;
      for (const d of [4.5, 8]) if (rnd() > 0.35) spots.push([coast(z) + d + (rnd() - 0.5), z + (rnd() - 0.5)]);
    }
    const canopy = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 0.9, 10).translate(0, 2.75, 0), new THREE.MeshStandardMaterial({ color: 0xc8a467, roughness: 1 }), spots.length);
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 5).translate(0, 1.3, 0), new THREE.MeshStandardMaterial({ color: 0x6b5338 }), spots.length);
    const m = new THREE.Matrix4();
    spots.forEach(([x, z], i) => { m.makeTranslation(x, heightAt(x, z) - 0.1, z); canopy.setMatrixAt(i, m); pole.setMatrixAt(i, m); });
    scene.add(canopy, pole);
  }

  /* ---------------- Surf: foam lines rolling onto Trần Phú beach and the headlands ---------------- */
  const foamU = { uTime: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) }, uOp: { value: 0.8 } };
  {
    const P = [], UV = [], I = [];
    const Z0 = -345, Z1 = 225, STEP = 2;
    let row = 0;
    for (let z = Z0; z <= Z1; z += STEP, row++) {
      const river = Math.abs(z - riverZ(coast(z))) < riverHW(coast(z)) + 2;   // no surf across the river mouth
      for (const [k, off] of [[0, -9], [1, 0.6]]) {
        P.push(coast(z) + off, 0.07, z);
        UV.push(k, (z - Z0) / 40, river ? 0 : 1);
      }
      if (row > 0) { const a = (row - 1) * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("uvw", new THREE.Float32BufferAttribute(UV, 3));
    g.setIndex(I);
    const foam = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: foamU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: `attribute vec3 uvw; varying vec3 vU; void main(){ vU = uvw; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uOp; uniform vec3 uCol; varying vec3 vU;
        float h(float n){ return fract(sin(n * 91.7) * 43758.5); }
        void main(){
          float u = vU.x, along = vU.y;
          float wob = sin(along * 9.0 + uTime * 0.7) * 0.05 + sin(along * 23.0 - uTime) * 0.03;
          float band = fract(uTime * 0.11 + u * 1.15 + wob + h(floor(along * 3.0)) * 0.3);   // waves roll towards the shore
          float line = smoothstep(0.80, 0.96, band) * smoothstep(1.0, 0.965, band);
          float edge = smoothstep(0.78, 0.97, u) * (0.55 + 0.45 * sin(uTime * 1.3 + along * 14.0));  // wash on the sand
          float lace = 0.6 + 0.4 * sin(along * 140.0 + u * 30.0 + uTime);
          float a = max(line * 0.85, edge * 0.7) * lace * smoothstep(0.0, 0.25, u) * vU.z;
          gl_FragColor = vec4(uCol, a * uOp);
          #include <colorspace_fragment>
        }`,
    }));
    foam.userData.noShadow = true;
    foam.frustumCulled = false;
    scene.add(foam);
  }

  /* ---------------- People strolling on Trần Phú beach ---------------- */
  const walkers = [];
  const walkerCount = isMobile ? 24 : 70;
  const wBody = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 0.85, 3, 8).translate(0, 0.75, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), walkerCount);
  const wHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 10, 8).translate(0, 1.6, 0), new THREE.MeshStandardMaterial({ color: 0xc08a62, roughness: 0.7 }), walkerCount);
  {
    const shirts = ["#f2f2ee", "#e8553f", "#2f7fc1", "#f2c14e", "#3ca37a", "#d46aa3", "#1f2a36", "#ff8f5a"].map((c) => new THREE.Color(c));
    for (let i = 0, t = 0; i < walkerCount && t < 2000; t++) {
      const z = -320 + rnd() * 370;
      if (Math.abs(z - RZ_TP) < HW_TP + 16 || Math.abs(z - TRAM_HUONG.z) < 8) continue;
      walkers.push({ z, d: 1.5 + rnd() * 8.5, dir: rnd() < 0.5 ? -1 : 1, speed: 0.9 + rnd() * 0.8, ph: rnd() * 6 });
      wBody.setColorAt(i, shirts[Math.floor(rnd() * shirts.length)]);
      i++;
    }
    scene.add(wBody, wHead);
  }
  const wObj = new THREE.Object3D();
  function updateWalkers(dt, time) {
    walkers.forEach((w, i) => {
      w.z += w.dir * w.speed * dt;
      if (w.z > 50 || w.z < -325 || Math.abs(w.z - RZ_TP) < HW_TP + 14) w.dir *= -1;   // turn back at the ends
      const x = coast(w.z) + w.d;
      wObj.position.set(x, Math.max(heightAt(x, w.z), 0.2) - 0.05 + Math.abs(Math.sin(time * 5 * w.speed + w.ph)) * 0.06, w.z);
      wObj.rotation.set(0, w.dir > 0 ? 0 : Math.PI, Math.sin(time * 5 * w.speed + w.ph) * 0.05);
      wObj.updateMatrix();
      wBody.setMatrixAt(i, wObj.matrix);
      wHead.setMatrixAt(i, wObj.matrix);
    });
    wBody.instanceMatrix.needsUpdate = wHead.instanceMatrix.needsUpdate = true;
  }
  updateWalkers(0, 0);

  /* ---------------- Traffic on Trần Phú (headlights + tail lights at night) ---------------- */
  const cars = [];
  const carCount = isMobile ? 26 : 64;
  const carBody = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 0.9, 4.2).translate(0, 0.75, 0), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.4 }), carCount);
  const carCabin = new THREE.InstancedMesh(new THREE.BoxGeometry(1.75, 0.75, 2.2).translate(0, 1.55, -0.3), new THREE.MeshStandardMaterial({ color: 0x24313b, roughness: 0.2, metalness: 0.6 }), carCount);
  {
    const paints = ["#f2f2ee", "#c9ccd0", "#1d1f22", "#b3262b", "#2a4f8f", "#f2f2ee", "#d9a521", "#7a8a90"].map((c) => new THREE.Color(c));
    const LANES = [-4, -1.6, 1.6, 4];   // sea side = northbound (drive on the right)
    for (let i = 0; i < carCount; i++) {
      const lane = LANES[i % 4];
      cars.push({ lane, dir: lane < 0 ? 1 : -1, s: ROAD_Z0 + rnd() * (ROAD_Z1 - ROAD_Z0), speed: 7 + rnd() * 6 });
      carBody.setColorAt(i, paints[Math.floor(rnd() * paints.length)]);
    }
    scene.add(carBody, carCabin);
  }
  const headPos = new Float32Array(carCount * 3), tailPos = new Float32Array(carCount * 3);
  const headGeo = new THREE.BufferGeometry(), tailGeo = new THREE.BufferGeometry();
  headGeo.setAttribute("position", new THREE.BufferAttribute(headPos, 3));
  tailGeo.setAttribute("position", new THREE.BufferAttribute(tailPos, 3));
  const headMat = new THREE.PointsMaterial({ map: glowTex, color: 0xfff1cf, size: 3.2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const tailMat = new THREE.PointsMaterial({ map: glowTex, color: 0xff2a18, size: 2.4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const headPts = new THREE.Points(headGeo, headMat), tailPts = new THREE.Points(tailGeo, tailMat);
  headPts.frustumCulled = tailPts.frustumCulled = false;
  scene.add(headPts, tailPts);
  const carObj = new THREE.Object3D();
  function updateCars(dt) {
    const span = ROAD_Z1 - ROAD_Z0 - 6;
    cars.forEach((c, i) => {
      c.s += c.dir * c.speed * dt;
      if (c.s > ROAD_Z1 - 3) c.s -= span; else if (c.s < ROAD_Z0 + 3) c.s += span;
      const z = c.s, slope = (coast(z + 1) - coast(z - 1)) / 2;
      const hx = c.dir * slope, hz = c.dir, hl = Math.hypot(hx, hz);
      const x = tpX(z) + c.lane, y = tpRoadY(x, z) + 0.3;
      carObj.position.set(x, y, z);
      carObj.rotation.set(0, Math.atan2(hx, hz), 0);
      carObj.updateMatrix();
      carBody.setMatrixAt(i, carObj.matrix);
      carCabin.setMatrixAt(i, carObj.matrix);
      const fx = hx / hl, fz = hz / hl;
      headPos.set([x + fx * 2.2, y + 0.8, z + fz * 2.2], i * 3);
      tailPos.set([x - fx * 2.2, y + 0.9, z - fz * 2.2], i * 3);
    });
    carBody.instanceMatrix.needsUpdate = carCabin.instanceMatrix.needsUpdate = true;
    headGeo.attributes.position.needsUpdate = tailGeo.attributes.position.needsUpdate = true;
  }
  updateCars(0);

  /* ---------------- Boats ---------------- */
  const boats = [];
  {
    const hull = new THREE.MeshStandardMaterial({ color: 0x24506e, roughness: 0.6 });
    const cabin = new THREE.MeshStandardMaterial({ color: 0xf3f0ea, roughness: 0.5 });
    const basket = new THREE.MeshStandardMaterial({ color: 0x4e3a25, roughness: 0.9 });
    const nBoats = isMobile ? 9 : 18;
    for (let i = 0, tries = 0; i < nBoats && tries < 500; tries++) {
      // a few moored at Cầu Đá port, the rest out in the bay
      const z = i < 4 ? -335 + rnd() * 30 : -300 + rnd() * 420;
      const x = i < 4 ? coast(z) - 12 - rnd() * 20 : coast(z) - 25 - rnd() * 170;
      if (heightAt(x, z) > -3) continue;
      const g = new THREE.Group();
      if (i % 3 === 0) {
        addMesh(g, new THREE.SphereGeometry(1.4, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), basket, 0, 0.5, 0).scale.y = 0.6;
      } else {
        addMesh(g, new THREE.BoxGeometry(7, 1.4, 2.4), hull, 0, 0.3, 0);
        addMesh(g, new THREE.BoxGeometry(2.4, 1.8, 1.9), cabin, -1, 1.9, 0);
        const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe0a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
        lamp.position.set(1.8, 3.2, 0); lamp.scale.setScalar(4); g.add(lamp);
        g.userData.lamp = lamp;
      }
      g.position.set(x, 0, z);
      g.rotation.y = rnd() * Math.PI * 2;
      g.userData.phase = rnd() * 6;
      scene.add(g);
      boats.push(g);
      i++;
    }
  }

  /* ---------------- Clouds (soft sprites) & birds ---------------- */
  const cloudTex = canvasTex(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = 40 + rnd() * 176, y = 50 + rnd() * 40, r = 18 + rnd() * 34;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, "rgba(255,255,255,0.55)"); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  });
  const clouds = [];
  for (let i = 0; i < (isMobile ? 10 : 22); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: 0.8, toneMapped: false, blending: THREE.AdditiveBlending }));
    const a = -2.6 + rnd() * 3.6, r = 900 + rnd() * 1400;
    s.position.set(Math.cos(a) * r - 100, 160 + rnd() * 220, Math.sin(a) * r - 150);
    const sc = 350 + rnd() * 500;
    s.scale.set(sc, sc * 0.4, 1);
    s.userData.speed = 2 + rnd() * 4;
    scene.add(s);
    clouds.push(s);
  }

  // Cumulus banks over the mountains and the open sea: lit tops, blue-grey bellies, tinted by the time of day
  const cumulusTex = canvasTex(256, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 34; i++) {
      const x = 30 + rnd() * 196, y = 70 + (rnd() - 0.5) * 40 - Math.sin(((x - 30) / 196) * Math.PI) * 30, r = 16 + rnd() * 30;
      const grd = g.createRadialGradient(x, y - r * 0.35, r * 0.1, x, y, r);
      grd.addColorStop(0, "rgba(255,255,255,0.95)"); grd.addColorStop(0.55, "rgba(222,230,240,0.75)"); grd.addColorStop(1, "rgba(170,185,205,0)");
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalCompositeOperation = "destination-in";            // flatten the cloud base
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, "rgba(0,0,0,1)"); fade.addColorStop(0.68, "rgba(0,0,0,1)"); fade.addColorStop(0.82, "rgba(0,0,0,0)");
    g.fillStyle = fade; g.fillRect(0, 0, w, h);
  });
  const cumulus = [];
  for (let i = 0; i < (isMobile ? 8 : 16); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cumulusTex, transparent: true, depthWrite: false, fog: false, toneMapped: true }));
    const a = -2.9 + rnd() * 4.2, r = 1300 + rnd() * 1300;
    s.position.set(Math.cos(a) * r - 100, 120 + rnd() * 160, Math.sin(a) * r - 150);
    const sc = 420 + rnd() * 520;
    s.scale.set(sc, sc * 0.5, 1);
    s.userData.speed = 1.5 + rnd() * 3;
    scene.add(s); cumulus.push(s);
  }
  const cloudDay = new THREE.Color(1.6, 1.6, 1.62), cloudNightC = new THREE.Color(0.12, 0.15, 0.24);

  const birds = new THREE.Group();
  {
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x1d2a33, side: THREE.DoubleSide, fog: true });
    const wingGeo = new THREE.PlaneGeometry(1.4, 0.35);
    wingGeo.translate(0.7, 0, 0);
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Group();
      const l = new THREE.Mesh(wingGeo, birdMat), r = new THREE.Mesh(wingGeo, birdMat);
      l.rotation.x = r.rotation.x = -Math.PI / 2;
      r.scale.x = -1;
      b.add(l, r);
      b.userData = { l, r, radius: 25 + rnd() * 35, speed: 0.12 + rnd() * 0.1, phase: rnd() * 6, y: 24 + rnd() * 16 };
      birds.add(b);
    }
    birds.position.set(-35, 0, -60);
    scene.add(birds);
  }

  /* ---------------- Night fireworks over the bay (off Trần Phú beach) ---------------- */
  const fireworks = (() => {
    const tex = canvasTex(32, 32, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.35, "rgba(255,255,255,.6)"); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
    });
    const COLORS = ["#ffd36b", "#ff6b5a", "#7fe0ff", "#ff9de2", "#b6ff7a", "#ffffff", "#ffb347"].map((c) => new THREE.Color(c));
    const N = isMobile ? 70 : 120, POOL = isMobile ? 4 : 7;
    const pool = [];
    for (let i = 0; i < POOL; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
      const mat = new THREE.PointsMaterial({ map: tex, size: 2.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false; pts.visible = false;
      scene.add(pts);
      pool.push({ pts, geo, mat, vel: new Float32Array(N * 3), age: 0, state: "idle", rocket: new THREE.Vector3(), target: new THREE.Vector3(), color: new THREE.Color() });
    }
    let wait = 0;
    function launch(fw) {
      const z = -30 + rnd() * 110;                        // out over the water, off Trần Phú beach
      fw.target.set(coast(z) - 12 - rnd() * 30, 32 + rnd() * 22, z);
      fw.rocket.set(fw.target.x + (rnd() - 0.5) * 4, 1, fw.target.z);
      fw.color.copy(COLORS[Math.floor(rnd() * COLORS.length)]);
      fw.state = "rise"; fw.age = 0; fw.pts.visible = true;
      fw.mat.size = 1.2; fw.mat.opacity = 1;
      fw.mat.color.copy(fw.color).lerp(new THREE.Color(1, 1, 1), 0.6).multiplyScalar(3);
    }
    function burst(fw) {
      const p = fw.geo.attributes.position.array, sp = 13 + rnd() * 9, ring = rnd() < 0.3;
      for (let i = 0; i < N; i++) {
        // even directions on a sphere (or a flat ring for some shells)
        const y = ring ? (rnd() - 0.5) * 0.15 : 1 - (i / (N - 1)) * 2, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
        const s = sp * (0.85 + rnd() * 0.3);
        fw.vel[i * 3] = Math.cos(a) * r * s; fw.vel[i * 3 + 1] = y * s; fw.vel[i * 3 + 2] = Math.sin(a) * r * s;
        p[i * 3] = fw.target.x; p[i * 3 + 1] = fw.target.y; p[i * 3 + 2] = fw.target.z;
      }
      fw.geo.attributes.position.needsUpdate = true;
      fw.state = "burst"; fw.age = 0;
      fw.mat.size = 2.4; fw.mat.color.copy(fw.color).multiplyScalar(4); // HDR so bloom makes it glow
    }
    function update(dt, night) {
      const on = night > 0.75;
      wait -= dt;
      if (on && wait <= 0) {
        const free = pool.find((f) => f.state === "idle");
        if (free) launch(free);
        wait = 0.35 + rnd() * 1.1;
      }
      for (const fw of pool) {
        if (fw.state === "idle") continue;
        fw.age += dt;
        const p = fw.geo.attributes.position.array;
        if (fw.state === "rise") {
          const k = Math.min(1, fw.age / 1.1), e = 1 - (1 - k) * (1 - k);
          const y = 1 + (fw.target.y - 1) * e;
          for (let i = 0; i < N; i++) { // the rocket and a short fading tail
            const tail = Math.min(i, 12) * 0.35;
            p[i * 3] = fw.rocket.x; p[i * 3 + 1] = Math.max(1, y - tail); p[i * 3 + 2] = fw.rocket.z;
          }
          fw.geo.attributes.position.needsUpdate = true;
          if (k >= 1) burst(fw);
        } else {
          const drag = Math.pow(0.35, dt);
          for (let i = 0; i < N; i++) {
            fw.vel[i * 3] *= drag; fw.vel[i * 3 + 1] = fw.vel[i * 3 + 1] * drag - 9 * dt; fw.vel[i * 3 + 2] *= drag;
            p[i * 3] += fw.vel[i * 3] * dt; p[i * 3 + 1] += fw.vel[i * 3 + 1] * dt; p[i * 3 + 2] += fw.vel[i * 3 + 2] * dt;
          }
          fw.geo.attributes.position.needsUpdate = true;
          const life = 2.4;
          fw.mat.opacity = Math.max(0, 1 - Math.pow(fw.age / life, 1.6)) * (0.85 + 0.15 * Math.sin(fw.age * 40));
          if (fw.age > life) { fw.state = "idle"; fw.pts.visible = false; }
        }
      }
    }
    return { update };
  })();

  await report(0.88);
  /* ---------------- Post-processing ---------------- */
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(W(), H());
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W() / 2, H() / 2), 0.3, 0.5, 0.96);
  if (!isMobile) composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------------- Scroll → time of day ---------------- */
  let anchors = [];
  function measure() {
    anchors = [...document.querySelectorAll("[data-time]")].map((el) => {
      const box = el.parentElement && el.parentElement.classList.contains("pin-spacer") ? el.parentElement : el;
      const r = box.getBoundingClientRect();
      const y = el.dataset.time === "0" ? 0 : r.top + window.scrollY + r.height / 2 - window.innerHeight / 2;
      return { y, t: +el.dataset.time };
    }).sort((a, b) => a.y - b.y);
  }
  function scrollTime() {
    const y = window.scrollY;
    if (!anchors.length || y <= anchors[0].y) return anchors.length ? anchors[0].t : 0;
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i], b = anchors[i + 1];
      if (y <= b.y) return a.t + (b.t - a.t) * ((y - a.y) / Math.max(1, b.y - a.y));
    }
    return anchors[anchors.length - 1].t;
  }
  measure();
  window.addEventListener("load", measure);
  setInterval(measure, 1500);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    pointer.tx = (e.clientX / W()) * 2 - 1;
    pointer.ty = (e.clientY / H()) * 2 - 1;
  });

  /* ---------------- Apply time ---------------- */
  const cur = { sun: new THREE.Vector3(), light: new THREE.Color(), glowCol: new THREE.Color(), water: new THREE.Color(), fog: new THREE.Color() };
  const NUM = ["turb", "ray", "mie", "mieG", "exp", "li", "hemi", "night", "bloom", "glow", "fogN", "fogF"];
  function sample(t) {
    let i = 0;
    while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const f = smooth(a.t, b.t, t);
    cur.sun.copy(a.sun).lerp(b.sun, f).normalize();
    cur.light.copy(a.light).lerp(b.light, f);
    cur.glowCol.copy(a.glowCol).lerp(b.glowCol, f);
    cur.water.copy(a.water).lerp(b.water, f);
    cur.fog.copy(a.fog).lerp(b.fog, f);
    for (const k of NUM) cur[k] = a[k] + (b[k] - a[k]) * f;
  }
  function applySky(s) {
    const u = s.material.uniforms;
    u.turbidity.value = cur.turb; u.rayleigh.value = cur.ray;
    u.mieCoefficient.value = cur.mie; u.mieDirectionalG.value = cur.mieG;
    u.sunPosition.value.copy(cur.sun);
  }

  /* ---------------- Loop ---------------- */
  const clock = new THREE.Clock();
  let tNow = scrollTime();
  const look = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), lightDir = new THREE.Vector3(), tmp = new THREE.Color();
  let tOverride = null;
  const fwd = new THREE.Vector3(), focus = new THREE.Vector3();

  /* ---------------- Explore mode: free camera over the whole city + landmark info cards ---------------- */
  const LANG = window.__lang === "en" ? "en" : "vi";
  const L = (o) => (typeof o === "string" ? o : o[LANG]);
  const UI = {
    open: { vi: "Khám phá 3D", en: "Explore in 3D" },
    title: { vi: "Khám phá Nha Trang 3D", en: "Explore Nha Trang in 3D" },
    hint: { vi: "Kéo để xoay · Cuộn hoặc chụm để phóng to · Chuột phải để di chuyển · Bấm vào địa danh", en: "Drag to orbit · Scroll or pinch to zoom · Right-drag to pan · Tap a landmark" },
    hintTouch: { vi: "Vuốt để xoay · Chụm để phóng to · Chạm vào địa danh", en: "Swipe to orbit · Pinch to zoom · Tap a landmark" },
    close: { vi: "Đóng", en: "Close" },
    back: { vi: "Quay lại trang", en: "Back to the page" },
    time: { vi: "Thời gian", en: "Time of day" },
    times: { vi: ["Bình minh", "Trưa", "Hoàng hôn", "Đêm"], en: ["Sunrise", "Noon", "Sunset", "Night"] },
    overview: { vi: "Toàn cảnh", en: "Overview" },
    tip: { vi: "Mẹo tham quan", en: "Visitor tip" },
    landmarks: { vi: "Địa danh", en: "Landmarks" },
    weather: { vi: "Thời tiết", en: "Weather" },
    weathers: { vi: ["Nắng", "Mưa", "Sương sớm"], en: ["Clear", "Rain", "Mist"] },
  };
  const tops = (o, extra) => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + extra, (b.min.z + b.max.z) / 2); };
  const LANDMARKS = [
    { id: "ponagar", img: "assets/images/ponagar.jpg", view: [70, 34, -18],
      name: { vi: "Tháp Bà Po Nagar", en: "Po Nagar Cham Towers" },
      kicker: { vi: "Di tích Chăm · thế kỷ 7–12", en: "Cham temple · 7th–12th c." },
      text: { vi: "Quần thể đền tháp gạch đỏ trên đồi Cù Lao, bên bờ bắc sông Cái, thờ Yang Ino Po Nagar — Nữ thần Mẹ xứ sở của người Chăm, được người Việt tôn thờ với tên Thiên Y A Na.", en: "Red-brick temple towers on Cù Lao hill, on the north bank of the Cái River, honouring Yang Ino Po Nagar — the Cham Mother Goddess, worshipped by the Vietnamese as Thiên Y A Na." },
      facts: { vi: ["Hơn 1.000 năm vẫn còn hương khói", "Tháp chính cao khoảng 23 m", "Lễ hội: 20–23 tháng 3 âm lịch"], en: ["Still a place of worship after 1,000+ years", "Main tower about 23 m tall", "Festival: lunar month 3, days 20–23"] },
      tip: { vi: "Mặc trang phục kín vai và gối; đến sáng sớm để tránh nắng và đông người.", en: "Cover shoulders and knees; come early in the morning to beat the heat and the crowds." } },
    { id: "longson", img: "assets/images/longson.jpg", view: [80, 40, 12],
      name: { vi: "Chùa Long Sơn", en: "Long Sơn Pagoda" },
      kicker: { vi: "Chùa Phật giáo · xây dựng năm 1886", en: "Buddhist pagoda · founded 1886" },
      text: { vi: "Ngôi chùa dưới chân đồi Trại Thủy. Trên đỉnh đồi là tượng Phật trắng ngồi trên đài sen, cao 24 m, nhìn ra toàn thành phố — biểu tượng tâm linh của Nha Trang.", en: "A pagoda at the foot of Trại Thủy hill. At the top sits a 24-metre white Buddha on a lotus throne, looking over the whole city — Nha Trang’s spiritual landmark." },
      facts: { vi: ["Tượng Phật trắng cao 24 m", "Khoảng 150 bậc thang lên đỉnh", "Vào cửa miễn phí"], en: ["24 m white Buddha", "About 150 steps to the top", "Free entry"] },
      tip: { vi: "Lên đỉnh lúc chiều muộn để ngắm hoàng hôn trên thành phố.", en: "Climb in the late afternoon to watch the sunset over the city." } },
    { id: "church", img: null, view: [46, 44, 28],
      name: { vi: "Nhà thờ Núi (Nhà thờ Chánh tòa Kitô Vua)", en: "Stone Church (Christ the King Cathedral)" },
      kicker: { vi: "Kiến trúc Gothic · 1928–1933", en: "Gothic architecture · 1928–1933" },
      text: { vi: "Nhà thờ bằng đá xây trên một ngọn đồi nhỏ giữa thành phố, theo phong cách Gothic Pháp với tháp chuông cao, mái nhọn và cửa sổ kính màu.", en: "A stone cathedral on a small hill in the city centre, in French Gothic style with a tall bell tower, pointed roofs and stained-glass windows." },
      facts: { vi: ["Xây bằng đá tảng", "Tháp chuông có ba quả chuông", "Còn gọi là Nhà thờ Đá"], en: ["Built of stone blocks", "The bell tower holds three bells", "Also called the Stone Church"] },
      tip: { vi: "Tham quan ngoài giờ lễ và giữ yên lặng bên trong.", en: "Visit outside mass times and keep quiet inside." } },
    { id: "tramhuong", img: null, view: [55, 22, -10],
      name: { vi: "Tháp Trầm Hương", en: "Trầm Hương Tower" },
      kicker: { vi: "Biểu tượng thành phố · Quảng trường 2/4", en: "City symbol · 2/4 Square" },
      text: { vi: "Ngọn tháp hình búp sen trên bãi biển Trần Phú, mang tên trầm hương — đặc sản quý của Khánh Hòa. Ban đêm tháp lên đèn rực rỡ giữa quảng trường.", en: "A lotus-bud tower on Trần Phú beach, named after agarwood (trầm hương) — a precious product of Khánh Hòa. At night it glows above the square." },
      facts: { vi: ["Nằm giữa bãi biển Trần Phú", "Hình búp sen cách điệu", "Điểm hẹn của các lễ hội biển"], en: ["Right in the middle of Trần Phú beach", "Stylised lotus bud", "Gathering place of the sea festivals"] },
      tip: { vi: "Đến buổi tối để xem tháp lên đèn và dạo dọc bờ biển.", en: "Come in the evening to see it lit up, then stroll along the beach." } },
    { id: "honchong", img: "assets/images/honchong.jpg", view: [48, 20, 25],
      name: { vi: "Hòn Chồng", en: "Hòn Chồng Rocks" },
      kicker: { vi: "Thắng cảnh thiên nhiên · mũi đá phía bắc", en: "Natural wonder · northern headland" },
      text: { vi: "Những khối đá granite khổng lồ chồng lên nhau bên mép sóng. Truyền thuyết kể rằng dấu bàn tay in trên một tảng đá là của chàng khổng lồ trong chuyện tình với nàng tiên.", en: "Huge granite boulders piled up at the water’s edge. Legend says the handprint on one rock belongs to a giant from a love story with a fairy." },
      facts: { vi: ["Nhìn ra núi Cô Tiên", "Có “dấu bàn tay” trên đá", "Cách trung tâm khoảng 3,5 km"], en: ["Views of Cô Tiên (Fairy) Mountain", "The famous “handprint” rock", "About 3.5 km from the centre"] },
      tip: { vi: "Đi giày bám tốt; sáng sớm ánh sáng đẹp nhất để chụp ảnh.", en: "Wear grippy shoes; early morning has the best light for photos." } },
    { id: "chodam", img: "assets/images/chodam.jpg", view: [60, 32, -25],
      name: { vi: "Chợ Đầm", en: "Chợ Đầm Market" },
      kicker: { vi: "Chợ trung tâm · mái hình hoa sen", en: "Central market · lotus-shaped roof" },
      text: { vi: "Khu chợ lớn nhất Nha Trang với tòa nhà tròn nhiều tầng, mái xếp như cánh sen. Nơi bán hải sản khô, yến sào, trầm hương, đặc sản và đồ dùng hằng ngày.", en: "Nha Trang’s biggest market, a round multi-storey building with a roof like lotus petals, selling dried seafood, bird’s nest, agarwood, local specialities and daily goods." },
      facts: { vi: ["Tòa nhà tròn, mái cánh sen", "Thiên đường hải sản khô", "Gần cầu Xóm Bóng"], en: ["Round building, lotus-petal roof", "Paradise of dried seafood", "Near Xóm Bóng bridge"] },
      tip: { vi: "Hỏi giá trước và mặc cả nhẹ nhàng; đi buổi sáng hàng tươi nhất.", en: "Ask the price first and bargain politely; mornings have the freshest goods." } },
    { id: "hontre", img: "assets/images/bay.jpg", view: [190, 90, -40],
      name: { vi: "Đảo Hòn Tre & cáp treo vượt biển", en: "Hòn Tre Island & sea cable car" },
      kicker: { vi: "Đảo lớn nhất vịnh Nha Trang", en: "Largest island of Nha Trang Bay" },
      text: { vi: "Hòn Tre nằm giữa vịnh, có khu vui chơi nghỉ dưỡng với vòng quay, tàu lượn và bãi biển riêng. Tuyến cáp treo vượt biển dài hơn 3 km nối cảng Cầu Đá với đảo.", en: "Hòn Tre sits in the middle of the bay, with a resort and amusement park (Ferris wheel, roller coaster, private beach). A sea cable car over 3 km long links Cầu Đá port to the island." },
      facts: { vi: ["Cáp treo vượt biển dài hơn 3 km", "Khởi hành từ cảng Cầu Đá", "Vịnh Nha Trang có 19 hòn đảo"], en: ["Sea cable car over 3 km long", "Departs from Cầu Đá port", "Nha Trang Bay has 19 islands"] },
      tip: { vi: "Mang kem chống nắng; ngồi phía cửa sổ hướng vịnh để ngắm đảo.", en: "Bring sunscreen; sit on the bay side to see the islands." } },
  ];
  const lmPos = {
    ponagar: () => new THREE.Vector3(PO_NAGAR.x, HILLS[0].Y + 17, PO_NAGAR.z),
    longson: () => new THREE.Vector3(LONG_SON.x, HILLS[1].Y + 16, LONG_SON.z),
    church: () => new THREE.Vector3(CATHEDRAL.x, HILLS[2].Y + 23, CATHEDRAL.z),
    tramhuong: () => new THREE.Vector3(TRAM_HUONG.x, heightAt(TRAM_HUONG.x, TRAM_HUONG.z) + 15, TRAM_HUONG.z),
    honchong: () => new THREE.Vector3(coast(HON_CHONG_Z) + 1, 15, HON_CHONG_Z),   // just above the boulders
    chodam: () => new THREE.Vector3(CHO_DAM.x, heightAt(CHO_DAM.x, CHO_DAM.z) + 14, CHO_DAM.z),
    hontre: () => new THREE.Vector3(WHEEL.x, heightAt(WHEEL.x, WHEEL.z) + 34, WHEEL.z),
  };
  LANDMARKS.forEach((lm) => { lm.pos = lmPos[lm.id](); lm.obj = LANDMARK_OBJ[lm.id] || null; });
  if (LANDMARK_OBJ.hontre === undefined) {   // the resort itself is many meshes: use an invisible click target around it
    const hit = new THREE.Mesh(new THREE.SphereGeometry(55, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(WHEEL.x, 20, WHEEL.z);
    scene.add(hit);
    LANDMARKS.find((l) => l.id === "hontre").obj = hit;
  }

  /* Weather (explore mode only): clear / rain / morning mist, blended smoothly */
  const weather = { target: "clear", rain: 0, mist: 0 };
  const RAIN_N = isMobile ? 1400 : 3200, RAIN_BOX = 150, RAIN_H = 90;
  const rainPos = new Float32Array(RAIN_N * 6);
  const rainSeed = Array.from({ length: RAIN_N }, () => [rnd() * RAIN_BOX - RAIN_BOX / 2, rnd() * RAIN_H, rnd() * RAIN_BOX - RAIN_BOX / 2, 0.8 + rnd() * 0.5]);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xc8d6e2, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.visible = false;
  rain.userData.noShadow = true;
  scene.add(rain);
  // overcast dome: hides the blue sky behind rain clouds or mist (only fills pixels where nothing else was drawn)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3800, 24, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
  dome.renderOrder = 5;
  dome.visible = false;
  scene.add(dome);
  const rainGrey = new THREE.Color(), mistWhite = new THREE.Color();
  let weatherT = performance.now();
  function updateWeather(dt, time) {
    const now = performance.now(), k = Math.min(1, ((now - weatherT) / 1000) * 1.2);   // wall-clock blend (~2 s)
    weatherT = now;
    weather.rain += ((weather.target === "rain" ? 1 : 0) - weather.rain) * k;
    weather.mist += ((weather.target === "mist" ? 1 : 0) - weather.mist) * k;
    const wr = weather.rain, wm = weather.mist, n = cur.night;
    if (wr < 0.002 && wm < 0.002) { rain.visible = dome.visible = false; return; }
    // light and air
    rainGrey.setRGB(0.5, 0.55, 0.6).multiplyScalar(1 - 0.85 * n);
    mistWhite.copy(cur.fog).lerp(tmp.setRGB(0.92, 0.93, 0.95), 0.6).multiplyScalar(1 - 0.8 * n);
    scene.fog.color.lerp(rainGrey, wr * 0.85).lerp(mistWhite, wm * 0.9);
    scene.fog.near = THREE.MathUtils.lerp(THREE.MathUtils.lerp(scene.fog.near, 60, wr), 15, wm);
    scene.fog.far = THREE.MathUtils.lerp(THREE.MathUtils.lerp(scene.fog.far, 900, wr), 420, wm);
    sun.intensity *= 1 - 0.7 * wr - 0.45 * wm;
    renderer.toneMappingExposure *= 1 - 0.12 * wr;
    sunGlow.material.opacity *= 1 - Math.max(wr, wm * 0.7);
    cumulus.forEach((c) => c.material.color.lerp(rainGrey, wr * 0.8));
    dome.visible = true;
    dome.position.copy(camera.position);
    dome.material.color.copy(scene.fog.color);
    dome.material.opacity = Math.max(wr * 0.92, wm * 0.8);
    // falling rain around the camera
    rain.visible = wr > 0.02;
    if (!rain.visible) return;
    rainMat.opacity = 0.38 * wr * (1 - 0.5 * n);
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, fall = reduceMotion ? 0 : time * 55;
    for (let i = 0; i < RAIN_N; i++) {
      const [x0, y0, z0, sp] = rainSeed[i];
      const y = cy + RAIN_H / 2 - ((y0 + fall * sp) % RAIN_H);
      const x = cx + ((x0 + y * 0.18) % RAIN_BOX), z = cz + z0, len = 1.6 * sp;
      const o = i * 6;
      rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
      rainPos[o + 3] = x + 0.18 * len; rainPos[o + 4] = y + len; rainPos[o + 5] = z;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
  function setWeather(w) {
    weather.target = w;
    exUI.querySelectorAll(".ex-weather button").forEach((b) => { const on = b.dataset.w === w; b.classList.toggle("is-on", on); b.setAttribute("aria-checked", on); });
  }

  const ex = { on: false, controls: null, fly: null, active: null, savedY: 0, down: null };
  const exUI = document.createElement("div");
  exUI.className = "explore-ui";
  exUI.setAttribute("hidden", "");
  const touch = matchMedia("(pointer: coarse)").matches;
  exUI.innerHTML = `
    <div class="ex-top">
      <div class="ex-title"><b>${L(UI.title)}</b><span>${L(touch ? UI.hintTouch : UI.hint)}</span></div>
      <button type="button" class="ex-close" aria-label="${L(UI.back)}"><span aria-hidden="true">✕</span><em>${L(UI.close)}</em></button>
    </div>
    <div class="ex-pins" aria-label="${L(UI.landmarks)}"></div>
    <div class="ex-bottom">
      <div class="ex-chips" role="list">
        <button type="button" class="ex-chip is-overview" data-id="overview">${L(UI.overview)}</button>
        ${LANDMARKS.map((lm) => `<button type="button" class="ex-chip" data-id="${lm.id}" role="listitem">${L(lm.name).split(" (")[0]}</button>`).join("")}
      </div>
      <div class="ex-weather" role="radiogroup" aria-label="${L(UI.weather)}"><span>${L(UI.weather)}</span>
        ${["clear", "rain", "mist"].map((w, i) => `<button type="button" role="radio" data-w="${w}" aria-checked="${i === 0}" class="${i === 0 ? "is-on" : ""}">${["☀️", "🌧️", "🌫️"][i]} ${L(UI.weathers)[i]}</button>`).join("")}
      </div>
      <label class="ex-time"><span>${L(UI.time)}</span>
        <input type="range" min="0" max="100" step="1" value="0" />
        <span class="ex-time-marks">${L(UI.times).map((x) => `<i>${x}</i>`).join("")}</span>
      </label>
    </div>
    <aside class="ex-card" aria-live="polite" hidden>
      <button type="button" class="ex-card-close" aria-label="${L(UI.close)}">✕</button>
      <div class="ex-card-media"></div>
      <div class="ex-card-body">
        <span class="ex-kicker"></span>
        <h3></h3>
        <p class="ex-text"></p>
        <ul class="ex-facts"></ul>
        <p class="ex-tip"><b>${L(UI.tip)}</b> <span></span></p>
      </div>
    </aside>`;
  document.body.appendChild(exUI);
  const exBtn = document.createElement("button");
  exBtn.type = "button";
  exBtn.className = "explore-btn";
  exBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 7v10l9 5 9-5V7l-9-5Zm0 2.3 6.6 3.7L12 11.7 5.4 8 12 4.3ZM5 9.7l6 3.4v6.6l-6-3.4V9.7Zm8 10v-6.6l6-3.4v6.6l-6 3.4Z" fill="currentColor"/></svg><span>${L(UI.open)}</span>`;
  document.body.appendChild(exBtn);

  const pinsEl = exUI.querySelector(".ex-pins"), card = exUI.querySelector(".ex-card"), slider = exUI.querySelector(".ex-time input");
  LANDMARKS.forEach((lm, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ex-pin";
    b.dataset.id = lm.id;
    b.innerHTML = `<i>${i + 1}</i><span>${L(lm.name).split(" (")[0]}</span>`;
    pinsEl.appendChild(b);
    lm.pin = b;
  });

  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function flyTo(pos, target, dur = 1.6) {
    ex.fly = { start: performance.now(), dur, p0: camera.position.clone(), p1: pos, q0: ex.controls.target.clone(), q1: target };
  }
  const OVERVIEW = { pos: new THREE.Vector3(-330, 260, -40), target: new THREE.Vector3(30, 0, -90) };
  function showLandmark(id) {
    exUI.querySelectorAll(".ex-chip").forEach((c) => c.classList.toggle("is-on", c.dataset.id === id));
    if (id === "overview") { closeCard(); flyTo(OVERVIEW.pos.clone(), OVERVIEW.target.clone(), 2); return; }
    const lm = LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    ex.active = lm;
    const [dist, h, deg] = lm.view, a = THREE.MathUtils.degToRad(deg);
    const target = lm.pos.clone().setY(lm.pos.y - 9);
    const camAt = new THREE.Vector3(target.x - Math.cos(a) * dist, target.y + h, target.z + Math.sin(a) * dist);
    if (W() <= 700) target.y -= dist * 0.3;    // phones: the card is a bottom sheet, so keep the landmark in the top half
    flyTo(camAt, target);
    // fill the card
    const media = card.querySelector(".ex-card-media");
    const src = lm.img || lm.shot;
    media.innerHTML = src ? `<img src="${src}" alt="" />` : `<span class="ex-card-mono">${L(lm.name).charAt(0)}</span>`;
    card.querySelector(".ex-kicker").textContent = L(lm.kicker);
    card.querySelector("h3").textContent = L(lm.name);
    card.querySelector(".ex-text").textContent = L(lm.text);
    card.querySelector(".ex-facts").innerHTML = L(lm.facts).map((f) => `<li>${f}</li>`).join("");
    card.querySelector(".ex-tip span").textContent = L(lm.tip);
    card.hidden = false;
    requestAnimationFrame(() => card.classList.add("is-open"));
    pinsEl.querySelectorAll(".ex-pin").forEach((p) => p.classList.toggle("is-on", p.dataset.id === id));
  }
  function closeCard() {
    ex.active = null;
    card.classList.remove("is-open");
    pinsEl.querySelectorAll(".ex-pin").forEach((p) => p.classList.remove("is-on"));
    setTimeout(() => { if (!card.classList.contains("is-open")) card.hidden = true; }, 400);
  }
  function openExplore() {
    if (ex.on || document.body.classList.contains("is-loading")) return;
    ex.on = true;
    ex.savedY = window.scrollY;
    window.dispatchEvent(new Event("explore:open"));   // js/main.js pauses smooth scrolling
    document.documentElement.classList.add("is-exploring");
    exUI.hidden = false;
    ex.controls = new OrbitControls(camera, canvas);
    Object.assign(ex.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 18, maxDistance: 1100, maxPolarAngle: 1.45, zoomSpeed: 0.9, rotateSpeed: 0.6, panSpeed: 0.8, screenSpacePanning: false });
    ex.controls.target.copy(look);
    ex.controls.update();
    slider.value = Math.round(THREE.MathUtils.clamp(tNow, 0, 1) * 100);
    tOverride = slider.value / 100;
    requestAnimationFrame(() => exUI.classList.add("is-in"));
    exUI.querySelector(".ex-close").focus({ preventScroll: true });
  }
  function closeExplore() {
    if (!ex.on) return;
    ex.on = false;
    closeCard();
    ex.fly = null;
    ex.controls.dispose();
    ex.controls = null;
    tOverride = null;
    setWeather("clear");   // the page's own background is always the clear-sky story
    exUI.classList.remove("is-in");
    exUI.hidden = true;
    document.documentElement.classList.remove("is-exploring");
    window.scrollTo(0, ex.savedY);
    window.dispatchEvent(new Event("explore:close"));
    exBtn.focus({ preventScroll: true });
  }
  exBtn.addEventListener("click", openExplore);
  exUI.querySelector(".ex-close").addEventListener("click", closeExplore);
  card.querySelector(".ex-card-close").addEventListener("click", closeCard);
  exUI.querySelectorAll(".ex-chip").forEach((c) => c.addEventListener("click", () => showLandmark(c.dataset.id)));
  pinsEl.addEventListener("click", (e) => { const p = e.target.closest(".ex-pin"); if (p) showLandmark(p.dataset.id); });
  slider.addEventListener("input", () => { tOverride = slider.value / 100; });
  exUI.querySelectorAll(".ex-weather button").forEach((b) => b.addEventListener("click", () => setWeather(b.dataset.w)));
  window.addEventListener("keydown", (e) => {
    if (!ex.on || e.key !== "Escape") return;
    if (ex.active) closeCard(); else closeExplore();
  });
  // click (not drag) on a landmark model opens its card
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  canvas.addEventListener("pointerdown", (e) => { if (ex.on) ex.down = [e.clientX, e.clientY]; });
  canvas.addEventListener("pointerup", (e) => {
    if (!ex.on || !ex.down || Math.hypot(e.clientX - ex.down[0], e.clientY - ex.down[1]) > 6) return;
    ndc.set((e.clientX / W()) * 2 - 1, -(e.clientY / H()) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    let best = null;
    for (const lm of LANDMARKS) {
      if (!lm.obj) continue;
      const hit = ray.intersectObject(lm.obj, true)[0];
      if (hit && (!best || hit.distance < best.d)) best = { id: lm.id, d: hit.distance };
    }
    if (best) showLandmark(best.id);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!ex.on || e.buttons) return;
    ndc.set((e.clientX / W()) * 2 - 1, -(e.clientY / H()) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    canvas.style.cursor = LANDMARKS.some((lm) => lm.obj && ray.intersectObject(lm.obj, true).length) ? "pointer" : "";
  });
  const proj = new THREE.Vector3(), camDir = new THREE.Vector3();
  function updateExplore(dt) {
    if (ex.fly) {
      const f = ex.fly;
      f.t = Math.min(1, (performance.now() - f.start) / 1000 / f.dur);   // wall-clock: lands on time even on slow devices
      const k = ease(f.t);
      camera.position.lerpVectors(f.p0, f.p1, k);
      camera.position.y += Math.sin(Math.PI * k) * f.p0.distanceTo(f.p1) * 0.12;   // arc over the city
      ex.controls.target.lerpVectors(f.q0, f.q1, k);
      if (f.t >= 1) {
        ex.fly = null;
        const lm = ex.active;
        if (lm && !lm.img && !lm.shot) ex.snap = lm;   // no photo: take one of the 3D landmark once the camera has landed
      }
    }
    ex.controls.update();
    const ground = Math.max(heightAt(camera.position.x, camera.position.z), 0) + 4;   // never under the ground or the sea
    if (camera.position.y < ground) camera.position.y = ground;
    camera.lookAt(ex.controls.target);
    // pins follow their landmarks on screen
    camera.getWorldDirection(camDir);
    const w = W(), h = H();
    LANDMARKS.forEach((lm) => {
      proj.copy(lm.pos).project(camera);
      const behind = proj.z > 1 || camDir.dot(proj.copy(lm.pos).sub(camera.position)) < 0;
      proj.copy(lm.pos).project(camera);
      const x = (proj.x * 0.5 + 0.5) * w, y = (-proj.y * 0.5 + 0.5) * h;
      const off = behind || x < -40 || x > w + 40 || y < -40 || y > h + 40;
      lm.pin.classList.toggle("is-off", off);
      if (!off) {
        const d = camera.position.distanceTo(lm.pos);
        lm.pin.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        lm.pin.classList.toggle("is-far", d > 520);
        lm.pin.style.zIndex = String(10000 - Math.round(d));
      }
    });
  }

  if (location.search.includes("debug")) window.__bg = { get t() { return tNow; }, setT(v) { tOverride = v; tNow = v ?? tNow; }, anchors: () => anchors, cur, camera, sunGlow, sky, scene, explore: { open: openExplore, close: closeExplore, show: showLandmark } };
  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    tNow += ((tOverride ?? scrollTime()) - tNow) * Math.min(1, dt * 2.5);
    sample(tNow);

    applySky(sky);
    if (Math.abs(tNow - lastEnvT) > 0.03) { // refresh reflections/ambient from the sky
      applySky(envSky);
      const rt = pmrem.fromScene(envScene);
      if (envRT) envRT.dispose();
      envRT = rt;
      scene.environment = rt.texture;
      lastEnvT = tNow;
    }
    renderer.toneMappingExposure = cur.exp;
    scene.fog.color.copy(cur.fog);

    lightDir.copy(cur.sun).lerp(MOON_DIR, cur.night).normalize();
    sun.color.copy(cur.light);
    sun.intensity = cur.li;
    hemi.intensity = cur.hemi;
    hemi.color.copy(tmp.copy(cur.fog).lerp(new THREE.Color(0xbfd9ff), 0.5));

    const wu = water.material.uniforms;
    wu.sunDirection.value.copy(lightDir);
    wu.sunColor.value.copy(cur.light);
    wu.waterColor.value.copy(cur.water);
    if (!reduceMotion) wu.time.value += dt * 0.45;

    const lit = smooth(0.2, 0.7, cur.night);
    facadeVariants.forEach((m) => (m.emissiveIntensity = lit * 1.4));
    lampMat.opacity = lit;
    towerLightMat.opacity = lit;
    updateResort(dt, time, lit);
    headMat.opacity = tailMat.opacity = smooth(0.05, 0.5, cur.night);
    towerGlow.emissiveIntensity = lit * 4;
    if (towerHalo) towerHalo.material.opacity = lit * 0.9;
    boats.forEach((b) => { if (b.userData.lamp) b.userData.lamp.material.opacity = lit; });
    starMat.opacity = smooth(0.45, 1, cur.night);
    moon.material.opacity = smooth(0.5, 1, cur.night);
    bloom.strength = cur.bloom;
    birds.visible = cur.night < 0.55;
    clouds.forEach((c) => {
      c.material.color.copy(tmp.setRGB(1, 1, 1).lerp(cur.glowCol, cur.glow * 0.6)).multiplyScalar(2.2 * (1 - cur.night * 0.97));
      c.material.opacity = 0.8;
    });

    if (ex.on) {
      updateExplore(dt);
    } else {
      // camera along the coast + pointer parallax
      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 2);
      pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 2);
      const u = THREE.MathUtils.clamp(tNow, 0, 1);
      camPos.getPoint(u, camera.position);
      camLook.getPoint(u, look);
      if (!reduceMotion) camera.position.y += Math.sin(time * 0.35) * 0.5;
      right.subVectors(look, camera.position).cross(up).normalize();
      camera.position.addScaledVector(right, pointer.x * 5).addScaledVector(up, -pointer.y * 3);
      camera.lookAt(look);
    }
    scene.fog.near = cur.fogN;
    scene.fog.far = cur.fogF;
    wu.alpha.value = 0.78 + 0.2 * cur.night;   // clear by day, dark glassy sea at night
    foamU.uTime.value = time;
    foamU.uCol.value.copy(cur.light).lerp(tmp.setRGB(1, 1, 1), 0.6).multiplyScalar(1 - 0.75 * cur.night);
    foamU.uOp.value = 0.85 - 0.5 * cur.night;
    windU.value = time;
    cumulus.forEach((c) => {
      c.material.color.copy(cloudDay).lerp(cur.glowCol, cur.glow * 0.55).lerp(cloudNightC, cur.night);
      c.material.opacity = 0.95 - 0.45 * cur.night;
    });

    updateWeather(dt, time);

    // sun (and its soft shadows) centred on the part of the city the camera looks at
    camera.getWorldDirection(fwd);
    const camH = Math.max(20, camera.position.y);
    focus.copy(camera.position).addScaledVector(fwd, THREE.MathUtils.clamp(camH * 2.2, 60, 260));
    focus.set(Math.round(focus.x / 4) * 4, 0, Math.round(focus.z / 4) * 4);   // snap: less shadow shimmer
    if (SHADOWS) {
      const half = THREE.MathUtils.clamp(camH * 2.4, 150, 420), sc = sun.shadow.camera;
      if (sc.right !== half) { sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.updateProjectionMatrix(); }
      sun.castShadow = cur.li > 0.6;
    }
    sun.position.copy(focus).addScaledVector(lightDir, 600);
    sun.target.position.copy(focus);
    stars.position.copy(camera.position);
    moon.position.copy(camera.position).addScaledVector(MOON_DIR, 3000);
    sunGlow.position.copy(camera.position).addScaledVector(cur.sun, 3000);
    sunGlow.material.color.copy(cur.glowCol).multiplyScalar(11); // HDR: the sky is much brighter than 1.0 before tone mapping
    sunGlow.material.opacity = cur.glow;

    if (!reduceMotion) {
      updateCars(dt);
      updateCable(dt, time);
      boats.forEach((b) => {
        b.position.y = Math.sin(time * 1.1 + b.userData.phase) * 0.3;
        b.rotation.z = Math.sin(time * 0.8 + b.userData.phase) * 0.05;
        b.rotation.x = Math.cos(time * 0.7 + b.userData.phase) * 0.03;
      });
      clouds.forEach((c) => { c.position.x += dt * c.userData.speed; if (c.position.x > 1600) c.position.x = -2200; });
      fireworks.update(dt, cur.night);
      birds.children.forEach((b) => {
        const d = b.userData, a = time * d.speed + d.phase;
        b.position.set(Math.cos(a) * d.radius, d.y + Math.sin(a * 2) * 2, Math.sin(a) * d.radius);
        b.rotation.y = -a;
        const flap = Math.sin(time * 9 + d.phase) * 0.6;
        d.l.rotation.y = flap; d.r.rotation.y = -flap;
      });
    } else if (!gondolas[0].userData.placed) {
      updateCable(0, 0);
      gondolas[0].userData.placed = true;
    }

    composer.render();
    if (ex.snap) {   // read the frame we just drew (before the browser clears it)
      const lm = ex.snap;
      ex.snap = null;
      try { lm.shot = canvas.toDataURL("image/jpeg", 0.85); } catch (e) { lm.shot = null; }
      if (lm.shot && ex.active === lm) card.querySelector(".ex-card-media").innerHTML = `<img src="${lm.shot}" alt="" />`;
    }
  }
  frame();
  canvas.classList.add("is-ready");
  composer.render();   // compile shaders now so the first visible frame is smooth
  report(1);

  window.addEventListener("resize", () => {
    camera.aspect = W() / H();
    camera.updateProjectionMatrix();
    renderer.setSize(W(), H(), false);
    composer.setSize(W(), H());
    bloom.resolution.set(W() / 2, H() / 2);
    measure();
  });
}
