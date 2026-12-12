/* DOM helpers for the HUD: toasts, banners, menus, fades, floating numbers */
export const $ = (id) => document.getElementById(id);
export const money = (v) => Math.round(v).toLocaleString("vi-VN") + "đ";
export const SFX = window.SFX || { play() {}, ambience() {}, toggle() { return true; }, setMuted() {}, muted: true };

const toastQ = [];
let toastBusy = false;
export function toast(title, text, color = "#b5532f") { toastQ.push({ title, text, color }); if (!toastBusy) nextToast(); }
function nextToast() {
  const t = toastQ.shift();
  if (!t) { toastBusy = false; return; }
  toastBusy = true;
  $("toastTitle").textContent = t.title; $("toastText").textContent = t.text;
  $("toast").style.borderLeftColor = t.color;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, toastQ.length ? 3600 : 4800);
}
let toastTimer = null;
function hideToast() { clearTimeout(toastTimer); $("toast").classList.remove("show"); setTimeout(nextToast, 400); }
$("toast").addEventListener("click", () => { if (toastBusy) hideToast(); });
let bannerTimer = null;
export function banner(text, kind = "", ms = 2600) {
  const b = $("banner");
  b.textContent = text; b.className = "banner show " + kind;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove("show"), ms);
}
export function flash(color = "rgba(217,83,79,.55)") {
  const f = $("flash"); f.style.setProperty("--fc", color);
  f.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove("on")));
}
export function floatText(text, color = "#fff") {
  const el = document.createElement("div");
  el.className = "floater"; el.textContent = text; el.style.color = color;
  el.style.left = 50 + (Math.random() - 0.5) * 8 + "%";
  $("floaters").appendChild(el);
  setTimeout(() => el.remove(), 1500);
}
export function fade(text, ms = 1800, sub = "") {
  return new Promise((res) => {
    const f = $("fade");
    $("fadeText").textContent = text; $("fadeSub").textContent = sub;
    f.classList.add("on");
    setTimeout(() => { res(); setTimeout(() => f.classList.remove("on"), 250); }, ms);
  });
}

/* ---------- generic menu / dialog ---------- */
let menuState = null;
export const menuOpen = () => !!menuState;
/**
 * openMenu({ icon, who, title, text, options: [{ label, sub, disabled, fn, keep }], onClose })
 * fn may return a new options array (re-render, e.g. shops) when keep is true.
 */
export function openMenu(cfg) {
  menuState = cfg;
  renderMenu();
  $("menuOv").classList.remove("hidden");
  SFX.play("click");
}
export function renderMenu() {
  const cfg = menuState;
  if (!cfg) return;
  $("mIcon").textContent = cfg.icon || "";
  $("mWho").textContent = cfg.who || "";
  $("mTitle").textContent = cfg.title || "";
  $("mText").textContent = typeof cfg.text === "function" ? cfg.text() : cfg.text || "";
  const box = $("mOpts"); box.innerHTML = "";
  const opts = typeof cfg.options === "function" ? cfg.options() : cfg.options;
  opts.forEach((o, i) => {
    const b = document.createElement("button");
    b.className = "m-opt" + (o.disabled ? " dis" : "");
    b.innerHTML = `<span class="key">${i + 1}</span><span class="lbl"></span><span class="sub"></span>`;
    b.querySelector(".lbl").textContent = o.label;
    b.querySelector(".sub").textContent = o.sub || "";
    b.onclick = () => {
      if (o.disabled) { SFX.play("error"); return; }
      if (!o.keep) closeMenu(true);
      o.fn && o.fn();
      if (o.keep) renderMenu();
    };
    box.appendChild(b);
  });
}
export function closeMenu(silent) {
  if (!menuState) return;
  const cb = menuState.onClose;
  menuState = null;
  $("menuOv").classList.add("hidden");
  if (!silent) SFX.play("click");
  cb && cb();
}
document.addEventListener("keydown", (e) => {
  if (!menuState) return;
  if (e.key === "Escape") { e.stopImmediatePropagation(); closeMenu(); return; }
  e.stopPropagation();
  const n = +e.key;
  if (n >= 1 && n <= 9) { const b = $("mOpts").children[n - 1]; if (b) b.click(); }
}, true);
