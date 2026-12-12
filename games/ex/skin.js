/* AI-made hero model (GLB with a humanoid skeleton) worn over the procedural rig.
   The procedural rig keeps doing all the animation (walk, sit, pray, every fight move); after each applyPose the
   skinned model's bones are turned to match it ("retargeting"), so a model needs a rig but no animation clips.
   Bones are found by name (Mixamo / Meshy / Tripo / Blender styles); left and right are matched by where the
   bones actually are, so a model whose "left" means the viewer's left still works.
   assets/models/models.json { hero: "hero.glb", heroTurn: degrees, heroHeight: metres (0 = match the rig),
     foes: { <foe id>: "foe-x.glb" | { file, turn, height } } }   (dojo / street opponents, see game.js FOES)
   or explorer.html?hero=<url> for a quick test. */
import { THREE } from "./core.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { PERSON_MAT } from "./actors.js";

export const SKIN = { status: "none", msg: "", url: "", on: false, rig: null };
/** whether AI models are wanted at all (Settings → Nhân vật); foes read it when a fight starts */
export const SKIN_PREF = { ai: true };
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _pq = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _f = new THREE.Quaternion(), _t = new THREE.Quaternion(), _r = new THREE.Quaternion(), _w = new THREE.Quaternion();
const SMOOTH = 26;   // 1/s: how fast the model's joints catch up with the rig (a light filter, softens snapped poses)

function sideOf(raw) {
  const n = raw.toLowerCase();
  if (/left/.test(n)) return "L";
  if (/right/.test(n)) return "R";
  if (/(^|[^a-z])l([^a-z]|$)/.test(n)) return "L";
  if (/(^|[^a-z])r([^a-z]|$)/.test(n)) return "R";
  return "";
}
function partOf(raw) {
  const n = raw.toLowerCase().replace(/^.*[:|]/, "").replace(/mixamorig\d*/g, "")
    .replace(/left|right/g, "").replace(/(^|[^a-z])[lr](?=[^a-z]|$)/g, "$1").replace(/[^a-z]/g, "")
    .replace(/^(def|bip|ccbase|org|bone)/, "");
  if (/^(hips?|pelvis)$/.test(n)) return "hips";
  if (/^(spine|spine0|chest|abdomen|torso|waist)$/.test(n)) return "spine";
  if (/^head$/.test(n)) return "head";
  if (/^(upleg|upperleg|thigh|leg?upper)$/.test(n)) return "thigh";
  if (/^(leg|lowerleg|calf|shin|knee|leglower)$/.test(n)) return "shin";
  if (/^(arm|upperarm|armupper)$/.test(n)) return "upper";
  if (/^(forearm|lowerarm|elbow|armlower)$/.test(n)) return "fore";
  return "";
}

let _json = null;
function models() {
  if (!_json) _json = fetch("../assets/models/models.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return _json;
}
const DIR = "../assets/models/";
async function manifest() {
  const q = new URLSearchParams(location.search).get("hero");
  if (q) return { url: q, turn: null, height: 0 };
  const j = await models();
  if (!j.hero) return null;
  return { url: DIR + j.hero, turn: j.heroTurn ? (j.heroTurn * Math.PI) / 180 : null, height: +j.heroHeight || 0 };
}
async function foeManifest(id) {
  const e = ((await models()).foes || {})[id];
  if (!e) return null;
  const o = typeof e === "string" ? { file: e } : e;
  return o.file ? { url: DIR + o.file, turn: o.turn ? (o.turn * Math.PI) / 180 : null, height: +o.height || 0 } : null;
}
const _gltf = new Map();   // url → Promise<gltf>, loaded once; each foe gets its own skeleton clone
function loadGltf(url) {
  if (!_gltf.has(url)) _gltf.set(url, new GLTFLoader().loadAsync(url).catch((e) => { _gltf.delete(url); throw e; }));
  return _gltf.get(url);
}
/** start downloading every foe model in the background so fights do not wait */
export async function preloadFoes() {
  const f = (await models()).foes || {};
  for (const id in f) { const m = await foeManifest(id); if (m) loadGltf(m.url).catch(() => {}); }
}
/** dress a foe rig in its AI model (if models.json has one for this id); resolves to the skin or null */
export async function skinFoe(rig, id, applyRest) {
  if (!SKIN_PREF.ai || !id) return null;
  const mf = await foeManifest(id); if (!mf) return null;
  let gltf;
  try { gltf = await loadGltf(mf.url); } catch (e) { console.warn("[skin] foe", id, e); return null; }
  if (!rig.root.parent) return null;   // the fight already ended
  try {
    const inst = { on: false };
    bind(inst, rig, cloneSkinned(gltf.scene), mf, applyRest);
    return inst;
  } catch (e) { console.warn("[skin] foe", id, e.message || e); return null; }
}

/** loads the hero model (if one is configured) and binds it to rig; resolves to SKIN */
export async function loadSkin(rig, applyRest) {
  const mf = await manifest();
  if (!mf) { SKIN.status = "none"; SKIN.msg = "Chưa có file nhân vật AI"; return SKIN; }
  SKIN.status = "loading"; SKIN.url = mf.url;
  let gltf;
  try { gltf = await loadGltf(mf.url); }
  catch (e) { SKIN.status = "error"; SKIN.msg = "Không tải được " + mf.url; console.warn("[skin]", SKIN.msg, e); return SKIN; }
  try { bind(SKIN, rig, gltf.scene, mf, applyRest); }
  catch (e) { SKIN.status = "error"; SKIN.msg = String(e.message || e); console.warn("[skin]", SKIN.msg); return SKIN; }
  SKIN.status = "ready"; SKIN.msg = "Đang dùng " + mf.url.split("/").pop();
  console.info("[skin] bound", SKIN.url, SKIN.bones, "bones");
  return SKIN;
}

function bind(S, rig, model, mf, applyRest) {
  // find the bones
  const bones = []; model.traverse((o) => { if (o.isBone) bones.push(o); });
  if (!bones.length) throw new Error("Model không có xương (cần rig trước khi xuất GLB)");
  const found = {};
  for (const b of bones) {
    const part = partOf(b.name); if (!part) continue;
    const key = part === "hips" || part === "spine" || part === "head" ? part : part + (sideOf(b.name) || "?");
    if (!found[key]) found[key] = [];
    found[key].push(b);
  }
  // the first spine below the hips, the head nearest the root
  const depth = (b) => { let d = 0; for (let o = b; o.parent; o = o.parent) d++; return d; };
  for (const k in found) found[k].sort((a, b) => depth(a) - depth(b));
  const one = (k) => (found[k] || [])[0];
  const need = ["hips", "thighL", "thighR", "shinL", "shinR", "upperL", "upperR", "foreL", "foreR"];
  // bones without a side in their name: split a pair by position later
  for (const p of ["thigh", "shin", "upper", "fore"]) if (!one(p + "L") && (found[p + "?"] || []).length >= 2) { found[p + "L"] = [found[p + "?"][0]]; found[p + "R"] = [found[p + "?"][1]]; }
  const miss = need.filter((k) => !one(k));
  if (miss.length) throw new Error("Không nhận ra xương: " + miss.join(", "));

  // a holder under the rig's root: it is what turns and scales the model
  const holder = new THREE.Group(); holder.name = "heroSkin";
  holder.add(model); rig.root.add(holder);
  model.updateMatrixWorld(true);
  // which way does it face? a "left" thigh sits on the character's left, +x when facing +z
  let turn = mf.turn;
  if (turn == null) {
    one("thighL").getWorldPosition(_a); one("thighR").getWorldPosition(_b);
    rig.root.worldToLocal(_a); rig.root.worldToLocal(_b);   // holder is unturned here, so this is the model's facing
    turn = _a.x > _b.x ? 0 : Math.PI;
  }
  holder.rotation.y = turn;
  holder.scale.setScalar(1); holder.updateMatrixWorld(true);
  // scale: hip height matches the rig (or the asked-for height)
  rig.root.updateMatrixWorld(true);
  const rootY = rig.root.getWorldPosition(_p).y;
  const hipY = one("hips").getWorldPosition(_a).y - rootY;
  // scale: overall height (the rig's people are ~2 m with their big heads); hip moves are scaled to the model's legs
  const box = new THREE.Box3().setFromObject(model);
  const k = (mf.height || 1.95) / Math.max(0.01, box.max.y - box.min.y);
  holder.scale.setScalar(k);
  const legR = (hipY * k) / 0.82;

  // put the procedural rig in its rest pose to measure it
  applyRest(rig);
  rig.root.updateMatrixWorld(true);
  // proc joints by side: the rig's armL/legL sit at -x
  const procL = rig.legL.position.x < 0 ? "neg" : "pos";
  const sideX = (b) => { b.getWorldPosition(_a); rig.root.worldToLocal(_a); return _a.x; };
  const pick = (part) => {   // [boneAtNegX, boneAtPosX]
    const L = one(part + "L"), R = one(part + "R");
    return sideX(L) < sideX(R) ? [L, R] : [R, L];
  };
  const [thN, thP] = pick("thigh"), [shN, shP] = pick("shin"), [upN, upP] = pick("upper"), [foN, foP] = pick("fore");
  const procNeg = procL === "neg" ? { leg: rig.legL, knee: rig.kneeL, arm: rig.armL, elbow: rig.elbowL } : { leg: rig.legR, knee: rig.kneeR, arm: rig.armR, elbow: rig.elbowR };
  const procPos = procL === "neg" ? { leg: rig.legR, knee: rig.kneeR, arm: rig.armR, elbow: rig.elbowR } : { leg: rig.legL, knee: rig.kneeL, arm: rig.armL, elbow: rig.elbowL };
  // spine chain between the first spine bone and the head: [spine, spine1, spine2 (chest)] + neck bones
  const spineB = one("spine"), headB = one("head");
  let path = [], ok = false;
  for (let x = headB && headB.parent; x; x = x.parent) { if (x === spineB) { ok = true; break; } if (x.isBone) path.unshift(x); }
  if (!ok) path = [];
  const neckB = path.filter((b) => /neck/i.test(b.name)), midB = path.filter((b) => !/neck/i.test(b.name));
  const chest = midB.length ? midB[midB.length - 1] : spineB;
  const pairs = [
    [rig.hips, one("hips"), null],
    [rig.torso, chest, null],
    [rig.head, one("head"), null],
    [procNeg.leg, thN, shN], [procPos.leg, thP, shP],
    [procNeg.knee, shN, null], [procPos.knee, shP, null],
    [procNeg.arm, upN, foN], [procPos.arm, upP, foP],
    [procNeg.elbow, foN, null], [procPos.elbow, foP, null],
  ].filter((p) => p[1]);

  const map = new Map();
  for (const [J, B, child] of pairs) {
    J.matrixWorld.decompose(_p, _q, _s); const qJ = _q.clone();
    B.matrixWorld.decompose(_p, _pq, _s); const qB = _pq.clone();
    const isLimb = J !== rig.hips && J !== rig.torso && J !== rig.head;
    if (isLimb) {
      // the bone's direction (to its child) is laid along the proc segment, which points down its local -y
      const c = child || B.children.find((o) => o.isBone);
      if (c) {
        B.getWorldPosition(_a); c.getWorldPosition(_b);
        const mdir = _b.sub(_a).normalize(), pdir = new THREE.Vector3(0, -1, 0).applyQuaternion(qJ);
        qB.premultiply(new THREE.Quaternion().setFromUnitVectors(mdir, pdir));
      }
    }
    const off = qJ.clone().invert().multiply(qB);
    const e = { J, off };
    if (J === rig.hips) {   // root-space hip offset, scaled by leg length so the feet stay on the ground
      B.getWorldPosition(_a); rig.root.worldToLocal(_a); J.getWorldPosition(_b); rig.root.worldToLocal(_b);
      e.pos = { r: legR, base: _a.clone().sub(_b.clone().multiplyScalar(legR)) };
    }
    map.set(B, e);
  }
  // bones the rig has no joint for: they take a share of a neighbour's turn instead of staying stiff
  const restW = (b) => { b.matrixWorld.decompose(_p, _q, _s); return _q.clone(); };
  const extras = new Map();
  const rel = (B, D, f) => { if (B && D && B !== D && !map.has(B) && map.has(D)) extras.set(B, { kind: "rel", D: map.get(D), f, restL: B.quaternion.clone(), relQ: restW(D).invert().multiply(restW(B)) }); };
  const chain = [spineB, ...midB];   // spine bends over all its bones, the chest takes the full torso turn
  chain.forEach((b, i) => { if (b !== chest) rel(b, chest, (i + 1) / chain.length); });
  neckB.forEach((b, i) => rel(b, headB, (i + 1) / (neckB.length + 1)));
  for (const up of [upN, upP]) if (up.parent && up.parent.isBone && !chain.includes(up.parent)) rel(up.parent, up, 0.22);   // shoulders shrug with the arm
  rig.root.matrixWorld.decompose(_p, _q, _s); const rootQ0 = _q.clone().invert();
  for (const sh of [shN, shP]) {   // feet stay flat on the ground while planted, point along the leg when kicking
    const ft = sh.children.find((o) => o.isBone); if (!ft) continue;
    ft.getWorldPosition(_a); rig.root.worldToLocal(_a);
    extras.set(ft, { kind: "foot", shin: sh, restL: ft.quaternion.clone(), flatRel: rootQ0.clone().multiply(restW(ft)), y0: _a.y });
  }
  fixArmWeights(model, [[upN, foN], [upP, foP]], one("hips"));
  // every bone, parents first, so each one sees its parent's fresh world matrix
  const order = []; model.traverse((o) => { if (o.isBone || o === model) order.push(o); });
  model.traverse((o) => { if (o.isSkinnedMesh || o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.userData.skin = true; o.userData.noCut = true; } });
  // procedural body meshes that the model replaces (held props keep their own materials and stay)
  const faceG = rig.face ? rig.face.g : null, inFace = (o) => { for (let x = o; x; x = x.parent) if (x === faceG) return true; return false; };
  const procMeshes = []; rig.body.traverse((o) => { if (o.isMesh && o.material === PERSON_MAT && !inFace(o)) procMeshes.push(o); });
  Object.assign(S, { faceG, rig, model, holder, map, extras, order, procMeshes, bones: map.size + extras.size, t: 0, snap: true });
  rig.afterPose = () => update(S);
  turnOn(S, true);
}

/** retarget the model to the rig's current pose (rig.afterPose) */
function update(S) {
  if (!S.on) return;
  const rig = S.rig;
  rig.root.updateMatrixWorld(true);
  const now = performance.now(), dt = S.t ? Math.min(0.1, (now - S.t) / 1000) : 0; S.t = now;
  const k = S.snap ? 1 : 1 - Math.exp(-dt * SMOOTH); S.snap = false;
  for (const e of S.map.values()) { e.J.matrixWorld.decompose(_p, _q, _s); (e.T || (e.T = new THREE.Quaternion())).copy(_q).multiply(e.off); }   // wanted world turns
  rig.root.matrixWorld.decompose(_p, _r, _s);   // _r: the character's facing
  for (const o of S.order) {
    const e = S.map.get(o), x = e ? null : S.extras.get(o);
    if (e || x) {
      o.parent.matrixWorld.decompose(_a, _pq, _s);
      if (e) _w.copy(e.T);
      else {
        _f.copy(_pq).multiply(x.restL);   // where it would be if it just rode along with its parent
        if (x.kind === "rel") _w.copy(x.D.T).multiply(x.relQ), _w.copy(_f.slerp(_w, x.f));
        else {
          o.getWorldPosition(_a); x.shin.getWorldPosition(_b);
          const down = Math.max(0, (_b.y - _a.y) / Math.max(1e-4, _a.distanceTo(_b)));   // 1 = shin upright
          rig.root.worldToLocal(_a);
          const w = Math.min(1, Math.max(0, 1 - (_a.y - x.y0) / 0.35)) * Math.min(1, Math.max(0, (down - 0.45) / 0.4)) * 0.85;
          _t.copy(_r).multiply(x.flatRel); _w.copy(_f.slerp(_t, w));
        }
      }
      _t.copy(_pq.invert()).multiply(_w);   // wanted local turn
      if (k >= 1) o.quaternion.copy(_t); else o.quaternion.slerp(_t, k);
      if (e && e.pos) {
        _b.setFromMatrixPosition(e.J.matrixWorld); rig.root.worldToLocal(_b);
        _b.multiplyScalar(e.pos.r).add(e.pos.base); rig.root.localToWorld(_b);
        _m.copy(o.parent.matrixWorld).invert(); o.position.copy(_b.applyMatrix4(_m));
      }
    }
    o.updateWorldMatrix(false, false);
  }
}

/* AI auto-rigs often tie the skirt / coat tail that hangs beside the hands to the arm bones, so a punch drags cloth along.
   Vertices tied to an arm but far from it (in the bind pose) are handed to the body bone they also follow, or the hips. */
function fixArmWeights(model, arms, hips) {
  model.traverse((m) => {
    if (!m.isSkinnedMesh || m.geometry.userData.armFix) return;
    const g = m.geometry, bones = m.skeleton.bones; g.userData.armFix = true;
    const bp = bones.map((b, i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(m.skeleton.boneInverses[i]).invert()));
    const hipI = bones.indexOf(hips);
    const sides = arms.map(([up, fo]) => {
      const iu = bones.indexOf(up), ifo = bones.indexOf(fo); if (iu < 0 || ifo < 0) return null;
      const hand = fo.children.find((o) => o.isBone), ih = hand ? bones.indexOf(hand) : -1;
      const U = bp[iu], F = bp[ifo], H = ih >= 0 ? bp[ih] : F.clone().lerp(U, -0.8), T = H.clone().add(H.clone().sub(F).multiplyScalar(0.9));
      const set = new Set(); up.traverse((o) => { const i = bones.indexOf(o); if (i >= 0) set.add(i); });
      return { set, segs: [[U, F], [F, H], [H, T]], thr: 0.35 * U.distanceTo(F), elbowY: F.y };
    }).filter(Boolean);
    if (!sides.length) return;
    const P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
    const v = new THREE.Vector3(), c = new THREE.Vector3(), seg = new THREE.Line3();
    let moved = 0;
    for (let i = 0; i < P.count; i++) {
      const side = sides.find((sd) => { for (let j = 0; j < 4; j++) if (SW.getComponent(i, j) > 0 && sd.set.has(SI.getComponent(i, j))) return true; return false; });
      if (!side) continue;
      v.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix);
      if (v.y > side.elbowY) continue;   // only what hangs below the elbows: skirts, coat tails, sashes
      let d = Infinity; for (const [a, b] of side.segs) { seg.set(a, b); seg.closestPointToPoint(v, true, c); d = Math.min(d, c.distanceTo(v)); }
      if (d < side.thr) continue;
      let armW = 0, best = -1, bestW = 0;
      for (let j = 0; j < 4; j++) {
        const bi = SI.getComponent(i, j), w = SW.getComponent(i, j);
        if (side.set.has(bi)) { armW += w; SW.setComponent(i, j, 0); } else if (w > bestW) { bestW = w; best = j; }
      }
      if (best >= 0) SW.setComponent(i, best, bestW + armW);
      else { SI.setComponent(i, 0, hipI >= 0 ? hipI : 0); SW.setComponent(i, 0, 1); }
      moved++;
    }
    SI.needsUpdate = SW.needsUpdate = true;
    if (moved) console.info("[skin] cloth freed from the arms:", moved, "vertices");
  });
}

function turnOn(S, on) {
  S.on = on; S.snap = true;
  S.holder.visible = on;
  for (const m of S.procMeshes) m.visible = !on;
  if (S.faceG) S.faceG.visible = !on;
  if (on) update(S);
}
/** the player's model on/off (also what foes will use from the next fight on) */
export function setSkinOn(on) {
  SKIN_PREF.ai = on;
  if (!SKIN.model) { SKIN.on = false; return; }
  turnOn(SKIN, on);
}
