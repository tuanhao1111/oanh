/* Living-world graphics: shallow water + surf foam, wind on grass and trees, moon, twinkling stars,
   fireflies, coracles drifting in the bay. Everything scales with the quality level from fx.js. */
import { THREE, scene, camera, rand, smooth, mat, add, softTex, colliders } from "./core.js";
import { H, SIZE, PLACES, coastDist, colorAt, ROADS, TRAILS, polyDist, ROAD_HALF, SIDEWALK } from "./terrain.js";
// keep tufts off the paved roads, kerbs, sidewalks and trails laid in ground.js
const onPath = (x, z) => ROADS.some((r, i) => polyDist(x, z, r, 6) < ROAD_HALF[i] + SIDEWALK[i] + 0.45) || TRAILS.some((t) => polyDist(x, z, t, 3) < 1.2) || Math.hypot(x - PLACES.plaza.x, z - PLACES.plaza.z) < 9.5;
import { SWAY, stars } from "./world.js";
import { Q, onQuality } from "./fx.js";

const R = rand(777);
export const WIND = { time: { value: 0 }, amp: { value: 1 } };

/* ---------- wind sway on existing foliage ---------- */
function windPatch(material, body) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = WIND.time; sh.uniforms.uWind = WIND.amp;
    sh.vertexShader = "uniform float uTime; uniform float uWind;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec3 ip = vec3(0.0);
      #ifdef USE_INSTANCING
        ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #endif
      ${body}`);
  };
  material.customProgramCacheKey = () => "wind" + body.length;
  material.needsUpdate = true;
}
// palm fronds: tips flutter (uv.y runs base → tip)
if (SWAY.frond) windPatch(SWAY.frond, `
  float k = uv.y * uv.y;
  float ph = uTime * 2.2 + ip.x * 0.37 + ip.z * 0.23;
  transformed.y += sin(ph + transformed.x * 0.8 + transformed.z * 0.8) * 0.22 * k * uWind;
  transformed.x += sin(ph * 0.7) * 0.12 * k * uWind;`);
// broadleaf canopy blobs: slow breathing sway
if (SWAY.blob) windPatch(SWAY.blob, `
  float ph = uTime * 1.3 + ip.x * 0.21 + ip.z * 0.17;
  transformed.x += sin(ph) * 0.05 * (transformed.y + 1.0) * uWind;
  transformed.z += cos(ph * 0.8) * 0.035 * (transformed.y + 1.0) * uWind;`);
if (SWAY.leaf) windPatch(SWAY.leaf, `
  float ph = uTime * 1.9 + ip.x * 0.4 + ip.z * 0.3;
  transformed.x += sin(ph) * 0.08 * abs(transformed.y) * uWind;`);

/* ---------- shallow water, caustics, surf foam ---------- */
const DN = 384;
const depthTex = (() => {
  const data = new Uint8Array(DN * DN * 4);
  for (let j = 0; j < DN; j++) for (let i = 0; i < DN; i++) {
    const x = (i / (DN - 1) - 0.5) * SIZE, z = (j / (DN - 1) - 0.5) * SIZE;
    const d = -H(x, z), k = (j * DN + i) * 4;
    data[k] = Math.max(0, Math.min(255, ((d + 0.5) / 4.5) * 255));   // depth -0.5..4m → 0..255
    data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, DN, DN, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
})();
const shoreMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: true,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    tDepth: { value: depthTex }, uTime: { value: 0 }, uDay: { value: 1 }, uSize: { value: SIZE }, uStorm: { value: 0 },
  }]),
  vertexShader: /* glsl */`
    varying vec2 vXZ;
    #include <fog_pars_vertex>
    void main(){
      vec4 wp = modelMatrix * vec4(position, 1.0); vXZ = wp.xz;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDepth; uniform float uTime, uDay, uSize, uStorm;
    varying vec2 vXZ;
    #include <fog_pars_fragment>
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    float caustic(vec2 p){
      float c = 0.0;
      for (int i = 0; i < 2; i++) {
        vec2 q = p * (1.0 + float(i) * 0.7) + vec2(uTime * 0.35, -uTime * 0.28) * (1.0 + float(i));
        float n = noise(q) * 0.6 + noise(q * 2.3 + 4.0) * 0.4;
        c += pow(1.0 - abs(n - 0.5) * 2.0, 6.0);
      }
      return c * 0.5;
    }
    void main(){
      vec2 uv = vXZ / uSize + 0.5;
      if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
      float depth = texture2D(tDepth, uv).r * 4.5 - 0.5;
      if (depth < -0.05 || depth > 3.2) discard;
      float n = noise(vXZ * 0.35 + uTime * 0.15);
      // turquoise over sand, fading into the open sea
      float shallow = 1.0 - smoothstep(0.0, 2.6, depth);
      vec3 col = mix(vec3(0.02, 0.34, 0.36), vec3(0.10, 0.62, 0.55), shallow);
      float a = shallow * 0.62;
      // dancing light on the sea floor
      float cs = caustic(vXZ * 0.45) * shallow * smoothstep(0.02, 0.4, depth);
      col += vec3(0.55, 0.8, 0.7) * cs * 0.55 * uDay;
      a += cs * 0.25 * uDay;
      // surf: a lace edge + lines rolling in toward the beach
      float edge = (1.0 - smoothstep(0.0, 0.05 + n * 0.07, depth)) * smoothstep(0.25, 0.6, noise(vXZ * 1.3 - uTime * 0.4) + 0.2);
      float wave = sin(depth * 9.0 - uTime * (1.6 + uStorm) + n * 5.0);
      float lines = smoothstep(0.75, 0.98, wave) * (1.0 - smoothstep(0.15, 0.9 + uStorm * 0.8, depth)) * smoothstep(0.35, 0.7, n + 0.2);
      float foam = clamp(edge * 0.85 + lines * 0.6, 0.0, 1.0);
      col = mix(col, vec3(0.92, 0.96, 0.96), foam);
      a = max(a, foam * 0.75);
      col *= mix(0.16, 1.0, uDay);
      gl_FragColor = vec4(col, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});
const shore = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE, 1, 1).rotateX(-Math.PI / 2), shoreMat);
shore.position.y = 0.035; shore.renderOrder = 2; shore.frustumCulled = false;
scene.add(shore);

/* ---------- grass tufts in chunks (frustum-culled, distance-limited) ---------- */
const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true });
windPatch(grassMat, `
  float k = transformed.y * transformed.y * 2.2;
  float ph = uTime * 2.4 + ip.x * 0.45 + ip.z * 0.31;
  transformed.x += (sin(ph) * 0.6 + 0.4) * 0.16 * k * uWind;
  transformed.z += cos(ph * 0.8) * 0.08 * k * uWind;`);
const tuftGeo = (() => {
  const pos = [], col = [], base = new THREE.Color(0.62, 0.66, 0.55), tip = new THREE.Color(1.2, 1.25, 0.95);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI + R() * 0.5, h = 0.38 + R() * 0.32, w = 0.07, lean = (R() - 0.5) * 0.25;
    const ox = (R() - 0.5) * 0.3, oz = (R() - 0.5) * 0.3, cx = Math.cos(a) * w, cz = Math.sin(a) * w;
    const A = [ox - cx, 0, oz - cz], B = [ox + cx, 0, oz + cz], T = [ox + lean, h, oz + lean * 0.5];
    pos.push(...A, ...B, ...T, ...B, ...A, ...T);   // both windings, so both sides are lit the same
    for (let k = 0; k < 2; k++) col.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // normals straight up so tufts are lit like the ground (no dark backfaces)
  const nrm = g.attributes.normal; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
  return g;
})();
const CH = 30, chunks = [];
{
  const O = new THREE.Object3D(), c = new THREE.Color(), tmp = new THREE.Color();
  const blocked = (x, z) => colliders.some((k) => Math.abs(k.x - x) < k.r + 0.4 && Math.hypot(k.x - x, k.z - z) < k.r + 0.4);
  const cells = new Map();
  const TRIES = 60000;
  for (let i = 0; i < TRIES; i++) {
    const x = (R() - 0.5) * (SIZE - 10), z = (R() - 0.5) * (SIZE - 10), y = H(x, z);
    if (y < 0.6 || coastDist(x, z) < 7) continue;
    const sl = Math.hypot(H(x + 0.5, z) - H(x - 0.5, z), H(x, z + 0.5) - H(x, z - 0.5));
    if (sl > 0.55) continue;
    colorAt(x, z, y, sl, tmp);
    if (!(tmp.g > tmp.r * 1.12 && tmp.g > tmp.b * 1.25)) continue;   // only on green ground
    if (Math.hypot(x - PLACES.paddy.x, z - PLACES.paddy.z) < 20) continue;
    if (blocked(x, z) || onPath(x, z)) continue;
    const key = Math.floor(x / CH) + "," + Math.floor(z / CH);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push([x, y, z, tmp.clone()]);
  }
  for (const [, list] of cells) {
    const im = new THREE.InstancedMesh(tuftGeo, grassMat, list.length);
    im.receiveShadow = true; im.castShadow = false;
    let cx = 0, cz = 0;
    list.forEach(([x, y, z, g], i) => {
      O.position.set(x, y - 0.03, z); O.rotation.set(0, R() * 6.28, 0); O.scale.setScalar(0.6 + R() * 0.5); O.updateMatrix();
      im.setMatrixAt(i, O.matrix);
      c.copy(g).multiplyScalar(1.05 + R() * 0.3); im.setColorAt(i, c);
      cx += x; cz += z;
    });
    im.computeBoundingSphere();
    im.userData = { cx: cx / list.length, cz: cz / list.length, full: list.length };
    scene.add(im); chunks.push(im);
  }
}
function applyGrassQuality() {
  chunks.forEach((im) => { im.count = Math.floor(im.userData.full * Q.grass); im.visible = Q.grass > 0; });
}
onQuality(applyGrassQuality);
applyGrassQuality();

/* ---------- moon + star twinkle ---------- */
const moonTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d");
  const glow = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  glow.addColorStop(0, "rgba(220,230,255,.55)"); glow.addColorStop(1, "rgba(220,230,255,0)");
  g.fillStyle = glow; g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#f4f1e4"; g.beginPath(); g.arc(64, 64, 20, 0, 7); g.fill();
  g.fillStyle = "rgba(170,170,160,.35)";
  [[58, 58, 5], [70, 66, 4], [62, 72, 3], [71, 55, 2.5]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const moonSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: new THREE.Color(1.5, 1.5, 1.5), fog: false, depthWrite: false, transparent: true }));
moonSpr.scale.setScalar(150); moonSpr.renderOrder = -1;
scene.add(moonSpr);
stars.material.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = WIND.time;
  sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("gl_PointSize = size;",
    "gl_PointSize = size * (0.55 + 0.6 * abs(sin(uTime * (1.0 + fract(position.x * 0.013) * 2.5) + position.z * 0.07)));");
};
stars.material.needsUpdate = true;

/* ---------- fireflies ---------- */
const FF = 70;
const ffGeo = new THREE.BufferGeometry(), ffPos = new Float32Array(FF * 3), ffSeed = [];
for (let i = 0; i < FF; i++) ffSeed.push({ a: R() * 6.28, r: 3 + R() * 22, y: 0.4 + R() * 1.8, s: 0.2 + R() * 0.5, p: R() * 6.28 });
ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
const ffMat = new THREE.PointsMaterial({ map: softTex, size: 0.35, color: new THREE.Color(0xd8ff7a).multiplyScalar(2.2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
const fireflies = new THREE.Points(ffGeo, ffMat); fireflies.frustumCulled = false;
scene.add(fireflies);
const ffHome = new THREE.Vector3();

/* ---------- coracles (thúng chai) in the bay ---------- */
const coracles = [];
{
  const bowl = new THREE.SphereGeometry(0.95, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const weave = mat(0x6b5235, { side: THREE.DoubleSide }), rim = mat(0x3f2f1f), oar = mat(0x8a6a45);
  const spots = [];
  for (let i = 0; i < 400 && spots.length < 6; i++) {
    const a = 0.9 + R() * 1.4, r = 112 + R() * 22, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (H(x, z) < -1.2 && !spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 9) && Math.abs(x) > 6) spots.push([x, z]);
  }
  spots.forEach(([x, z], i) => {
    const g = new THREE.Group();
    add(g, bowl, weave, 0, 0.45, 0).scale.y = 0.55;
    add(g, new THREE.TorusGeometry(0.95, 0.05, 5, 14).rotateX(Math.PI / 2), rim, 0, 0.45, 0);
    add(g, new THREE.CylinderGeometry(0.03, 0.03, 2.4, 4).rotateZ(1.1), oar, 0.4, 0.75, 0.2);
    if (i % 2 === 0) {   // a fisherman in a conical hat
      add(g, new THREE.CylinderGeometry(0.22, 0.26, 0.6, 6), mat(0x3d5f8a), 0, 0.65, 0);
      add(g, new THREE.SphereGeometry(0.17, 7, 5), mat(0xe0b48a), 0, 1.08, 0);
      add(g, new THREE.ConeGeometry(0.36, 0.28, 10), mat(0xe8d9a8), 0, 1.25, 0);
    }
    g.position.set(x, 0, z);
    g.userData = { x, z, ph: R() * 6.28, r: 2 + R() * 4 };
    scene.add(g); coracles.push(g);
  });
}

/* ---------- per-frame ---------- */
export function updateNature(dt, t, { night, wx, player, moonDir }) {
  const storm = wx ? Math.max(wx.wind || 0, (wx.rain || 0) * 0.6) : 0;
  WIND.time.value = t;
  WIND.amp.value += ((1 + storm * 2.2) - WIND.amp.value) * Math.min(1, dt * 0.8);
  shoreMat.uniforms.uTime.value = t;
  shoreMat.uniforms.uDay.value = 1 - night * 0.85;
  shoreMat.uniforms.uStorm.value = storm;
  // grass: only chunks near the player
  const px = player.x, pz = player.z, far = Q.level === "high" ? 70 : 50;
  chunks.forEach((im) => { im.visible = Q.grass > 0 && Math.hypot(im.userData.cx - px, im.userData.cz - pz) < far + CH * 0.7; });
  // moon opposite the sun
  moonSpr.position.copy(camera.position).addScaledVector(moonDir, 900);
  moonSpr.material.opacity = smooth(0.25, 0.7, night) * (1 - (wx?.cloud || 0) * 0.8);
  moonSpr.visible = moonSpr.material.opacity > 0.01;
  // fireflies away from the beach on calm nights
  const ffOn = smooth(0.55, 0.85, night) * (1 - storm) * (1 - (wx?.rain || 0)) * smooth(4, 14, coastDist(px, pz));
  ffMat.opacity += (ffOn - ffMat.opacity) * Math.min(1, dt);
  fireflies.visible = ffMat.opacity > 0.02;
  if (fireflies.visible) {
    if (ffHome.distanceTo(player) > 30) ffHome.copy(player);
    ffHome.lerp(player, dt * 0.05);
    ffSeed.forEach((f, i) => {
      const a = f.a + t * f.s * 0.3, x = ffHome.x + Math.cos(a) * f.r + Math.sin(t * 0.7 + f.p) * 1.5, z = ffHome.z + Math.sin(a) * f.r;
      ffPos[i * 3] = x; ffPos[i * 3 + 1] = H(x, z) + f.y + Math.sin(t * 1.3 + f.p) * 0.4; ffPos[i * 3 + 2] = z;
    });
    ffGeo.attributes.position.needsUpdate = true;
    ffMat.size = 0.3 + Math.sin(t * 6) * 0.05;
  }
  // coracles bob and drift slowly
  coracles.forEach((g) => {
    const d = g.userData, a = t * 0.05 + d.ph;
    g.position.set(d.x + Math.cos(a) * d.r, Math.sin(t * 1.4 + d.ph) * 0.12, d.z + Math.sin(a) * d.r);
    g.rotation.set(Math.sin(t * 1.1 + d.ph) * 0.07, t * 0.1 + d.ph, Math.cos(t * 0.9 + d.ph) * 0.07);
  });
}
