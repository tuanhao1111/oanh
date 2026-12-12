/* =========================================================
   Nha Trang — 3D preloader
   An AI-made island with the Po Nagar Cham towers (assets/loader/ponagar-island.glb,
   created with Meshy) turns slowly on a 3D sea while the sun rises with the
   loading progress. The SVG dawn scene in index.html stays underneath as the
   fallback (no WebGL, reduced motion, or the model fails to load).
   main.js shares the shown progress through window.__loaderShown.
   ========================================================= */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL = "assets/loader/ponagar-island.glb";
const loaderEl = document.querySelector(".loader");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = matchMedia("(max-width: 768px), (pointer: coarse)").matches;

if (loaderEl && !reduceMotion) start();

function start() {
  const canvas = document.createElement("canvas");
  canvas.className = "loader-3d";
  canvas.setAttribute("aria-hidden", "true");
  loaderEl.insertBefore(canvas, loaderEl.querySelector(".loader-ui"));

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: "high-performance" });
  } catch (e) {
    canvas.remove();
    window.__loader3d = "failed";
    loaderEl.classList.remove("use-3d"); // show the SVG dawn instead
    return;
  }
  window.__loader3d = "loading";
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.25 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 2000);

  /* ---------- colours: night → dawn ---------- */
  const C = (h) => new THREE.Color(h);
  const NIGHT = { top: C("#050d1f"), mid: C("#14203f"), hor: C("#2b2c52"), sea: C("#06162a") };
  const DAWN = { top: C("#2a4f8f"), mid: C("#8a6a9a"), hor: C("#ffb37a"), sea: C("#123a5c") };
  const col = { top: new THREE.Color(), mid: new THREE.Color(), hor: new THREE.Color(), sea: new THREE.Color() };
  const sunDir = new THREE.Vector3();

  /* ---------- sky dome with sun + stars ---------- */
  const skyU = {
    uTop: { value: col.top }, uMid: { value: col.mid }, uHor: { value: col.hor },
    uSun: { value: sunDir }, uP: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: skyU,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHor, uSun; uniform float uP; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float y = max(d.y, 0.0);
          vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.18, y));
          c = mix(c, uTop, smoothstep(0.15, 0.6, y));
          float s = max(dot(d, normalize(uSun)), 0.0);
          c += vec3(1.0, 0.62, 0.36) * pow(s, 6.0) * 0.45 * uP;        // warm glow around the sun
          c += vec3(1.0, 0.8, 0.55) * pow(s, 60.0) * 0.6 * uP;
          c = mix(c, vec3(1.0, 0.93, 0.78), smoothstep(0.9993, 0.9996, s)); // sun disc
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  scene.add(sky);

  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 700; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(1 - Math.random() * 0.9); // upper hemisphere
    sp.push(Math.sin(ph) * Math.cos(th) * 800, Math.cos(ph) * 800 + 20, Math.sin(ph) * Math.sin(th) * 800);
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, depthWrite: false });
  scene.add(new THREE.Points(starGeo, starMat));

  /* ---------- sea: procedural waves, sky reflection, sun glitter ---------- */
  const seaU = {
    uTime: { value: 0 }, uSun: { value: sunDir }, uP: { value: 0 },
    uSky: { value: col.mid }, uHor: { value: col.hor }, uDeep: { value: col.sea },
  };
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(2000, 2000, 1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: seaU,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform float uTime, uP; uniform vec3 uSun, uSky, uHor, uDeep; varying vec3 vW;
        vec2 grad(vec2 p){
          vec2 g = vec2(0.0);
          vec2 k[5]; k[0]=vec2(0.9,0.3); k[1]=vec2(-0.4,1.1); k[2]=vec2(1.7,-0.8); k[3]=vec2(-2.3,-1.4); k[4]=vec2(3.1,2.2);
          float a[5]; a[0]=0.10; a[1]=0.08; a[2]=0.045; a[3]=0.03; a[4]=0.02;
          for(int i=0;i<5;i++){ float f = dot(k[i], p) + uTime * (0.6 + float(i) * 0.35); g += k[i] * a[i] * cos(f); }
          return g;
        }
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          float dist = length(vW.xz - cameraPosition.xz);
          vec2 g = grad(vW.xz * 1.4) * 0.4 * (1.0 - smoothstep(10.0, 70.0, dist));
          vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
          vec3 R = reflect(-V, N);
          float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 skyC = mix(uHor, uSky, smoothstep(0.0, 0.35, R.y));
          vec3 c = mix(uDeep, skyC, fres);
          vec3 S = normalize(uSun);
          float spec = pow(max(dot(R, S), 0.0), 220.0);
          c += vec3(1.0, 0.78, 0.5) * spec * 3.0 * smoothstep(0.05, 0.6, uP);
          c += vec3(1.0, 0.6, 0.35) * pow(max(dot(R, S), 0.0), 12.0) * 0.12 * uP;
          c = mix(c, uHor, smoothstep(120.0, 800.0, dist));            // haze to the horizon
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  scene.add(sea);

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0x9fb6ff, 0x0a1a2a, 0.5);
  const sun = new THREE.DirectionalLight(0xffc48a, 0);
  const moon = new THREE.DirectionalLight(0x8fa8ff, 0.6);
  moon.position.set(-20, 30, 25);
  const fill = new THREE.DirectionalLight(0xffe2c4, 0); // warm light on the side facing the camera
  fill.position.set(12, 10, 30);
  scene.add(hemi, sun, moon, fill);

  /* ---------- the island model ---------- */
  const island = new THREE.Group();
  scene.add(island);
  let size = 6, ready = false, readyAt = 0;
  island.visible = false;

  new GLTFLoader().load(MODEL, (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const dims = box.getSize(new THREE.Vector3());
    const s = size / Math.max(dims.x, dims.y, dims.z);
    model.scale.setScalar(s);
    box.setFromObject(model);
    const c = box.getCenter(new THREE.Vector3());
    model.position.set(-c.x, -box.min.y - (box.max.y - box.min.y) * 0.06, -c.z); // sink the base a little
    model.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material.envMapIntensity = 0.6;
        if (o.material.map) o.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
      }
    });
    island.add(model);
    ready = true;
    readyAt = clock.getElapsedTime();
    window.__loader3d = "ready";
  }, undefined, () => {
    window.__loader3d = "failed";
    loaderEl.classList.remove("use-3d");
    stop();
  });

  /* ---------- life around the island (built in code, no extra downloads) ---------- */
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,240,200,1)"); grd.addColorStop(0.25, "rgba(255,180,90,.65)"); grd.addColorStop(1, "rgba(255,140,60,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const glowSprite = (s) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    sp.scale.setScalar(s); return sp;
  };

  // Lanterns around the foot of the towers: lit at night, fading out with the sunrise
  const lanterns = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const l = glowSprite(0.9);
    l.position.set(Math.cos(a) * 2.5, 0.9 + (i % 3) * 0.55, Math.sin(a) * 2.5);
    l.userData.phase = Math.random() * 6;
    island.add(l); lanterns.push(l);
  }
  const lampLight = new THREE.PointLight(0xffa860, 0, 14, 1.6);
  lampLight.position.set(0, 2, 2.5);
  island.add(lampLight);

  // Basket boats (thúng chai) with a fisherman in a conical hat, drifting around the island
  const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const wood = M(0x5a3d24, 0.9), rimMat = M(0x3e2a18, 0.9), shirt = M(0x2f5d8a), skin = M(0xc28e62), hat = M(0xe6d6a2, 0.7);
  const boats = [];
  [[5.4, 0.0, 0.05], [7.2, 2.3, -0.035], [6.2, 4.2, 0.045]].forEach(([rad, start, speed], i) => {
    const b = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), wood);
    bowl.scale.y = 0.55; b.add(bowl);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 20), rimMat);
    rim.rotation.x = Math.PI / 2; b.add(rim);
    const man = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.42, 8), shirt); body.position.y = 0.2; man.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skin); head.position.y = 0.5; man.add(head);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 14), hat); cone.position.y = 0.6; man.add(cone);
    const oar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.1), rimMat); oar.position.set(0.18, 0.25, 0.25); oar.rotation.x = -0.6; man.add(oar);
    man.position.set(-0.12, -0.05, 0); b.add(man);
    const lamp = glowSprite(0.6); lamp.position.set(0.3, 0.45, -0.2); b.add(lamp);
    b.userData = { rad, start, speed, lamp, oar, phase: i * 1.7 };
    b.scale.setScalar(0.9);
    scene.add(b); boats.push(b);
  });

  // Seagulls circling above the island once the sky brightens
  const gullMat = new THREE.MeshBasicMaterial({ color: 0xf4efe6, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.12, 0, 0, 0.12, 0.7, 0.05, 0.02], 3));
  wingGeo.computeVertexNormals();
  const gulls = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const l = new THREE.Mesh(wingGeo, gullMat), r = new THREE.Mesh(wingGeo, gullMat);
    r.scale.x = -1; g.add(l, r);
    g.userData = { l, r, rad: 6 + i * 1.3, h: 6.5 + (i % 3) * 1.1, speed: 0.22 + i * 0.03, phase: i * 1.25 };
    g.scale.setScalar(0.75);
    scene.add(g); gulls.push(g);
  }

  /* ---------- fireflies & golden dust drifting around the island ---------- */
  const FF = isMobile ? 40 : 70;
  const ffPos = new Float32Array(FF * 3), ffSeed = [];
  for (let i = 0; i < FF; i++) {
    ffSeed.push({ a: Math.random() * Math.PI * 2, r: 2.4 + Math.random() * 4.2, y: 0.4 + Math.random() * 4.2, s: (Math.random() - 0.5) * 0.25, ph: Math.random() * 10 });
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ map: glowTex, size: 0.32, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe08a, toneMapped: false });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  scene.add(fireflies);

  /* ---------- soft clouds & a crescent moon ---------- */
  const softTex = (draw) => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 128;
    draw(c.getContext("2d"), 256, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const cloudTex = softTex((g, w, h) => {
    for (let i = 0; i < 22; i++) {
      const x = 40 + Math.random() * 176, y = 55 + Math.random() * 30, r = 16 + Math.random() * 30;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, "rgba(255,255,255,.42)"); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  });
  const clouds = [];
  const cloudNight = C("#2a3566"), cloudDawn = C("#ffc2a0");
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false }));
    const sc = 90 + Math.random() * 120;
    m.scale.set(sc, sc * 0.35, 1);
    m.position.set(-420 + i * 100 + Math.random() * 60, 40 + Math.random() * 90, -380 - Math.random() * 120);
    m.userData.speed = 2 + Math.random() * 3;
    scene.add(m); clouds.push(m);
  }
  const moonTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#f4f1e4"; g.beginPath(); g.arc(64, 64, 22, 0, 7); g.fill();
    g.globalCompositeOperation = "destination-out";         // bite out a crescent
    g.beginPath(); g.arc(75, 58, 20, 0, 7); g.fill();
    g.globalCompositeOperation = "destination-over";        // soft halo behind the crescent only
    const halo = g.createRadialGradient(56, 70, 10, 64, 64, 64);
    halo.addColorStop(0, "rgba(220,230,255,.22)"); halo.addColorStop(1, "rgba(220,230,255,0)");
    g.fillStyle = halo; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  moonSprite.position.set(150, 190, -520);
  moonSprite.scale.setScalar(70);
  scene.add(moonSprite);

  /* ---------- floating flower lanterns (hoa đăng) with light pools on the water ---------- */
  const pool = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const petalMat = new THREE.MeshStandardMaterial({ color: 0xff8fb1, emissive: 0xff6a8a, emissiveIntensity: 0.6, roughness: 0.6, side: THREE.DoubleSide });
  const petalGeo = new THREE.ConeGeometry(0.09, 0.26, 4);
  const hoaDang = [];
  for (let i = 0; i < (isMobile ? 9 : 14); i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 6; k++) {                            // a little open lotus
      const a = (k / 6) * Math.PI * 2;
      const pe = new THREE.Mesh(petalGeo, petalMat);
      pe.position.set(Math.cos(a) * 0.1, 0.08, Math.sin(a) * 0.1);
      pe.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      g.add(pe);
    }
    const flame = glowSprite(0.55); flame.position.y = 0.2; g.add(flame);
    const light = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), pool.clone());
    light.position.y = 0.02; g.add(light);
    g.userData = { a: Math.random() * Math.PI * 2, r: 3.6 + Math.random() * 5.5, s: 0.02 + Math.random() * 0.03, ph: Math.random() * 6, flame, light };
    scene.add(g); hoaDang.push(g);
  }

  function animateDecor(t, p) {
    const night = 1 - sm(0.3, 0.9, p);
    // fireflies: bright at night, a faint golden dust remains at dawn
    for (let i = 0; i < FF; i++) {
      const u = ffSeed[i], a = u.a + t * u.s;
      ffPos[i * 3] = Math.cos(a) * u.r + Math.sin(t * 0.7 + u.ph) * 0.3;
      ffPos[i * 3 + 1] = u.y + Math.sin(t * 0.9 + u.ph) * 0.35;
      ffPos[i * 3 + 2] = Math.sin(a) * u.r + Math.cos(t * 0.6 + u.ph) * 0.3;
    }
    ffGeo.attributes.position.needsUpdate = true;
    ffMat.opacity = 0.25 + 0.75 * night;
    ffMat.size = 0.32 * (0.85 + 0.15 * Math.sin(t * 4));

    clouds.forEach((c) => {
      c.position.x += c.userData.speed * 0.016;
      if (c.position.x > 520) c.position.x = -520;
      c.material.color.copy(cloudNight).lerp(cloudDawn, Math.pow(p, 0.9));
      c.material.opacity = 0.55 + 0.35 * p;
    });
    moonSprite.material.opacity = 1 - sm(0.35, 0.95, p);

    hoaDang.forEach((g) => {
      const u = g.userData, a = u.a + t * u.s;
      g.position.set(Math.cos(a) * u.r, Math.sin(t * 1.4 + u.ph) * 0.04, Math.sin(a) * u.r);
      g.rotation.y = t * 0.2 + u.ph;
      const flick = 0.85 + 0.15 * Math.sin(t * 6 + u.ph);
      u.flame.material.opacity = (0.35 + 0.65 * night) * flick;
      u.light.material.opacity = 0.55 * night * flick;
    });
    petalMat.emissiveIntensity = 0.25 + 0.6 * night;
  }

  function animateLife(t, p) {
    animateDecor(t, p);
    const night = 1 - sm(0.25, 0.85, p);
    lanterns.forEach((l) => { l.material.opacity = night * (0.75 + 0.25 * Math.sin(t * 3 + l.userData.phase)); });
    lampLight.intensity = 6 * night;
    boats.forEach((b) => {
      const u = b.userData, a = u.start + t * u.speed;
      b.position.set(Math.cos(a) * u.rad, Math.sin(t * 1.3 + u.phase) * 0.06 - 0.12, Math.sin(a) * u.rad);
      b.rotation.set(Math.sin(t * 1.1 + u.phase) * 0.08, -a + (u.speed > 0 ? 0 : Math.PI), Math.cos(t * 0.9 + u.phase) * 0.08);
      u.oar.rotation.y = Math.sin(t * 2 + u.phase) * 0.5;
      u.lamp.material.opacity = night;
    });
    const birds = sm(0.3, 0.6, p);
    gulls.forEach((g) => {
      const u = g.userData, a = u.phase + t * u.speed;
      g.visible = birds > 0.01;
      g.position.set(Math.cos(a) * u.rad, u.h + Math.sin(t * 0.7 + u.phase) * 0.4 + (1 - birds) * 6, Math.sin(a) * u.rad);
      g.rotation.y = -a; // fly along the circle
      const flap = Math.sin(t * 7 + u.phase) * 0.5;
      u.l.rotation.z = flap; u.r.rotation.z = -flap;
    });
  }

  /* ---------- leaving: dive towards the sea (main.js fires "loader:leave") ---------- */
  let leaveAt = -1;
  addEventListener("loader:leave", () => { leaveAt = clock.getElapsedTime(); }, { once: true });

  /* ---------- sizing ---------- */
  function resize() {
    const w = loaderEl.clientWidth || innerWidth, h = loaderEl.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the island readable on tall phone screens
    camera.fov = camera.aspect < 0.8 ? 52 : 36;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener("resize", resize);

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let shown = 0, raf = 0, stopped = false;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function frame() {
    if (stopped) return;
    if (!loaderEl.isConnected) { stop(); return; }
    raf = requestAnimationFrame(frame);
    const t = clock.getElapsedTime();
    const target = window.__loaderShown ?? window.__bg3dProgress ?? 0;
    shown += (target - shown) * 0.08;
    const p = shown;

    const k = Math.pow(p, 0.8);
    col.top.copy(NIGHT.top).lerp(DAWN.top, k);
    col.mid.copy(NIGHT.mid).lerp(DAWN.mid, k);
    col.hor.copy(NIGHT.hor).lerp(DAWN.hor, k);
    col.sea.copy(NIGHT.sea).lerp(DAWN.sea, k);

    // the sun climbs out of the sea behind-right of the island
    const elev = THREE.MathUtils.degToRad(-6 + 22 * p), az = THREE.MathUtils.degToRad(-152);
    sunDir.set(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az)).normalize();
    sun.position.copy(sunDir).multiplyScalar(50);
    sun.intensity = 3.0 * sm(0.05, 0.9, p);
    fill.intensity = 0.25 + 1.6 * sm(0.1, 1, p);
    moon.intensity = 0.8 * (1 - sm(0.2, 0.8, p));
    hemi.intensity = 0.5 + 1.0 * p;
    hemi.color.copy(col.mid).lerp(C("#ffffff"), 0.5);
    starMat.opacity = Math.max(0, 1 - p * 1.3);

    skyU.uP.value = p;
    seaU.uP.value = p;
    seaU.uTime.value = t;

    // slow turntable; the island rises out of the sea once the model has loaded
    island.rotation.y = t * 0.22;
    if (ready) {
      const e = 1 - Math.pow(1 - Math.min(1, (t - readyAt) / 1.6), 3);
      island.visible = true;
      island.position.y = -size * 1.1 * (1 - e);
    }
    animateLife(t, p);

    const near = sm(0.9, 1, p);
    // the island sits in the lower half, under the title
    const r = 22 - 3 * near, sway = Math.sin(t * 0.25) * 0.12;
    let camY = 3.2 + 0.6 * near, lookY = size * 0.95, rr = r;
    if (leaveAt >= 0) {
      // swoop down over the water past the island, brightening into morning
      const d = Math.min(1, (t - leaveAt) / 1.8), e = d * d * (3 - 2 * d);
      rr = r * (1 - 0.55 * e);
      camY = camY + (0.7 - camY) * e;
      lookY = lookY + (1.2 - lookY) * e;
      renderer.toneMappingExposure = 1 + 1.4 * e * e;
    }
    camera.position.set(Math.sin(sway) * rr, camY, Math.cos(sway) * rr);
    camera.lookAt(0, lookY, 0);

    renderer.render(scene, camera);
    if (!canvas.classList.contains("is-ready")) canvas.classList.add("is-ready"); // sky + sea show at once
  }
  raf = requestAnimationFrame(frame);

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        for (const m of [].concat(o.material)) {
          for (const key in m) if (m[key] && m[key].isTexture) m[key].dispose();
          m.dispose();
        }
      }
    });
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
}
