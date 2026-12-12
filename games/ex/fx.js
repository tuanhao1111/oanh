/* Rendering quality levels + post-processing (bloom, colour grade, vignette, SMAA) */
import { THREE, renderer, scene, camera, sun, LOW, REFLECT } from "./core.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";

/* ---------- quality state ---------- */
const DPR = window.devicePixelRatio || 1;
function guessLevel() {
  if (LOW) return "low";
  try {
    const gl = renderer.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return "low";
    if (/rtx|radeon rx|geforce gtx 1[0-9]|apple m[1-9]/i.test(name)) return "high";
  } catch (e) { /* ignore */ }
  return "mid";
}
export const Q = { level: "mid", auto: true, guess: guessLevel(), grass: 1 };
Q.level = Q.guess;
const listeners = [];
export const onQuality = (fn) => listeners.push(fn);

const PRESET = {
  low: { pr: 1, shadow: 1024, post: false, smaa: false, bloom: 0, grass: 0 },
  mid: { pr: Math.min(DPR, 1.25), shadow: 2048, post: true, smaa: false, bloom: 1, grass: 0.5 },
  high: { pr: Math.min(DPR, 1.75), shadow: 2048, post: true, smaa: true, bloom: 1, grass: 1 },
};

/* ---------- composer ---------- */
let composer = null, bloom = null, grade = null, smaa = null;
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uWarm: { value: 0 }, uNight: { value: 0 }, uGrey: { value: 0 },
    uSat: { value: 1.08 }, uCon: { value: 1.04 }, uVig: { value: 0.28 },
    uTint: { value: new THREE.Vector3(1, 1, 1) }, uFilter: { value: 0 }, uTime: { value: 0 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uWarm, uNight, uGrey, uSat, uCon, uVig, uFilter, uTime; uniform vec3 uTint;
    varying vec2 vUv;
    float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = luma(c);
      // golden hour: warm highlights, slightly teal shadows
      c = mix(c, c * vec3(1.17, 0.98, 0.80) + vec3(0.035, 0.008, -0.01), uWarm * 0.8);
      c = mix(c, c + (vec3(0.0, 0.02, 0.04) * (1.0 - l)), uWarm * 0.6);
      // night: cool blue, lifted blacks, a bit less saturation
      c = mix(c, c * vec3(0.82, 0.92, 1.18) + vec3(0.005, 0.012, 0.03), uNight * 0.8);
      // overcast / storm: desaturate
      float sat = uSat * (1.0 - 0.45 * uGrey) * (1.0 - 0.18 * uNight);
      l = luma(c);
      c = mix(vec3(l), c, sat);
      c = (c - 0.5) * uCon + 0.5;
      c *= uTint;
      // photo filters
      if (uFilter > 0.5 && uFilter < 1.5) { l = luma(c); c = vec3(l) * vec3(1.07, 0.96, 0.78); }            // sepia
      else if (uFilter > 1.5 && uFilter < 2.5) { l = luma(c); c = vec3(smoothstep(0.05, 0.95, l)); }      // black & white
      else if (uFilter > 2.5 && uFilter < 3.5) { c = pow(c, vec3(0.92)) * vec3(1.05, 1.0, 1.08); c = mix(vec3(luma(c)), c, 1.25); } // vivid film
      else if (uFilter > 3.5) { c = c * vec3(1.0, 0.93, 0.85) + vec3(0.05, 0.03, 0.06); c = mix(vec3(luma(c)), c, 0.8); } // faded retro
      // vignette
      vec2 d = vUv - 0.5; float v = smoothstep(0.85, 0.2, length(d * vec2(1.15, 1.0)));
      c *= mix(1.0 - uVig, 1.0, v);
      // a whisper of film grain so gradients don't band
      float n = fract(sin(dot(vUv * 913.0 + uTime, vec2(12.9898, 78.233))) * 43758.5453);
      c += (n - 0.5) * 0.012;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};
function buildComposer() {
  if (composer) return;
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.55, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  smaa = new SMAAPass(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
  composer.addPass(smaa);
  sizeComposer();
}
function sizeComposer() {
  if (!composer) return;
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
}
window.addEventListener("resize", sizeComposer);

function resizeShadow(n) {
  if (sun.shadow.mapSize.x === n) return;
  sun.shadow.mapSize.set(n, n);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
}
/** setQuality("low"|"mid"|"high", auto) */
export function setQuality(level, auto = Q.auto) {
  const p = PRESET[level] || PRESET.mid;
  const changed = level !== Q.level || !Q.applied;
  Q.level = level; Q.auto = auto; Q.applied = true; Q.grass = p.grass;
  renderer.setPixelRatio(p.pr);
  REFLECT.every = level === "low" ? 2 : 1;
  resizeShadow(p.shadow);
  sun.castShadow = true;
  if (p.post) buildComposer();
  if (smaa) smaa.enabled = p.smaa;
  sizeComposer();
  if (changed) listeners.forEach((fn) => fn(level));
}

/* ---------- per-frame ---------- */
const _tint = new THREE.Vector3(1, 1, 1);
export const POST = { filter: 0, tint: _tint, extraVig: 0, bloomBoost: 0 };
export function render(dt, t, info) {
  const p = PRESET[Q.level];
  if (!p.post || !composer) { renderer.render(scene, camera); return; }
  const u = grade.uniforms, wx = info.wx || {};
  const grey = Math.min(1, (wx.cloud || 0) * 0.9 + (wx.fog || 0) * 0.4);
  u.uWarm.value += (info.warm * (1 - grey) - u.uWarm.value) * Math.min(1, dt * 2);
  u.uNight.value += (info.night - u.uNight.value) * Math.min(1, dt * 2);
  u.uGrey.value += (grey - u.uGrey.value) * Math.min(1, dt * 1.5);
  u.uVig.value = 0.22 + info.night * 0.12 + POST.extraVig;
  u.uFilter.value = POST.filter; u.uTint.value.copy(POST.tint); u.uTime.value = t % 100;
  // bloom is subtle by day (sun glints, sea sparkle) and stronger at night (lamps, windows, lanterns)
  bloom.strength = (0.18 + info.night * 0.45 + POST.bloomBoost) * p.bloom;
  bloom.threshold = 1.6 - info.night * 0.55;   // white UI labels (1.0) never bloom; lamps, windows, sun glints do
  bloom.radius = 0.5;
  composer.render(dt);
}
export const debug = () => ({ level: Q.level, auto: Q.auto, guess: Q.guess, composer: !!composer, pr: renderer.getPixelRatio(), shadow: sun.shadow.mapSize.x });
