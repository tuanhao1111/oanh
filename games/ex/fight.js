/* 2.5D one-on-one fights: the camera locks to the side, both fighters move along one lane.
   Health, rage and stamina bars, rounds, blocking and parrying, four skills, hit-stop, camera shake,
   slow motion on a knockout, AI opponents with their own styles. */
import { THREE, scene } from "./core.js";
import { person, applyPose, pose, PEOPLE, setFace } from "./actors.js";
import { burst, dust, trail, trailUpdate, updateFx, clearFx, limbEnds } from "./fightfx.js";
import { SFX } from "./ui.js";
import { skinFoe } from "./skin.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - (1 - t) * (1 - t);
const V3 = THREE.Vector3;

/* ---------------- poses (character faces local +z) ---------------- */
const GUARD = { lax: -1.25, laz: -0.12, le: -1.95, rax: -1.0, raz: 0.18, re: -2.2 };
const STANCE = pose({ hipsDrop: 0.1, lhx: -0.38, rhx: 0.3, lk: 0.45, rk: 0.55, lhz: -0.08, rhz: 0.08, torsoY: -0.38, torsoX: 0.1, headY: 0.32, ...GUARD });
const P = {
  stance: STANCE,
  crouch: pose({ hipsDrop: 0.42, lhx: -0.95, rhx: -0.55, lk: 1.75, rk: 1.6, torsoX: 0.45, torsoY: -0.3, headX: -0.25, headY: 0.25, ...GUARD }),
  block: pose({ hipsDrop: 0.14, lhx: -0.3, rhx: 0.3, lk: 0.5, rk: 0.55, torsoX: 0.25, headX: 0.25, lax: -1.55, laz: 0.45, le: -2.3, rax: -1.55, raz: -0.45, re: -2.3 }),
  crouchBlock: pose({ hipsDrop: 0.42, lhx: -0.95, rhx: -0.55, lk: 1.75, rk: 1.6, torsoX: 0.5, headX: 0.2, lax: -1.4, laz: 0.45, le: -2.3, rax: -1.4, raz: -0.45, re: -2.3 }),
  jump: pose({ lhx: -0.9, rhx: -0.35, lk: 1.5, rk: 1.2, torsoX: 0.15, ...GUARD }),
  jabWind: pose({ ...STANCE, torsoY: -0.6, rax: -0.9, re: -2.35 }),
  jab: pose({ ...STANCE, torsoY: 0.4, torsoX: 0.18, rax: -1.62, raz: 0.02, re: -0.08, headY: 0.05 }),
  jabL: pose({ ...STANCE, torsoY: -0.75, torsoX: 0.15, lax: -1.62, laz: -0.02, le: -0.08, headY: 0.5 }),
  kickWind: pose({ ...STANCE, rhx: -0.5, rk: 1.9, torsoX: -0.1, lk: 0.3 }),
  kick: pose({ ...STANCE, hipsDrop: 0.02, lhx: 0.12, lk: 0.2, rhx: -1.6, rhz: 0.12, rk: 0.08, torsoX: -0.38, torsoY: -0.1, headX: 0.3, lax: -0.6, laz: -0.5, le: -1.2, rax: 0.3, raz: 0.5, re: -0.9 }),
  kickL: pose({ ...STANCE, hipsDrop: 0.02, rhx: 0.12, rk: 0.2, lhx: -1.6, lhz: -0.12, lk: 0.08, torsoX: -0.38, torsoY: 0.2, headX: 0.3, lax: 0.3, laz: -0.5, le: -0.9, rax: -0.6, raz: 0.5, re: -1.2 }),
  songWind: pose({ hipsDrop: 0.35, lhx: -0.6, rhx: -0.6, lk: 1.4, rk: 1.4, torsoX: 0.5, lax: 0.7, rax: 0.7, le: -0.4, re: -0.4 }),
  song: pose({ bodyRX: -0.35, lhx: -1.55, rhx: -1.45, lk: 0.05, rk: 0.2, lhz: -0.06, rhz: 0.06, torsoX: -0.5, headX: 0.55, lax: 0.9, laz: -0.6, le: -0.3, rax: 0.9, raz: 0.6, re: -0.3 }),
  thietWind: pose({ hipsDrop: 0.28, lhx: -0.6, rhx: 0.45, lk: 0.9, rk: 0.7, torsoY: -0.95, torsoX: 0.05, lax: -1.45, laz: -0.1, le: -0.3, rax: 0.45, raz: 0.25, re: -2.35, headY: 0.7 }),
  thiet: pose({ hipsDrop: 0.22, lhx: -0.85, rhx: 0.6, lk: 0.75, rk: 0.25, torsoY: 0.65, torsoX: 0.42, lax: 0.2, laz: -0.3, le: -1.6, rax: -1.66, raz: 0.0, re: -0.02, headY: -0.2 }),
  taoWind: pose({ hipsDrop: 0.55, lhx: -1.2, rhx: -0.2, lk: 2.0, rk: 1.6, torsoX: 0.55, torsoY: 0.5, lax: -0.4, le: -0.6, rax: -0.4, re: -0.6 }),
  tao: pose({ hipsDrop: 0.58, lhx: -1.25, lk: 2.05, rhx: -1.35, rhz: 0.55, rk: 0.0, torsoX: 0.62, torsoY: -0.6, headY: 0.5, lax: -0.2, laz: -0.6, le: -0.3, rax: -0.3, raz: 0.4, re: -0.5 }),
  upper: pose({ hipsDrop: 0.05, lhx: -0.5, rhx: 0.3, lk: 0.3, rk: 0.4, torsoY: 0.5, torsoX: -0.25, headX: -0.3, rax: -2.7, raz: 0.1, re: -0.6, lax: -0.6, le: -1.8 }),
  hit: pose({ bodyRX: -0.12, hipsDrop: 0.08, lk: 0.35, rk: 0.4, torsoX: -0.45, torsoY: 0.3, headX: -0.55, headY: -0.3, lax: 0.35, laz: -0.5, le: -0.6, rax: 0.4, raz: 0.5, re: -0.7 }),
  hitLow: pose({ hipsDrop: 0.25, lk: 0.9, rk: 0.6, torsoX: 0.5, headX: 0.3, lax: -0.4, le: -1.2, rax: -0.3, re: -1.3 }),
  stagger: pose({ bodyRX: -0.2, torsoX: -0.35, headX: -0.4, lax: -0.6, laz: -0.9, le: -0.3, rax: -0.6, raz: 0.9, re: -0.3, lk: 0.3, rk: 0.3 }),
  down: pose({ bodyRX: -1.5, bodyY: 0.12, lhx: -0.25, rhx: -0.05, lk: 0.5, rk: 0.15, torsoX: 0.1, headX: 0.3, lax: -2.6, laz: -0.3, le: -0.4, rax: -2.4, raz: 0.4, re: -0.6 }),
  getup: pose({ hipsDrop: 0.45, lhx: -1.0, rhx: -0.3, lk: 1.8, rk: 1.2, torsoX: 0.6, lax: -0.6, le: -1.0, rax: -0.3, re: -0.8 }),
  win: pose({ hipsDrop: 0.02, lhx: -0.15, rhx: 0.15, lk: 0.1, rk: 0.1, torsoX: -0.1, headX: -0.25, rax: -2.95, raz: 0.15, re: -0.15, lax: -0.9, laz: -0.2, le: -1.9 }),
  bow: pose({ torsoX: 0.6, headX: 0.25, lax: -1.0, laz: 0.48, le: -1.5, rax: -1.0, raz: -0.48, re: -1.5 }),
};
const walkLegs = (ph, amt) => ({ lhx: STANCE.lhx + Math.sin(ph) * 0.32 * amt, rhx: STANCE.rhx - Math.sin(ph) * 0.32 * amt, lk: STANCE.lk + Math.max(0, Math.cos(ph)) * 0.5 * amt, rk: STANCE.rk + Math.max(0, -Math.cos(ph)) * 0.5 * amt });

/* ---------------- moves ----------------
   start/act/rec in seconds; range from the attacker's centre; high: misses a crouching target; low: misses a jumping one */
export const MOVES = {
  jab: { name: "Đấm", start: 0.07, act: 0.08, rec: 0.15, dmg: 5, range: 1.25, hs: 0.24, push: 0.18, sta: 3, rage: 5, high: true, wind: "jabWind", hit: "jab" },
  kick: { name: "Đá", start: 0.13, act: 0.1, rec: 0.25, dmg: 8, range: 1.6, hs: 0.32, push: 0.5, sta: 6, rage: 6, wind: "kickWind", hit: "kick" },
  song: { name: "Song phi cước", skill: 1, start: 0.22, act: 0.24, rec: 0.3, dmg: 14, range: 1.35, hs: 0.5, push: 1.4, sta: 25, rage: 9, travel: 3.2, air: true, guardBreak: true, wind: "songWind", hit: "song", cd: 1.6 },
  thiet: { name: "Thiết quyền", skill: 1, start: 0.42, act: 0.1, rec: 0.36, dmg: 16, range: 1.35, hs: 0.6, push: 2.8, sta: 25, rage: 9, step: 0.9, wind: "thietWind", hit: "thiet", cd: 1.6 },
  tao: { name: "Tảo địa", skill: 1, start: 0.18, act: 0.13, rec: 0.38, dmg: 10, range: 1.7, hs: 0.9, push: 0.3, sta: 20, rage: 8, low: true, down: true, wind: "taoWind", hit: "tao", cd: 1.4 },
};
const SUPER = { name: "Sóng Nha Trang", dmg: [5, 5, 6, 6, 12], poses: ["jab", "jabL", "kick", "kickL", "upper"] };
/* which fist / foot strikes in each hit pose, and its trail colour */
const LIMB = { jab: ["handR"], jabL: ["handL"], kick: ["footR"], kickL: ["footL"], song: ["footR", "footL"], thiet: ["handR"], tao: ["footR"], upper: ["handR"] };
const TRAIL_C = { jab: 0xfff0b8, jabL: 0xfff0b8, kick: 0xffa040, kickL: 0xffa040, song: 0x5fd8ff, thiet: 0xff5a2a, tao: 0x7dff9a, upper: 0xffd23f, super: 0xffc23a };
/** the striking limbs right now ({ key, limbs, color }) or null; loose = also the wind-up */
function strike(a, loose) {
  if (a.st === "atk" && a.mv) {
    const m = a.mv.m, t = a.t, key = a.mv.left ? m.hit + "L" : m.hit;
    if (!loose && (t < m.start * 0.45 || t > m.start + m.act + m.rec * 0.35)) return null;
    return LIMB[key] ? { key, limbs: LIMB[key], color: TRAIL_C[key] } : null;
  }
  if (a.st === "super" && a.sup?.conn) {
    const t = a.t - a.sup.t0, i = Math.min(4, Math.floor(t / 0.3)), ph = (t % 0.3) / 0.3, key = SUPER.poses[i];
    if (!loose && (ph < 0.15 || ph > 0.8)) return null;
    return { key, limbs: LIMB[key], color: TRAIL_C.super };
  }
  return null;
}

/* ---------------- fighters ---------------- */
function fighter(rig, o) {
  return { rig, name: o.name, isP: !!o.isP, u: 0, y: 0, vy: 0, face: 1, maxHp: o.hp, hp: o.hp * (o.hpFrac ?? 1), shown: 0, rage: o.rage0 || 0, sta: 100,
    dmgMul: o.dmg || 1, spd: o.spd || 1, st: "idle", t: 0, mv: null, mvHit: false, cd: {}, crouch: false, blocking: false, blockT: 9, combo: 0, comboT: 0, walkPh: 0, walk: 0,
    ai: o.ai || null, aiT: 0.6, aiHold: 0, aiMove: 0, aiBlock: 0, wins: 0, sup: null, inv: 0, fell: false, whoosh: false, trails: null };
}

/* ---------------- HUD ---------------- */
const CSS = `
#fgHud{position:fixed;inset:0;pointer-events:none;z-index:60;font-family:Manrope,system-ui,sans-serif;color:#fff;display:none}
#fgHud.on{display:block}
#fgHud .bars{position:absolute;top:14px;left:16px;right:16px;display:grid;grid-template-columns:1fr auto 1fr;gap:14px;align-items:start}
#fgHud .side{display:grid;gap:5px}
#fgHud .side.r{direction:rtl}
#fgHud .nm{font:900 15px/1 Manrope,sans-serif;letter-spacing:.04em;text-shadow:0 2px 6px #000;direction:ltr;display:flex;gap:.5rem;align-items:center}
#fgHud .side.r .nm{justify-content:flex-end}
#fgHud .pips{display:flex;gap:4px}#fgHud .pips i{width:11px;height:11px;border-radius:50%;border:2px solid #ffd23f;display:block}#fgHud .pips i.w{background:#ffd23f;box-shadow:0 0 8px #ffd23f}
#fgHud .hp{position:relative;height:22px;border-radius:6px;background:rgba(0,0,0,.55);border:2px solid rgba(255,255,255,.75);overflow:hidden;transform:skewX(-14deg)}
#fgHud .side.r .hp{transform:skewX(14deg)}
#fgHud .hp b,#fgHud .hp i{position:absolute;top:0;bottom:0;left:0}
#fgHud .side.r .hp b,#fgHud .side.r .hp i{left:auto;right:0}
#fgHud .hp i{background:#fff;opacity:.85}
#fgHud .hp b{background:linear-gradient(180deg,#ffe15a,#f39c12 55%,#c0392b);transition:width .08s}
#fgHud .hp b.low{background:linear-gradient(180deg,#ff8a80,#e53935 60%,#8e1b1b);animation:fgBlink .5s infinite alternate}
#fgHud .rg{height:9px;border-radius:5px;background:rgba(0,0,0,.5);overflow:hidden;width:72%;border:1px solid rgba(255,255,255,.35)}
#fgHud .rg b{display:block;height:100%;background:linear-gradient(90deg,#ff6a00,#ffd23f);width:0}
#fgHud .rg.full{box-shadow:0 0 12px #ff9800;animation:fgBlink .35s infinite alternate}
#fgHud .fst{height:5px;border-radius:5px;background:rgba(0,0,0,.45);overflow:hidden;width:55%}
#fgHud .fst b{display:block;height:100%;background:#7fd6ff;width:100%}
#fgHud .lbl{font:800 10px/1 Manrope;opacity:.8;direction:ltr}
#fgHud .mid{text-align:center;min-width:86px}
#fgHud .tm{font:900 40px/1 Manrope;text-shadow:0 3px 10px #000}
#fgHud .rd{font:800 11px/1.4 Manrope;opacity:.85;letter-spacing:.12em}
#fgHud .big{position:absolute;left:0;right:0;top:34%;text-align:center;font:900 clamp(44px,9vw,104px)/1 Manrope;letter-spacing:.04em;color:#ffd23f;-webkit-text-stroke:3px #5a1a00;text-shadow:0 6px 0 #5a1a00,0 10px 30px rgba(0,0,0,.6);opacity:0;transform:scale(1.6);transition:opacity .18s,transform .25s}
#fgHud .big.on{opacity:1;transform:scale(1)}
#fgHud .big small{display:block;font-size:.3em;-webkit-text-stroke:0;color:#fff;text-shadow:0 2px 8px #000;letter-spacing:.1em;margin-top:.4em}
#fgHud .combo{position:absolute;top:110px;font:900 30px/1 Manrope;color:#ffd23f;text-shadow:0 3px 0 #7a2b00,0 0 14px rgba(255,160,0,.7);opacity:0;transition:opacity .2s}
#fgHud .combo.l{left:22px}#fgHud .combo.r{right:22px;text-align:right}
#fgHud .combo.on{opacity:1}
#fgHud .combo small{display:block;font-size:13px;color:#fff;text-shadow:0 1px 4px #000}
#fgHud .fsk{position:absolute;left:0;right:0;top:22%;text-align:center;font:900 26px/1 Manrope;color:#fff;text-shadow:0 0 18px #ff6a00,0 2px 4px #000;opacity:0;transition:opacity .2s}
#fgHud .fsk.on{opacity:1}
#fgHud .fkeys{position:absolute;bottom:12px;left:50%;transform:translateX(-50%);display:flex;gap:6px;flex-wrap:wrap;justify-content:center;max-width:96vw}
#fgHud .fkeys span{background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.25);border-radius:8px;padding:4px 8px;font:700 12px/1.2 Manrope;white-space:nowrap}
#fgHud .fkeys span.off{opacity:.35}#fgHud .fkeys span.rdy{border-color:#ffd23f;box-shadow:0 0 10px rgba(255,210,63,.6)}
@media (max-width:760px){#fgHud .fkeys i{display:none}#fgHud .fkeys span{padding:3px 6px}#fgHud .fkeys{max-width:92vw;bottom:8px}#fgHud .nm{font-size:12px}#fgHud .tm{font-size:30px}}
#fgHud .fkeys.fade{opacity:.25;transition:opacity 1s}
#fgHud .fkeys kbd{font:900 11px Manrope;background:#ffd23f;color:#3a2400;border-radius:4px;padding:1px 5px;margin-right:4px}
#fgHud .pad{position:absolute;bottom:56px;display:none;gap:8px;pointer-events:auto}
#fgHud.touch .pad{display:grid}
#fgHud .pad.l{left:14px;grid-template-columns:repeat(3,54px)}#fgHud .pad.r{right:14px;grid-template-columns:repeat(3,58px)}
#fgHud .pad button{height:54px;border-radius:50%;border:2px solid rgba(255,255,255,.5);background:rgba(0,0,0,.45);color:#fff;font:900 13px Manrope;touch-action:none}
#fgHud .flash{position:absolute;inset:0;background:#fff;opacity:0;transition:opacity .25s}
@keyframes fgBlink{to{filter:brightness(1.5)}}
#fgHud .vs{position:absolute;inset:0;display:none;pointer-events:auto;cursor:pointer;overflow:hidden}
#fgHud .vs.on{display:block}
#fgHud.vsmode .bars,#fgHud.vsmode .fkeys,#fgHud.vsmode .pad{visibility:hidden}
#fgHud .vs::before{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(10,40,90,.82),rgba(10,40,90,.35) 30%,transparent 42% 58%,rgba(120,16,10,.35) 70%,rgba(120,16,10,.82));animation:vsBg .45s ease-out both}
#fgHud .vs::after{content:"";position:absolute;left:49%;top:-10%;bottom:-10%;width:6px;background:linear-gradient(#fff6,#ffd23f,#fff6);transform:rotate(10deg);box-shadow:0 0 24px #ff9800;animation:vsBg .4s .2s ease-out both}
#fgHud .vs .vp{position:absolute;top:50%;width:min(40vw,360px);transform:translateY(-50%);display:grid;gap:6px;text-shadow:0 2px 8px #000}
#fgHud .vs .vp.l{left:4vw;animation:vsInL .5s .1s cubic-bezier(.2,1.4,.4,1) both}
#fgHud .vs .vp.r{right:4vw;text-align:right;animation:vsInR .5s .1s cubic-bezier(.2,1.4,.4,1) both}
#fgHud .vs .vic{font-size:clamp(30px,6vw,56px);line-height:1}
#fgHud .vs .vn{font:900 clamp(20px,3.6vw,38px)/1.05 Manrope;letter-spacing:.02em;color:#fff}
#fgHud .vs .vd{font:700 clamp(11px,1.4vw,14px)/1.35 Manrope;opacity:.9;font-style:normal}
#fgHud .vs .vst{display:grid;gap:4px;margin-top:6px}
#fgHud .vs .vst div{display:grid;grid-template-columns:auto 1fr;gap:8px;align-items:center;font:800 11px Manrope}
#fgHud .vs .vp.r .vst div{grid-template-columns:1fr auto}
#fgHud .vs .vp.r .vst span{order:2}
#fgHud .vs .vst s{display:block;height:8px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden;text-decoration:none}
#fgHud .vs .vst s b{display:block;height:100%;background:linear-gradient(90deg,#ffd23f,#ff6a00);transform-origin:left;animation:vsBar .6s .45s ease-out both}
#fgHud .vs .vp.r .vst s b{transform-origin:right}
#fgHud .vs .vpz{font:900 14px Manrope;color:#ffd23f;margin-top:6px}
#fgHud .vs .vsx{position:absolute;left:50%;top:24%;transform:translate(-50%,-50%);font:900 clamp(60px,12vw,130px)/1 Manrope;color:#ffd23f;-webkit-text-stroke:3px #5a1a00;text-shadow:0 0 30px rgba(255,140,0,.9),0 6px 0 #5a1a00;animation:vsX .5s .25s cubic-bezier(.2,1.6,.4,1) both}
#fgHud .vs .vskip{position:absolute;bottom:14px;left:0;right:0;text-align:center;font:700 12px Manrope;opacity:.75}
@keyframes vsBg{from{opacity:0;transform:scaleX(1.4)}}
@keyframes vsInL{from{transform:translate(-60vw,-50%)}}
@keyframes vsInR{from{transform:translate(60vw,-50%)}}
@keyframes vsX{from{transform:translate(-50%,-50%) scale(4) rotate(-12deg);opacity:0}}
@keyframes vsBar{from{transform:scaleX(0)}}
@media (max-width:760px){#fgHud .vs .vp{width:44vw}#fgHud .vs .vd{display:none}}
body.fighting #hud,body.fighting #ipLayer,body.fighting .ip,body.fighting #wp,body.fighting .back,body.fighting #helpBar,body.fighting .toast,body.fighting #objBox{visibility:hidden!important}
`;
let hud = null;
function buildHud() {
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  hud = document.createElement("div"); hud.id = "fgHud";
  const side = (s) => `<div class="side ${s}"><div class="nm"><span class="n"></span><span class="pips"><i></i><i></i></span></div><div class="hp"><i></i><b></b></div><div class="rg"><b></b></div><div class="lbl">🔥 NỘ</div><div class="fst"><b></b></div></div>`;
  hud.innerHTML = `<div class="bars">${side("l")}<div class="mid"><div class="tm">60</div><div class="rd">HIỆP 1</div></div>${side("r")}</div>
    <div class="vs"><div class="vp l"></div><div class="vsx">VS</div><div class="vp r"></div><small class="vskip">Bấm phím bất kỳ để bỏ qua</small></div>
    <div class="combo l"></div><div class="combo r"></div><div class="fsk"></div><div class="big"></div><div class="flash"></div>
    <div class="fkeys"></div>
    <div class="pad l"><button data-k="KeyW" style="grid-column:2">▲</button><button data-k="KeyA" style="grid-column:1">◀</button><button data-k="KeyS" style="grid-column:2">▼</button><button data-k="KeyD" style="grid-column:3;grid-row:2">▶</button></div>
    <div class="pad r"><button data-k="KeyJ">👊</button><button data-k="KeyK">🦵</button><button data-k="KeyL">🛡️</button><button data-k="KeyU">🦶</button><button data-k="KeyI">✊</button><button data-k="KeyO">🌀</button><button data-k="Space" style="grid-column:1/4;border-radius:14px;background:rgba(255,106,0,.55)">🔥 TUYỆT CHIÊU</button></div>`;
  document.body.appendChild(hud);
  q(".vs").addEventListener("pointerdown", () => { if (F) F.vsSkip = true; });
  hud.querySelectorAll(".pad button").forEach((b) => {
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); keyDown(b.dataset.k); });
    b.addEventListener("pointerup", () => keyUp(b.dataset.k)); b.addEventListener("pointerleave", () => keyUp(b.dataset.k));
  });
}
const q = (s) => hud.querySelector(s);

/* ---------------- state ---------------- */
export const FIGHT = { on: false, cam: { pos: new V3(), look: new V3() }, dbg: () => F };
let F = null;   // the current match
const down = new Set(), hit = new Set();
let lastTap = { k: "", t: 0 };
function keyDown(k) { if (!down.has(k)) { hit.add(k); if ((k === "KeyA" || k === "KeyD") && lastTap.k === k && performance.now() - lastTap.t < 260) hit.add("dash" + k); lastTap = { k, t: performance.now() }; } down.add(k); }
function keyUp(k) { down.delete(k); }
const MAP = { ArrowLeft: "KeyA", ArrowRight: "KeyD", ArrowUp: "KeyW", ArrowDown: "KeyS", KeyZ: "KeyJ", KeyX: "KeyK", KeyC: "KeyL" };
const kd = (e) => { if (!FIGHT.on) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.code === "Escape") { F && F.quit && F.quit(); return; }
  if (F && F.phase === "vs") { F.vsSkip = true; return; }
  if (!e.repeat) keyDown(MAP[e.code] || e.code); };
const ku = (e) => { if (!FIGHT.on) return; e.stopImmediatePropagation(); keyUp(MAP[e.code] || e.code); };

/**
 * startFight({ player rig, center {x,y,z}, ang (lane direction, radians), you {name, hp, hpFrac, dmg},
 *   foe {name, look, hp, dmg, spd, ai}, rounds (1 or 3), crowd: rigs[] to animate, intro: text })
 * → Promise<{ win, rounds: [p,f], perfect, quit }>
 */
export function startFight(o) {
  if (!hud) { buildHud(); window.addEventListener("keydown", kd, true); window.addEventListener("keyup", ku, true); }
  return new Promise((res) => {
    const foeRig = person({ ...o.foe.look, faceRig: true });
    scene.add(foeRig.root);
    // an AI-made model for this opponent, if models.json has one (the procedural rig keeps driving it)
    skinFoe(foeRig, o.foe.id, (r) => applyPose(r, pose(), 1));
    const d = new V3(Math.sin(o.ang), 0, Math.cos(o.ang));
    const p = fighter(o.player, { ...o.you, isP: true }), f = fighter(foeRig, { ...o.foe });
    F = { o, d, p, f, res, round: 1, need: o.rounds === 1 ? 1 : 2, time: 60, phase: "intro", pt: 0, slow: 1, slowT: 0, stopT: 0, shake: 0, sparks: [], quitReq: false,
      saved: { pos: o.player.root.position.clone(), rot: o.player.root.rotation.y, foe: foeRig }, crowd: o.crowd || [], bigT: 0, skillT: 0, hype: 0, cheerT: 0 };
    p.trails = [trail(0), trail(1)]; f.trails = [trail(2), trail(3)];
    F.quit = () => { F.quitReq = true; };
    hud.classList.add("on"); hud.classList.toggle("touch", !!o.touch);
    q(".rd").textContent = "HIỆP 1";
    q(".side.l .n").textContent = o.you.name; q(".side.r .n").textContent = o.foe.name;
    document.body.classList.add("fighting");
    keysHint();
    resetRound();
    FIGHT.on = true;
    const mid = midPoint();
    FIGHT.cam.pos.copy(camFor(mid, 7)); FIGHT.cam.look.copy(mid).setY(mid.y + 1.15);
    if (o.vs !== false) { F.phase = "vs"; showVs(o); SFX.play("vs"); }
    else { announce(o.intro || `HIỆP 1`, "Chào võ!", 1.5); SFX.play("bell"); }
    SFX.fightMusic && SFX.fightMusic(true);
  });
}
/* ---------------- VS intro card ---------------- */
function statRows(rows) { return rows.map(([n, v]) => `<div><span>${n}</span><s><b style="width:${Math.round(clamp(v, 0.08, 1) * 100)}%"></b></s></div>`).join(""); }
function showVs(o) {
  const fo = o.foe, ai = fo.ai || {}, you = o.you;
  q(".vp.l").innerHTML = `<div class="vic">🧑</div><b class="vn">${you.name}</b><i class="vd">${o.youTag || "Dân võ tự học ở Nha Trang"}</i>
    <div class="vst">${statRows([["Sức khỏe", (you.hp * (you.hpFrac ?? 1)) / 160], ["Sức mạnh", (you.dmg || 1) / 1.4], ["Tốc độ", 1 / 1.3], ["Kỹ thuật", 0.5]])}</div>`;
  q(".vp.r").innerHTML = `<div class="vic">${fo.icon || "👊"}</div><b class="vn">${fo.name}</b><i class="vd">${fo.desc || "Đối thủ đường phố"}</i>
    <div class="vst">${statRows([["Sức khỏe", fo.hp / 160], ["Sức mạnh", (fo.dmg || 1) / 1.4], ["Tốc độ", (fo.spd || 1) / 1.3], ["Kỹ thuật", (ai.block || 0) * 0.7 + (ai.parry || 0) * 1.4 + (ai.react || 1) * 0.25]])}</div>
    ${o.prize ? `<div class="vpz">🏆 Thưởng ${o.prize.toLocaleString("vi-VN")}đ</div>` : ""}`;
  q(".vs").classList.add("on"); hud.classList.add("vsmode");
}
function hideVs() { q(".vs").classList.remove("on"); hud.classList.remove("vsmode"); }
const lanePt = (u, y = 0) => { const c = F.o.center; return new V3(c.x + F.d.x * u, c.y + y, c.z + F.d.z * u); };
const _ha = new V3(), _hb = new V3();
function hitPt(a, b) {
  const sk = strike(a, true);
  if (sk) { a.rig.root.updateMatrixWorld(true); return limbEnds(a.rig, sk.limbs[0], _ha, _hb).clone(); }
  return lanePt(b.u - b.face * 0.2, b.y + 1.3);
}
function hype(v, cheer) {
  F.hype = Math.min(1, F.hype + v);
  if (cheer && F.crowd.length && F.cheerT <= 0) { SFX.play(cheer); F.cheerT = 1.2; }
}
function keysHint() {
  const sk = (k, m, ic) => `<span data-m="${m}"><kbd>${k}</kbd>${ic}<i> ${MOVES[m].name}</i></span>`;
  q(".fkeys").innerHTML = `<span><kbd>A D</kbd><i>Đi · nhấn đúp: lướt</i></span><span><kbd>W</kbd><i>Nhảy</i></span><span><kbd>S</kbd><i>Cúi</i></span><span><kbd>J</kbd>👊<i> Đấm</i></span><span><kbd>K</kbd>🦵<i> Đá</i></span><span><kbd>L</kbd>🛡️<i> Đỡ · đúng lúc: gạt</i></span>${sk("U", "song", "🦶")}${sk("I", "thiet", "✊")}${sk("O", "tao", "🌀")}<span data-m="super"><kbd>Space</kbd>🔥<i> ${SUPER.name}</i></span><span><kbd>Esc</kbd><i>Bỏ cuộc</i></span>`;
}
function resetRound() {
  const { p, f } = F;
  for (const x of [p, f]) { x.st = "idle"; x.t = 0; x.mv = null; x.y = 0; x.vy = 0; x.sta = 100; x.cd = {}; x.combo = 0; x.sup = null; x.inv = 0; x.blocking = false; x.crouch = false; }
  if (F.round > 1) { p.hp = Math.max(p.hp, p.maxHp * 0.55); f.hp = f.maxHp; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35); }
  p.u = -2.4; f.u = 2.4; p.face = 1; f.face = -1;
  p.shown = p.hp; f.shown = f.hp;
  F.time = 60; F.phase = "intro"; F.pt = 0;
  place(p); place(f);
  applyPose(p.rig, P.bow, 1); applyPose(f.rig, P.bow, 1);
}
const midPoint = () => { const c = F.o.center, u = (F.p.u + F.f.u) / 2; return new V3(c.x + F.d.x * u, c.y, c.z + F.d.z * u); };
function camFor(mid, dist) { const d = F.d; return new V3(mid.x - d.z * dist, mid.y + 1.7, mid.z + d.x * dist); }
function place(x) {
  const c = F.o.center, r = x.rig.root;
  r.position.set(c.x + F.d.x * x.u, c.y + x.y, c.z + F.d.z * x.u);
  r.rotation.y = F.o.ang + (x.face > 0 ? 0 : Math.PI);
}
function announce(text, sub = "", dur = 1.2) { const b = q(".big"); b.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ""}`; b.classList.add("on"); F.bigT = dur; }
function skillName(t, who) { const s = q(".fsk"); s.textContent = `${who.isP ? "" : "⚠️ "}${t}!`; s.classList.add("on"); F.skillT = 0.9; }

/* ---------------- moves ---------------- */
function canAct(x) { return x.st === "idle" || x.st === "walk" || x.st === "crouch" || x.st === "block"; }
function tryMove(x, id) {
  const m = MOVES[id];
  if (!canAct(x) && !(x.st === "jump" && (id === "kick" || id === "jab"))) return false;
  if ((x.cd[id] || 0) > 0 || x.sta < m.sta) return false;
  x.sta -= m.sta; x.cd[id] = m.cd || 0;
  x.mv = { id, m, air: x.st === "jump" }; x.mvHit = false; x.st = "atk"; x.t = 0; x.blocking = false; x.whoosh = false;
  if (m.air) { x.vy = 5.2; x.y = Math.max(x.y, 0.05); }
  if (m.skill) { skillName(m.name, x); SFX.play("jump"); } else SFX.play("click");
  return true;
}
function trySuper(x, o) {
  if (!canAct(x) || x.rage < 100) return false;
  x.rage = 0; x.st = "super"; x.t = 0; x.sup = { hit: 0, conn: false, k: 0 };
  skillName(`🔥 ${SUPER.name}`, x); SFX.play("combo");
  F.flash = 0.4; F.slow = 0.55; F.slowT = 0.5;
  return true;
}
function hitCheck(a, b) {
  const m = a.mv.m, dist = (b.u - a.u) * a.face;
  if (dist <= 0 || dist > m.range + 0.25) return;
  if (b.inv > 0 || b.st === "down" || b.st === "ko" || b.st === "getup") return;
  if (m.high && b.crouch && b.y < 0.1) return;
  if (m.low && b.y > 0.35) return;
  a.mvHit = true;
  const facing = b.face === -a.face;
  if (b.blocking && facing && b.y < 0.1 && !m.guardBreak) {
    if (b.blockT < 0.16) {   // parry: the attacker is thrown off balance
      burst("parry", hitPt(a, b), F.d.clone().multiplyScalar(a.face)); hype(0.25, "ooh");
      a.st = "stagger"; a.t = 0; a.mv = null; b.rage = Math.min(100, b.rage + 14); SFX.play("correct"); F.stopT = 0.08; F.shake = 0.15;
      if (b.isP) skillName("Gạt đòn!", b);
      return;
    }
    const chip = m.dmg * 0.15 * a.dmgMul; b.hp = Math.max(1, b.hp - chip); b.sta = Math.max(0, b.sta - 8); b.u += a.face * (m.push * 0.5 + 0.15);
    burst("block", hitPt(a, b), F.d.clone().multiplyScalar(a.face));
    SFX.play("thud"); F.stopT = 0.04; a.rage = Math.min(100, a.rage + 2);
    return;
  }
  const dmg = m.dmg * a.dmgMul * (b.st === "atk" ? 1.2 : 1);   // a counter-hit hurts more
  damage(a, b, dmg, m);
}
function damage(a, b, dmg, m) {
  b.hp = Math.max(0, b.hp - dmg);
  a.rage = Math.min(100, a.rage + (m.rage || 6)); b.rage = Math.min(100, b.rage + dmg * 0.7);
  a.combo = a.comboT > 0 ? a.combo + 1 : 1; a.comboT = 0.9;
  const big = dmg >= 12;
  b.mv = null; b.blocking = false; b.sup = null;
  if (b.hp <= 0) { b.st = "ko"; b.t = 0; b.vy = 4.5; F.slow = 0.25; F.slowT = 1.3; F.flash = 0.5; SFX.play("hurt"); }
  else if (m.down || (big && m.push > 2)) { b.st = "down"; b.t = 0; b.vy = m.down ? 2.5 : 4; SFX.play("hurt"); }
  else { b.st = "hit"; b.t = 0; b.hs = m.hs; b.low = !!m.low; SFX.play(big ? "hurt" : "thud"); }
  b.pushV = a.face * m.push * 3.2;
  burst(a.st === "super" ? "super" : big ? "big" : "hit", hitPt(a, b), F.d.clone().multiplyScalar(a.face)); SFX.play("smack");
  hype(dmg * 0.025 + (a.combo >= 3 ? 0.12 : 0) + (b.st === "ko" ? 1 : 0), b.st === "ko" || a.combo >= 4 ? "cheer" : big ? "ooh" : null);
  F.stopT = big ? 0.11 : 0.06; F.shake = big ? 0.35 : 0.15;
}

/* ---------------- sparks ---------------- */
const sparkTex = {};
function spark(b, icon, size) {
  if (!sparkTex[icon]) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.font = "96px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(icon, 64, 70); sparkTex[icon] = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex[icon], depthTest: false, transparent: true }));
  s.renderOrder = 20; s.scale.setScalar(size);
  const c = F.o.center; s.position.set(c.x + F.d.x * (b.u - b.face * 0.25), c.y + b.y + 1.35 + Math.random() * 0.3, c.z + F.d.z * (b.u - b.face * 0.25));
  scene.add(s); F.sparks.push({ s, life: 0.45, size });
}

/* ---------------- AI ---------------- */
function think(f, p, dt) {
  const ai = f.ai; f.aiT -= dt; if (f.aiHold > 0) f.aiHold -= dt;
  const dist = Math.abs(p.u - f.u);
  // defend: see the player's attack coming
  if (p.st === "atk" && p.mv && p.t < p.mv.m.start && dist < p.mv.m.range + 0.6 && f.aiBlock <= 0 && canAct(f)) {
    const r = Math.random();
    if (r < ai.parry * dt * 25) { f.aiBlock = 0.3; f.blockT = 0; }
    else if (r < ai.block * dt * 12) { f.aiBlock = 0.45; f.blockT = 0.3; if (p.mv.m.low) f.aiCrouch = 0.45; }
  }
  if (f.aiBlock > 0) { f.aiBlock -= dt; f.blocking = canAct(f); f.aiMove = 0; return; }
  f.blocking = false;
  if (f.aiT > 0) return;
  f.aiT = (0.18 + Math.random() * 0.3) / ai.react;
  if (!canAct(f)) return;
  if (f.rage >= 100 && Math.random() < ai.sup && dist < 2.6) { trySuper(f, p); return; }
  const w = ai.moves;
  if (dist > 3.4) { f.aiMove = 1; if (Math.random() < ai.aggr * 0.25 && f.sta > 30) f.dashReq = 1; return; }
  if (dist > 2.2 && dist < 3.4 && w.song && Math.random() < w.song * ai.aggr && f.sta >= 25 && !(f.cd.song > 0)) { tryMove(f, "song"); return; }
  if (dist <= 1.9) {
    if (Math.random() < ai.aggr) {
      const pool = Object.entries(w).filter(([id]) => id !== "song" && f.sta >= MOVES[id].sta && !(f.cd[id] > 0) && MOVES[id].range + 0.1 >= dist);
      const sum = pool.reduce((a, [, v]) => a + v, 0); let r = Math.random() * sum;
      for (const [id, v] of pool) { if ((r -= v) <= 0) { tryMove(f, id); return; } }
    }
    f.aiMove = Math.random() < 0.35 ? -1 : 0;
    if (Math.random() < 0.08) { f.jumpReq = 1; }
    return;
  }
  f.aiMove = Math.random() < 0.75 + ai.aggr * 0.2 ? 1 : -1;
}

/* ---------------- update ---------------- */
export function updateFight(rawDt) {
  if (!FIGHT.on || !F) return;
  const { p, f } = F;
  if (F.quitReq && F.phase !== "end") { hideVs(); F.phase = "end"; F.pt = 0; F.result = { win: false, quit: true, rounds: [p.wins, f.wins] }; announce("BỎ CUỘC", "", 1); }
  // time scaling: hit-stop and slow motion
  if (F.stopT > 0) { F.stopT -= rawDt; updateCam(rawDt); return; }
  if (F.slowT > 0) { F.slowT -= rawDt; if (F.slowT <= 0) F.slow = 1; }
  const dt = rawDt * F.slow;
  F.pt += rawDt;
  if (F.bigT > 0) { F.bigT -= rawDt; if (F.bigT <= 0) q(".big").classList.remove("on"); }
  if (F.skillT > 0) { F.skillT -= rawDt; if (F.skillT <= 0) q(".fsk").classList.remove("on"); }
  if (F.flash > 0) { F.flash -= rawDt; } q(".flash").style.opacity = Math.max(0, F.flash || 0) * 0.8;

  if (F.cheerT > 0) F.cheerT -= rawDt;
  if (F.phase === "vs") {
    const tt = performance.now() / 1000;
    applyPose(p.rig, P.stance, Math.min(1, dt * 6)); setFace(p.rig, "focus");
    applyPose(f.rig, pose({ ...P.stance, rax: -2.5 + Math.sin(tt * 5) * 0.15, raz: 0.2, re: -1.7, torsoY: -0.1, headX: -0.15, headY: 0.1, bodyY: Math.abs(Math.sin(tt * 5)) * 0.03 }), Math.min(1, dt * 8));
    setFace(f.rig, "win");
    if (F.pt > 3.6 || F.vsSkip) { hideVs(); F.phase = "intro"; F.pt = 0; announce(`HIỆP 1`, "Chào võ!", 1.5); SFX.play("bell"); }
  } else if (F.phase === "intro") {
    for (const x of [p, f]) { applyPose(x.rig, F.pt < 1.1 ? P.bow : P.stance, Math.min(1, dt * 6)); setFace(x.rig, "focus"); }
    if (F.pt > 1.6) { F.phase = "fight"; announce("ĐÁNH!", "", 0.7); SFX.play("bell"); }
  } else if (F.phase === "fight") {
    F.time -= dt; if (F.time <= 0) { F.time = 0; endRound(p.hp / p.maxHp >= f.hp / f.maxHp ? p : f, "HẾT GIỜ"); }
    control(p, f, dt); think(f, p, dt); aiControl(f, p, dt);
    for (const [a, b] of [[p, f], [f, p]]) step(a, b, dt);
    separate();
    if (p.st === "ko" || f.st === "ko") endRound(p.st === "ko" ? f : p, "K.O.");
  } else if (F.phase === "roundEnd") {
    for (const x of [p, f]) step(x, x === p ? f : p, dt);
    if (F.pt > 2.6) {
      if (p.wins >= F.need || f.wins >= F.need) { F.phase = "end"; F.pt = 0; const win = p.wins > f.wins; F.result = { win, rounds: [p.wins, f.wins], perfect: win && F.perfect }; announce(win ? "CHIẾN THẮNG!" : "THẤT BẠI", win ? "Chào võ, tôn trọng đối thủ" : "Tập luyện thêm rồi quay lại nhé", 2.2); SFX.play(win ? "win" : "wrong"); }
      else { F.round++; resetRound(); q(".rd").textContent = `HIỆP ${F.round}`; announce(`HIỆP ${F.round}`, "", 1.4); SFX.play("bell"); }
    }
  } else if (F.phase === "end") {
    const w = F.result.win ? p : f, l = w === p ? f : p;
    applyPose(w.rig, F.pt < 1.4 ? P.win : P.bow, Math.min(1, dt * 5)); setFace(w.rig, "win");
    if (l.st !== "down" && l.st !== "ko") { applyPose(l.rig, P.bow, Math.min(1, dt * 4)); setFace(l.rig, "sad"); }
    else step(l, w, dt);
    if (F.pt > 2.8) return finish();
  }
  for (const x of [p, f]) place(x);
  // strike trails follow the fists / feet (after placing, so they sit on this frame's pose)
  const now = performance.now() / 1000;
  for (const x of [p, f]) {
    x.rig.root.updateMatrixWorld(true);
    const sk = strike(x);
    for (let i = 0; i < 2; i++) {
      const t = x.trails[i], limb = sk && sk.limbs[i];
      if (limb) { t.color.set(sk.color); t.limb = limb; }
      trailUpdate(t, x.rig, limb || t.limb || "handR", !!limb, now);
    }
  }
  updateFx(rawDt);
  SFX.fightLevel && SFX.fightLevel(Math.max(F.round >= 3 ? 0.85 : F.round === 2 ? 0.55 : 0.3, Math.min(p.hp / p.maxHp, f.hp / f.maxHp) < 0.3 ? 0.9 : 0));
  // sparks
  for (const s of F.sparks) { s.life -= rawDt; s.s.material.opacity = Math.max(0, s.life / 0.45); s.s.scale.setScalar(s.size * (1.3 - s.life)); s.s.position.y += rawDt * 0.6; }
  F.sparks = F.sparks.filter((s) => { if (s.life > 0) return true; scene.remove(s.s); s.s.material.dispose(); return false; });
  // crowd cheering
  crowdUpdate(rawDt);
  drawHud();
  updateCam(rawDt);
}
/* crowd: watch the fight, clap, and jump with arms up as the excitement ("hype") builds */
function crowdUpdate(dt) {
  F.hype = Math.max(F.phase === "end" && F.result?.win ? 0.7 : 0, F.hype - dt * 0.2);
  if (!F.crowd.length) return;
  const t = performance.now() / 1000, h = F.hype, mid = midPoint();
  F.crowd.forEach((c, i) => {
    const ph = t * (5 + h * 4) + i * 1.7, s = Math.sin(ph), up = Math.max(0, s);
    const look = clamp(Math.atan2(mid.x - c.root.position.x, mid.z - c.root.position.z) - c.root.rotation.y, -1.1, 1.1);
    let tg;
    if (h > 0.55 + (i % 3) * 0.08) tg = pose({ bodyY: up * 0.16 * h, lk: up * 0.35, rk: up * 0.35, rax: -2.7 + s * 0.25, raz: 0.3, re: -0.25, lax: i % 2 ? -2.7 - s * 0.25 : -2.2 + s * 0.3, laz: -0.3, le: -0.4, headX: -0.2, headY: look * 0.5 });
    else if (h > 0.2 || i % 3 === 0) { const cl = Math.sin(t * (7 + h * 6) + i) * 0.5 + 0.5;
      tg = pose({ lax: -1.1, rax: -1.1, laz: 0.2 + cl * 0.35, raz: -0.2 - cl * 0.35, le: -1.35, re: -1.35, bodyY: up * 0.02, headY: look * 0.6 }); }
    else tg = pose({ rax: i % 2 ? -0.3 : -1.5 + s * 0.25, re: -1.7, lax: -0.15, le: -0.3, headY: look * 0.7, headX: 0.05, torsoX: 0.08 });
    applyPose(c, tg, Math.min(1, dt * 8));
  });
  SFX.crowd && SFX.crowd(0.2 + h * 0.8);
}
function faceFor(a) {
  const st = a.st;
  setFace(a.rig, st === "block" ? "block" : st === "atk" || st === "super" || st === "dash" ? "grit" : st === "hit" || st === "held" || st === "stagger" || st === "down" ? "pain"
    : st === "ko" ? "ko" : st === "getup" ? "sad" : "focus");
}
function control(p, f, dt) {
  const dir = (down.has("KeyD") ? 1 : 0) - (down.has("KeyA") ? 1 : 0);
  p.crouch = down.has("KeyS") && p.y < 0.05;
  const wantBlock = down.has("KeyL");
  if (hit.has("KeyL")) p.blockT = 0;
  p.blocking = wantBlock && (canAct(p) || p.st === "block");
  p.moveIn = dir;
  if (hit.has("Space")) trySuper(p, f);
  else if (hit.has("KeyU")) tryMove(p, "song");
  else if (hit.has("KeyI")) tryMove(p, "thiet");
  else if (hit.has("KeyO")) tryMove(p, "tao");
  else if (hit.has("KeyJ")) tryMove(p, "jab");
  else if (hit.has("KeyK")) tryMove(p, "kick");
  if (hit.has("KeyW") && canAct(p) && !p.crouch) jump(p);
  if ((hit.has("dashKeyA") || hit.has("dashKeyD")) && canAct(p) && p.sta >= 10) { p.sta -= 10; p.st = "dash"; p.t = 0; p.dashDir = hit.has("dashKeyD") ? 1 : -1; SFX.play("jump"); }
  hit.clear();
}
function aiControl(f, p, dt) {
  f.moveIn = f.aiMove * f.face;
  f.crouch = (f.aiCrouch || 0) > 0; if (f.aiCrouch > 0) f.aiCrouch -= dt;
  if (f.jumpReq) { f.jumpReq = 0; if (canAct(f)) jump(f); }
  if (f.dashReq) { f.dashReq = 0; if (canAct(f) && f.sta >= 10) { f.sta -= 10; f.st = "dash"; f.t = 0; f.dashDir = f.face; } }
  f.blockT += dt;
}
function jump(x) { x.st = "jump"; x.t = 0; x.vy = 6.2; x.y = 0.02; x.jdir = x.moveIn || 0; SFX.play("jump"); }
function step(a, b, dt) {
  a.t += dt; a.blockT += a.isP ? dt : 0; a.inv = Math.max(0, a.inv - dt);
  for (const k in a.cd) a.cd[k] = Math.max(0, a.cd[k] - dt);
  if (a.comboT > 0) { a.comboT -= dt; if (a.comboT <= 0) a.combo = 0; }
  const fighting = F.phase === "fight";
  // face the opponent when free to turn
  if (canAct(a) || a.st === "jump") a.face = b.u >= a.u ? 1 : -1;
  // stamina comes back when not attacking
  if (a.st !== "atk" && a.st !== "super") a.sta = Math.min(100, a.sta + dt * (a.blocking ? 8 : 20));
  // gravity
  if (a.y > 0 || a.vy > 0) { a.vy -= 18 * dt; a.y += a.vy * dt; if (a.y <= 0) { a.y = 0; a.vy = 0; if (a.st === "jump" || (a.st === "atk" && a.mv?.air)) { if (a.st === "jump" || a.t > a.mv.m.start + a.mv.m.act) { a.st = "idle"; a.mv = null; } SFX.play("land"); dust("land", lanePt(a.u)); } } }
  if (a.pushV) { a.u += a.pushV * dt; a.pushV *= Math.pow(0.02, dt); if (Math.abs(a.pushV) < 0.05) a.pushV = 0; }
  let tgt = null, k = Math.min(1, dt * 16);
  switch (a.st) {
    case "idle": case "walk": case "crouch": case "block": {
      if (!fighting) { tgt = P.stance; break; }
      const mv = a.crouch || a.blocking ? 0 : a.moveIn || 0;
      const fwd = mv * a.face > 0;
      a.u += mv * dt * (fwd ? 2.7 : 2.0) * a.spd;
      a.walk = lerp(a.walk, Math.abs(mv), Math.min(1, dt * 10)); a.walkPh += dt * 9 * Math.sign(mv * a.face || 1);
      a.st = a.blocking ? "block" : a.crouch ? "crouch" : mv ? "walk" : "idle";
      if (a.st === "block") tgt = a.crouch ? P.crouchBlock : P.block;
      else if (a.st === "crouch") tgt = P.crouch;
      else { tgt = pose({ ...P.stance, ...walkLegs(a.walkPh, a.walk), bodyY: Math.sin(a.t * 6) * 0.025 }); }
      break;
    }
    case "dash": if (a.t < dt * 1.5) dust("skid", lanePt(a.u), F.d.clone().multiplyScalar(a.dashDir)); a.u += a.dashDir * dt * 8 * a.spd; tgt = pose({ ...P.stance, torsoX: 0.35 * a.dashDir * a.face }); if (a.t > 0.2) a.st = "idle"; break;
    case "jump": a.u += (a.jdir || 0) * dt * 3; tgt = P.jump; break;
    case "atk": {
      const m = a.mv.m, t = a.t;
      if (m.travel && t > m.start * 0.6 && t < m.start + m.act) a.u += a.face * m.travel * dt / (m.act + m.start * 0.4);
      if (m.step && t > m.start - 0.05 && t < m.start + m.act) a.u += a.face * m.step * dt / (m.act + 0.05);
      const right = a.mv.left ? m.hit + "L" : m.hit;
      if (!a.whoosh && t >= m.start * 0.5) { a.whoosh = true; SFX.play("whoosh"); }
      if (t < m.start) { tgt = mixPose(P[m.wind], P[right] || P[m.hit], ease(t / m.start) * 0.25); k = Math.min(1, dt * 22); }
      else if (t < m.start + m.act) { tgt = P[right] || P[m.hit]; k = Math.min(1, dt * 30); if (!a.mvHit && fighting) hitCheck(a, b); }
      else if (t < m.start + m.act + m.rec) tgt = mixPose(P[m.hit], P.stance, (t - m.start - m.act) / m.rec);
      else if (!m.air || a.y <= 0) { a.st = "idle"; a.mv = null; }
      if (m.air && a.y > 0 && t > m.start + m.act + m.rec) tgt = P.jump;
      if (a.mv?.air && a.mv.id !== "song") tgt = pose({ ...(tgt || P.jump), lk: 0.6 });
      break;
    }
    case "super": {
      const s = a.sup, t = a.t, dist = (b.u - a.u) * a.face;
      if (!s.conn) {
        tgt = pose({ ...P.stance, torsoX: 0.4 }); a.u += a.face * dt * 9;
        if (dist < 1.2 && b.st !== "down" && b.st !== "ko") { s.conn = true; s.t0 = t; hype(0.4, "cheer"); b.st = "held"; b.t = 0; b.mv = null; b.blocking = false; F.slow = 0.7; F.slowT = 1.8; }
        else if (t > 0.5) { a.st = "idle"; a.sup = null; }
      } else {
        const i = Math.min(4, Math.floor((t - s.t0) / 0.3)), ph = ((t - s.t0) % 0.3) / 0.3;
        tgt = ph < 0.45 ? mixPose(P.stance, P[SUPER.poses[i]], ph / 0.45) : P[SUPER.poses[i]]; k = Math.min(1, dt * 30);
        if (s.hit <= i && ph > 0.45) {
          s.hit = i + 1; const last = i === 4;
          damage(a, b, SUPER.dmg[i] * a.dmgMul, { rage: 0, push: last ? 2.6 : 0.15, down: last, hs: 0.5 });
          if (b.st !== "ko") { b.st = last ? "down" : "held"; b.vy = last ? 5 : 0; }
          if (last) { a.st = "atk"; a.mv = { m: { start: 0, act: 0, rec: 0.4, hit: "upper", wind: "upper" } }; a.mvHit = true; a.t = 0.001; }
        }
      }
      break;
    }
    case "held": tgt = P.hit; k = Math.min(1, dt * 25); b.u = b.u; a.u = lerp(a.u, b.u + b.face * 1.05, Math.min(1, dt * 8)); break;
    case "hit": tgt = a.low ? P.hitLow : P.hit; k = Math.min(1, dt * 28); if (a.t > (a.hs || 0.3)) a.st = "idle"; break;
    case "stagger": tgt = P.stagger; if (a.t > 0.6) a.st = "idle"; break;
    case "down": case "ko": {
      const lie = a.t > 0.25;
      if (!a.fell && a.t > 0.3 && a.y <= 0.01) { a.fell = true; dust("fall", lanePt(a.u - a.face * 0.5)); F.shake = Math.max(F.shake, 0.22); SFX.play("thud"); hype(0.3, a.st === "ko" ? null : "ooh"); }
      tgt = lie ? P.down : P.hit; k = Math.min(1, dt * 9);
      if (a.st === "down" && a.t > 1.15 && fighting) { a.st = "getup"; a.t = 0; }
      break;
    }
    case "getup": tgt = mixPose(P.getup, P.stance, a.t / 0.45); k = Math.min(1, dt * 12); if (a.t > 0.45) { a.st = "idle"; a.inv = 0.4; } break;
  }
  if (tgt) applyPose(a.rig, tgt, k);
  if (a.st !== "down" && a.st !== "ko") a.fell = false;
  faceFor(a);
  a.u = clamp(a.u, -6, 6);
}
function mixPose(A, B, t) { const o = {}; for (const k in A) o[k] = lerp(A[k], B[k] ?? A[k], clamp(t, 0, 1)); return o; }
function separate() {
  const { p, f } = F, gap = 0.85, d = f.u - p.u;
  if (Math.abs(d) < gap && p.y < 0.6 && f.y < 0.6) { const push = (gap - Math.abs(d)) / 2 * Math.sign(d || 1); p.u -= push; f.u += push; }
}
function endRound(w, why) {
  if (F.phase !== "fight") return;
  const { p, f } = F; w.wins++;
  if (w === p && p.hp >= p.maxHp * 0.999) F.perfect = true;
  F.phase = "roundEnd"; F.pt = 0;
  announce(why, w === p ? `${p.name} thắng hiệp ${F.round}` : `${f.name} thắng hiệp ${F.round}`, 2);
  SFX.play(why === "K.O." ? "thunder" : "bell");
}
function finish() {
  const { o, saved, res, result } = F;
  FIGHT.on = false; hud.classList.remove("on"); document.body.classList.remove("fighting"); hideVs();
  clearFx(); SFX.fightMusic && SFX.fightMusic(false); SFX.crowd && SFX.crowd(0); setFace(o.player, "neutral");
  for (const s of F.sparks) scene.remove(s.s);
  scene.remove(saved.foe.root); const i = PEOPLE.indexOf(saved.foe); if (i >= 0) PEOPLE.splice(i, 1);
  o.player.root.position.copy(saved.pos); o.player.root.rotation.y = saved.rot;
  applyPose(o.player, pose(), 1);
  down.clear(); hit.clear();
  F = null;
  res(result);
}
function drawHud() {
  const { p, f } = F;
  for (const [x, s] of [[p, ".side.l"], [f, ".side.r"]]) {
    x.shown = x.shown > x.hp ? Math.max(x.hp, x.shown - x.maxHp * 0.6 * 0.016) : x.hp;
    const hb = q(`${s} .hp b`); hb.style.width = `${(x.hp / x.maxHp) * 100}%`; hb.classList.toggle("low", x.hp / x.maxHp < 0.25);
    q(`${s} .hp i`).style.width = `${(x.shown / x.maxHp) * 100}%`;
    q(`${s} .rg b`).style.width = `${x.rage}%`; q(`${s} .rg`).classList.toggle("full", x.rage >= 100);
    q(`${s} .fst b`).style.width = `${x.sta}%`;
    [...q(`${s} .pips`).children].forEach((e, k) => { e.classList.toggle("w", k < x.wins); e.style.display = k < F.need ? "" : "none"; });
    const c = q(s === ".side.l" ? ".combo.l" : ".combo.r");
    if (x.combo >= 2) { c.innerHTML = `${x.combo} ĐÒN<small>Liên hoàn!</small>`; c.classList.add("on"); } else c.classList.remove("on");
  }
  q(".tm").textContent = Math.ceil(F.time);
  hud.querySelectorAll(".fkeys span[data-m]").forEach((e) => {
    const m = e.dataset.m;
    if (m === "super") { e.classList.toggle("rdy", p.rage >= 100); e.classList.toggle("off", p.rage < 100); }
    else { const ok = p.sta >= MOVES[m].sta && !(p.cd[m] > 0); e.classList.toggle("off", !ok); }
  });
}
function updateCam(dt) {
  const { p, f } = F, mid = midPoint(), sep = Math.abs(p.u - f.u);
  if (F.phase === "vs") {   // swing round the opponent, then settle into the side view
    const k = Math.min(1, F.pt / 3.6), fp = lanePt(f.u), front = F.d.clone().multiplyScalar(f.face), side = new V3(-F.d.z, 0, F.d.x);
    const asp = Math.max(1, 1.3 / (innerWidth / innerHeight));   // narrow screens: step back
    const ang = lerp(0.3, 1.05, ease(Math.min(1, k / 0.75))), r = lerp(3.4, 4.6, k) * asp;
    const pos = fp.clone().addScaledVector(front, Math.cos(ang) * r).addScaledVector(side, Math.sin(ang) * r).setY(fp.y + lerp(1.75, 2.0, k));
    const look = fp.clone().setY(fp.y + 1.45);
    if (k > 0.75) { const b = ease((k - 0.75) / 0.25); pos.lerp(camFor(mid, 5), b); look.lerp(mid.clone().setY(mid.y + 1.15), b); }
    FIGHT.cam.pos.copy(pos); FIGHT.cam.look.copy(look); return;
  }
  let dist = 5.6 + sep * 0.55;
  const sup = (p.st === "super" && p.sup?.conn) || (f.st === "super" && f.sup?.conn);
  if (sup) dist = 4.2;
  if (F.phase === "end" || F.phase === "intro") dist = 5;
  dist *= Math.max(1, 1.45 / (innerWidth / innerHeight));   // narrow screens: step back so both fighters fit
  const pos = camFor(mid, dist);
  if (sup) { const s = Math.sin(performance.now() / 600) * 1.4; pos.x += F.d.x * s; pos.z += F.d.z * s; pos.y -= 0.4; }
  if (F.shake > 0) { F.shake -= dt; const a = F.shake * 0.5; pos.x += (Math.random() - 0.5) * a; pos.y += (Math.random() - 0.5) * a; pos.z += (Math.random() - 0.5) * a; }
  FIGHT.cam.pos.copy(pos); FIGHT.cam.look.copy(mid).setY(mid.y + 1.15 + Math.max(p.y, f.y) * 0.3);
}
