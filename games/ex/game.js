/* =========================================================
   Nha Trang: Hai Bàn Tay Trắng — life-sim survival (phases 1, 2a, 2b, 3)
   ========================================================= */
import {
  THREE, scene, camera, renderer, sky, sun, moon, hemi, water, colliders, shadeSpots, rnd, smooth, lerp, clamp, CUT, seeThrough,
  angleLerp, mat, add, softTex, emojiSprite, beamGeo, isTouch, LOW, DEBUG, canvas, canvasTex, labelSprite, rand,
} from "./core.js";
import { H, ground, PLACES as P, BRIDGE, buildTerrain, makeMinimapBase, MAP_R, coastR, coastDist, TRAILS, ROADS, ROAD_HALF, SIDEWALK, polyDist, PLATFORMS, isletDist, treDist } from "./terrain.js";
import * as W from "./world.js";
import { person, applyPose, walkPose, pose, mix, POSES, STAND, PROPS, hold, nameTag, buildMonkey, animateMonkey, peopleLOD } from "./actors.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { $, money, SFX, toast, banner, flash, floatText, fade, openMenu, closeMenu, menuOpen, renderMenu } from "./ui.js";
import * as FXM from "./fx.js";
import * as A from "./arch.js";
import { updateVillage, villageStats, crossesRows, detour } from "./village.js";
import { PROPS_STATS, PCART, LIFE } from "./props.js";
import { updateGround } from "./ground.js";
import { updateNature } from "./nature.js";
import { resolveSolids, SOLIDS, nearSolids } from "./solids.js";
import { startFight, updateFight, FIGHT } from "./fight.js";
import { loadSkin, setSkinOn, SKIN, SKIN_PREF, preloadFoes } from "./skin.js";
import { updatePhysics, PHYS } from "./physics.js";
import { updateTraffic, TRAFFIC } from "./traffic.js";
import { loadLandmarks, updateLandmarks, LANDMARKS } from "./landmark.js";
import { loadVehicles, VEH } from "./vehicles.js";

buildTerrain();

/* ---------------- data ---------------- */
const ITEMS = {
  chai: { name: "Chai nhựa", icon: "🧴", sell: 2000, max: 30, desc: "Ve chai nhặt được. Bán ở vựa chú Tư." },
  lon: { name: "Lon nhôm", icon: "🥫", sell: 3000, max: 30, desc: "Lon nước ngọt. Bán ở vựa chú Tư." },
  dua: { name: "Trái dừa", icon: "🥥", max: 10, use: { water: 32, food: 8, mood: 3 }, anim: "drinkCoconut", desc: "Nước dừa mát lạnh: giải khát rất tốt." },
  banhmi: { name: "Bánh mì", icon: "🥖", price: 15000, max: 10, use: { food: 35, mood: 2 }, anim: "eatBread", desc: "Bánh mì thịt nóng giòn." },
  nuoc: { name: "Nước suối", icon: "🧃", price: 8000, max: 10, use: { water: 40 }, anim: "drinkBottle", desc: "Chai nước suối 500ml." },
  nhang: { name: "Bó nhang", icon: "🪔", price: 5000, max: 10, desc: "Dùng để thắp nhang ở chùa Long Sơn." },
  hoa: { name: "Bó hoa", icon: "💐", price: 10000, max: 5, desc: "Dâng hoa ở Tháp Bà Po Nagar." },
  bang: { name: "Băng gạc", icon: "🩹", price: 20000, max: 5, use: { hp: 25 }, anim: "bandage", desc: "Hồi 25 sức khỏe." },
  daugio: { name: "Dầu gió", icon: "🧪", price: 15000, max: 5, use: { hp: 6, mood: 4, cure: "sting" }, anim: "bandage", desc: "Trị vết sứa đốt, ong chích." },
  thuoc: { name: "Thuốc giải độc", icon: "💊", price: 30000, max: 5, use: { hp: 10, cure: "poison" }, anim: "drinkBottle", desc: "Giải nọc rắn." },
  yen: { name: "Tổ yến", icon: "🪺", sell: 150000, max: 10, desc: "Đặc sản quý của Khánh Hòa. Vựa chú Tư thu mua giá cao." },
  chuoi: { name: "Nải chuối", icon: "🍌", price: 6000, max: 10, use: { food: 12, mood: 2 }, anim: "eatBread", desc: "Ăn đỡ đói, hoặc dùng để làm quen và cho khỉ Mít ăn." },
  ochuong: { name: "Ốc hương", icon: "🐌", sell: 25000, max: 10, desc: "Đặc sản biển Khánh Hòa, bắt ở Hòn Mực. Bán ở vựa hoặc cho chú Ba." },
  hoadai: { name: "Hoa dại", icon: "🌼", max: 10, desc: "Hoa dại mọc quanh đồi. Cô Lan đang cần." },
  lathuoc: { name: "Lá thuốc", icon: "🌿", max: 10, desc: "Lá thuốc nam mọc trong rừng. Y tá Hoa đang cần." },
  ca: { name: "Cá tươi", icon: "🐟", max: 5, desc: "Cá chú Ba gửi cho Dì Năm nấu nước dùng." },
  thungmi: { name: "Thùng mì gói", icon: "📦", max: 1, key: true, desc: "Hàng Cô Lan nhờ giao cho Bà Sáu ở nhà trọ." },
  congthuc: { name: "Công thức nước dùng", icon: "📜", max: 1, key: true, desc: "Bí quyết bún chả cá của Dì Năm. Cần để mở quán riêng sau này." },
  cancau: { name: "Cần câu tre", icon: "🎣", price: 45000, max: 1, tool: true, desc: "Ra cầu tàu (⚓) đứng mép cầu để thả câu. Sáng sớm và chiều tà cá ăn mạnh." },
  canuc: { name: "Cá nục", icon: "🐟", sell: 12000, max: 10, desc: "Cá nục: loại cá bình dân nhất ở chợ Nha Trang, kho hay nướng đều ngon. Bán cho chú Ba." },
  muc: { name: "Mực ống", icon: "🦑", sell: 28000, max: 10, desc: "Mực ống vịnh Nha Trang ngọt thịt, ngư dân hay câu mực ban đêm bằng đèn. Bán cho chú Ba." },
  cathu: { name: "Cá thu", icon: "🐠", sell: 35000, max: 10, desc: "Cá thu là nguyên liệu chính làm chả cá Nha Trang. Bán cho chú Ba." },
  camu: { name: "Cá mú", icon: "🐡", sell: 85000, max: 5, desc: "Cá mú quý hiếm, sống quanh rạn san hô Hòn Mun. Bán được giá rất cao." },
  kienhang: { name: "Kiện hàng", icon: "📦", max: 1, key: true, desc: "Hàng của Cô Lan cần giao. Điểm giao có cột sáng xanh và 📦 trên bản đồ." },
  aomua: { name: "Áo mưa", icon: "☔", price: 15000, max: 10, desc: "Có trong túi thì tự mặc khi trời mưa, khỏi bị ướt. Lúc mưa ra quảng trường rao bán cho du khách được 25–35k một cái." },
  thuoccam: { name: "Thuốc cảm", icon: "💊", price: 25000, max: 5, use: { hp: 5, cure: "ill" }, anim: "drinkBottle", desc: "Trị cảm, đau bụng. Bệnh thì uống sớm cho mau khỏe." },
  bua: { name: "Bùa bình an", icon: "🧧", max: 1, key: true, desc: "Sư thầy tặng. Hiệu ứng Bình an kéo dài gấp rưỡi." },
};
const SHOP = ["banhmi", "chuoi", "nuoc", "thuoccam", "nhang", "hoa", "bang", "daugio", "thuoc", "cancau", "aomua"];
const COLLECT = [
  { id: "nonla", icon: "👒", name: "Nón lá bài thơ", info: "Nón lá Huế có câu thơ ẩn giữa các lớp lá — soi lên nắng mới thấy." },
  { id: "tramhuong", icon: "🪵", name: "Khúc trầm hương", info: "Trầm hương Khánh Hòa là loại nhựa thơm quý hiếm, dùng làm nhang và thuốc." },
  { id: "ngoctrai", icon: "🦪", name: "Ngọc trai", info: "Vịnh Nha Trang lặng sóng, rất hợp nuôi trai lấy ngọc." },
  { id: "tuva", icon: "🐚", name: "Vỏ ốc tù và", info: "Ngư dân xưa thổi tù và để gọi nhau ra khơi và báo hiệu bão." },
  { id: "gomcham", icon: "🏺", name: "Mảnh gốm Chăm", info: "Người Chăm làm gốm bằng tay, nung lộ thiên — nghề cổ còn ở Bàu Trúc." },
  { id: "sanh", icon: "⚱️", name: "Mảnh sành tàu cổ", info: "Biển miền Trung có nhiều xác tàu buôn cổ; ngư dân đôi khi vớt được mảnh gốm sành trôi dạt vào đảo." },
];
const STAMPS = [
  { id: "longson", icon: "🪷", name: "Chùa Long Sơn", how: "Thắp nhang ở lư hương" },
  { id: "buddha", icon: "🙏", name: "Kim Thân Phật Tổ", how: "Vái lạy trên đồi Trại Thủy" },
  { id: "ponagar", icon: "🛕", name: "Tháp Bà Po Nagar", how: "Dâng hoa ở bàn thờ" },
  { id: "tramhuong", icon: "🗼", name: "Tháp Trầm Hương", how: "Ngồi ghế đá ngắm tháp" },
  { id: "langong", icon: "🐋", name: "Lăng Ông Hòn Mực", how: "Bơi ra đảo, thắp nhang ở lăng" },
  { id: "cable", icon: "🚡", name: "Cáp treo Hòn Tre", how: "Đi cáp treo vượt biển" },
  { id: "honmun", icon: "🪸", name: "Khu bảo tồn Hòn Mun", how: "Lặn ngắm san hô" },
];
const OBJECTIVES = [
  { text: "Nhặt 5 ve chai (chai nhựa, lon) quanh bãi biển", done: () => S.stats.scrap >= 5, prog: () => `${Math.min(5, S.stats.scrap)}/5` },
  { text: "Bán ve chai ở Vựa chú Tư (♻️ trên bản đồ)", done: () => S.stats.sold > 0 },
  { text: "Ăn một tô bún chả cá ở quán Dì Năm", done: () => S.stats.ate > 0 },
  { text: "Làm một ca phụ quán cho Dì Năm", done: () => S.stats.shifts > 0 },
  { text: "Thắp nhang ở chùa Long Sơn (lên bậc thang)", done: () => S.stamps.longson },
  { text: "Vái lạy tượng Phật trên đồi Trại Thủy", done: () => S.stamps.buddha },
  { text: "Băng qua cầu khỉ vào rừng phía bắc", done: () => S.stats.bridge },
  { text: "Lấy tổ yến trong hang ngoài mỏm Hòn Chồng", done: () => S.stats.yen > 0 },
  { text: "Ngủ qua một đêm (nhà trọ hoặc ghế đá)", done: () => S.stats.slept > 0 },
  { text: "Tắm nước ngọt ở vòi tắm cạnh cầu tàu (🚿) cho sạch sẽ", done: () => (S.cnt.shower || 0) > 0 },
  { text: "Học bơi với Ngư dân Ba ở bãi thuyền thúng (phía tây)", done: () => skillLv("song") >= 2 },
  { text: "Làm quen chú khỉ ở bìa rừng (mua 🍌 ở tạp hóa)", done: () => S.pet.tamed },
  { text: "Giúp chú Tư gom ve chai để mua lại xe đạp cũ", done: () => S.bike.own },
  { text: "Bơi ra Hòn Mực, thắp nhang ở Lăng Ông", done: () => !!S.stamps.langong },
  { text: "Tiết kiệm được 500.000đ", done: () => S.money >= 500000, prog: () => money(S.money) },
  { text: "Làm lại căn cước (CCCD) ở UBND phường 🏛️ (phố phía đông)", done: () => (S.idCard?.st || 0) >= 1, prog: () => money(S.money) + " / 50.000đ" },
  { text: "Mua một bộ đồ mới ở sạp quần áo 👕 cho tươm tất", done: () => (S.clothes || []).length > 1 },
  { text: "Xin được một việc làm ổn định (bảng tuyển dụng ở UBND phường)", done: () => (S.cnt.hired || 0) > 0, prog: () => (S.job ? (S.job.st === "apply" ? "đã nộp hồ sơ" : "") : "") },
  { text: "Mở sổ tiết kiệm ở ngân hàng 🏦 (cần CCCD)", done: () => (S.cnt.bankOpen || 0) > 0 },
  { text: "Thử một nghề mới: kéo lưới (sáng sớm), hái/bán dừa, câu cá hoặc giao hàng", done: () => (S.stats.jobs2 || 0) > 0 },
  { text: "Mở quán riêng: cần công thức của Dì Năm + 1.500.000đ (mặt bằng 🏪 cạnh nhà trọ)", done: () => S.shop.own, prog: () => `${inv.count("congthuc") ? "📜✅" : "📜❌"} · ${Math.min(100, Math.round(S.money / 15000))}%` },
  { text: "Bán 30 món ở quán của bạn", done: () => S.shop.served >= 30, prog: () => `${Math.min(30, S.shop.served)}/30` },
  { text: "Thuê Bé Tí phụ quán (cần danh tiếng ⭐15)", done: () => S.shop.helper, prog: () => `⭐ ${Math.round(S.shop.rep)}` },
  { text: "Mua nhà riêng (🏚️ nhà bán phía đông nhà trọ, 3.000.000đ)", done: () => S.house.own, prog: () => `${Math.min(100, Math.round(S.money / 30000))}%` },
  { text: "Đổi xe đạp lấy xe máy cũ ở vựa chú Tư 🛵 (2.500.000đ, cần CCCD)", done: () => !!S.bike.motor, prog: () => `${Math.min(100, Math.round((S.money + (S.bank || 0)) / 25000))}%` },
  { text: "🎉 Hoàn thành câu chuyện! Tiếp tục sống và làm giàu ở Nha Trang", done: () => false, prog: () => (S.chapter1 ? "✅" : "") },
];
/* the story: the main objectives grouped into five chapters, each with an opening, a word from someone in town and
   a closing line; the card shows when the player first reaches a chapter (and once for old saves) */
const STORY = [
  { from: 0, to: 4, icon: "⚓", title: "Hai bàn tay trắng",
    intro: "Bạn rời quê ra Nha Trang tìm việc. Trên chuyến tàu đêm, ví và căn cước bị móc mất sạch. Sáng ra, bạn đứng ở đầu cầu tàu, trong túi chỉ còn 20.000đ và một chai nước.",
    who: "🍜 Dì Năm, quán bún chả cá", say: "Tay trắng thì làm từ cái nhỏ, con ơi. Bãi biển sáng nào cũng đầy chai lon, gom lại bán cho chú Tư là có tiền ăn sáng. Đói thì ghé quán dì.",
    outro: "Bạn đã tự kiếm được bữa ăn đầu tiên bằng chính đôi tay mình, và có một người quen ở thành phố lạ." },
  { from: 4, to: 10, icon: "🪷", title: "Làm quen phố biển",
    intro: "Có cái ăn rồi, giờ là lúc hiểu nơi mình đang sống: chùa trên núi, tượng Phật trên đồi, rừng phía bắc, hang yến ngoài mỏm đá… và tìm chỗ ngả lưng qua đêm.",
    who: "🧘 Sư thầy chùa Long Sơn", say: "Muốn sống ở đâu thì phải thương đất đó trước. Đi một vòng cho biết, rồi lòng sẽ yên.",
    outro: "Nha Trang không còn xa lạ: bạn biết đường lên chùa, biết chỗ ngủ, biết chỗ tắm. Thành phố bắt đầu giống như nhà." },
  { from: 10, to: 15, icon: "🌊", title: "Người miền biển",
    intro: "Ở xứ biển thì phải biết bơi, phải có bạn, có chiếc xe để đi xa hơn. Ngư dân, chú khỉ ở bìa rừng, chú Tư ở vựa… ai cũng có thể giúp bạn một tay.",
    who: "🎣 Ngư dân Ba, bãi thuyền thúng", say: "Dân biển mà không biết bơi thì đi đâu cũng sợ. Ra đây chú chỉ, vài bữa là bơi ra tới Hòn Mực.",
    outro: "Bạn bơi được ra đảo, có xe đạp, có bạn đồng hành và dành dụm được nửa triệu đầu tiên." },
  { from: 15, to: 20, icon: "🪪", title: "Giấy tờ đàng hoàng",
    intro: "Muốn có việc tử tế, mở sổ tiết kiệm hay mua xe, bạn cần căn cước. Đã đến lúc làm lại giấy tờ, ăn mặc tươm tất và xin một công việc ổn định.",
    who: "🏛️ Chị cán bộ phường", say: "Em mang theo 50.000đ lệ phí ra phường làm lại căn cước nha. Có giấy tờ rồi thì bảng tuyển dụng ngay cửa phường có nhiều việc lắm.",
    outro: "Có căn cước, có việc làm, có sổ tiết kiệm: bạn đã là một người dân Nha Trang thật sự." },
  { from: 20, to: 25, icon: "🏪", title: "Quán nhỏ bên biển",
    intro: "Ước mơ lớn nhất: một quán ăn của riêng mình. Xin công thức của Dì Năm, thuê mặt bằng cạnh nhà trọ, nấu, bán, thuê người phụ… rồi mua một căn nhà để thật sự ở lại.",
    who: "🍜 Dì Năm", say: "Dì già rồi, tay nghề này không truyền thì mai mốt mất. Con siêng, con thật thà, dì tin con giữ được hương vị nồi bún này.",
    outro: "Từ hai bàn tay trắng, bạn có quán, có nhà, có xe và có cả một xóm biển thương mình." },
];
const chapIdx = (i) => STORY.findIndex((c) => i >= c.from && i < c.to);   // -1: past the last chapter
const MIN_PER_SEC = 2;   // 1 real second = 2 game minutes → a day lasts 12 minutes

/* ---------------- state + save ---------------- */
const SAVE_KEY = "nt-life-v1";
const fresh = () => ({
  hp: 100, food: 75, water: 70, energy: 85, mood: 60, money: 20000, inv: [{ id: "nuoc", n: 1 }],
  day: 1, min: 7 * 60, pos: { x: 0, z: 104 }, facing: Math.PI,
  stats: { scrap: 0, sold: 0, ate: 0, shifts: 0, bridge: false, yen: 0, slept: 0, earned: 0 },
  obj: 0, found: {}, stamps: {}, prayDay: -1, incenseDay: -1, flowerDay: -1, yenDay: -9, binhAn: 0, poison: 0, sting: 0,
  skills: { suc: 0, nau: 0, buon: 0, song: 0, sinh: 0 }, rel: {}, quests: {}, wadeT: 0, freeNight: 0,
  pet: { tame: 0, tamed: false, hunger: 80, sulk: false, stay: false, petDay: -1 }, bike: { own: false, x: 0, z: 0, rot: 0 }, oc: { day: -1, got: [] },
  jobs: { netDay: -1, duaDay: -1, duaN: 0, fish: 0 }, deliver: { on: false, day: -1, n: 0 },
  shop: { own: false, stock: 0, rep: 0, served: 0, earned: 0, tables: 2, up: {}, helper: false, payDay: 0, fresh: 0 }, chapter1: false, seen2b: false,
  house: { own: false, decor: {}, altarDay: -1 },
  objV: 2, fight: { beat: 0 }, bank: 0, billDue: 0, clean: 80, outfit: "cu", clothes: ["cu"], idCard: { st: 0, ready: -1 }, job: null, ill: null, ev: { day: -1 }, life: [], debt: {}, lent: {}, room: -1, read: { day: -1, n: 0 }, beg: { day: -1, n: 0 }, train: -1, reward: 0, leftover: -1, cnt: {}, daily: { day: -1, list: [] }, badges: {}, quiz: { day: -1, n: 0, right: 0 }, quizSeen: [], dive: { day: -1, n: 0 }, wxToast: -1, seen3: false,
});
let S = fresh();
const hasSave = () => !!localStorage.getItem(SAVE_KEY);
function save() {
  if (!G.started) return;
  S.pos = { x: player.position.x, z: player.position.z }; S.facing = G.facing;
  localStorage.setItem(SAVE_KEY, JSON.stringify(S));
}
function load() { try { S = { ...fresh(), ...JSON.parse(localStorage.getItem(SAVE_KEY)) }; } catch { S = fresh(); } }

/* ---------------- runtime ---------------- */
const G = {
  started: false, paused: false, bag: false, act: null, vy: 0, onGround: true, peak: 0, facing: Math.PI, phase: 0,
  hurtT: 0, sun: false, wading: false, carry: null, hint: null, dmgCD: {}, mapBig: false, lastSave: 0,
};
const inv = {
  count: (id) => S.inv.filter((s) => s.id === id).reduce((a, s) => a + s.n, 0),
  add(id, n = 1) {
    const max = ITEMS[id].max || 10;
    for (const s of S.inv) if (s.id === id && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; if (!n) break; }
    while (n > 0 && S.inv.length < 12) { const k = Math.min(n, max); S.inv.push({ id, n: k }); n -= k; }
    renderHotbar(); if (G.bag) renderBag();
    return n === 0;
  },
  take(id, n = 1) {
    if (inv.count(id) < n) return false;
    for (let i = S.inv.length - 1; i >= 0 && n > 0; i--) if (S.inv[i].id === id) { const k = Math.min(n, S.inv[i].n); S.inv[i].n -= k; n -= k; if (!S.inv[i].n) S.inv.splice(i, 1); }
    renderHotbar(); if (G.bag) renderBag();
    return true;
  },
  full: (id) => S.inv.length >= 12 && !S.inv.some((s) => s.id === id && s.n < (ITEMS[id].max || 10)),
};
function change(stat, v, show = true) {
  const before = S[stat];
  if (stat === "money") { S.money = Math.max(0, S.money + v); if (show && v) floatText(`${v > 0 ? "+" : ""}${money(v)}`, v > 0 ? "#ffd23f" : "#ff8a80"); return; }
  if (stat === "hp" && v < 0 && S.binhAn > 0) v *= 0.75;
  S[stat] = clamp(S[stat] + v, 0, 100);
  const icons = { hp: "❤️", food: "🍚", water: "💧", energy: "⚡", mood: "🙂" };
  if (show && Math.abs(S[stat] - before) >= 1) floatText(`${v > 0 ? "+" : ""}${Math.round(S[stat] - before)} ${icons[stat]}`, v > 0 ? "#b9f0cf" : "#ff8a80");
}
function hurt(dmg, why, icon = "💥", src = "hazard", from = null) {
  if (from) showHitDir(from.x, from.z);
  if (src === "hazard") { dmg *= dmgMul(); addXp("sinh", 2); }
  if (G.yoke) setYoke(false, true);
  change("hp", -dmg);
  G.hurtT = 0.5;
  flash(); SFX.play("hurt");
  banner(`${icon} ${why}`, "bad", 2200);
}

/* ---------------- player ---------------- */
const rig = person({ outfit: "baba", hat: "nonla", backpack: 0xb5532f, shirt: 0xf4efe2, pants: 0x2b3a55, faceRig: true });
const player = rig.root;
scene.add(player);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);

/* ---------------- NPCs ---------------- */
const npcs = [];
const CONTACT_GEO = new THREE.CircleGeometry(0.42, 18), CONTACT_MAT = new THREE.MeshBasicMaterial({ map: softTex, color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false });
function npc(name, look, x, z, rot, opts = {}) {
  const r = person(look);
  const y = opts.y ?? ground(x, z);
  r.root.position.set(x, y, z); r.root.rotation.y = rot;
  scene.add(r.root);
  nameTag(r, name, opts.tag);
  const cs = new THREE.Mesh(CONTACT_GEO, CONTACT_MAT); cs.rotation.x = -Math.PI / 2; cs.position.y = 0.04; cs.renderOrder = 1; r.root.add(cs);   // soft contact shadow
  const n = { name, rig: r, x, z, y, rot, idle: opts.idle || "stand", ph: rnd() * 6, ...opts };
  // every NPC has a body the player cannot walk through; it follows the rig each frame (walkers, people on their daily
  // schedule) and is switched off while they are hidden indoors
  n.colR = look.kid ? 0.3 : 0.4; n.col = { x, z, r: n.colR, npc: true }; colliders.push(n.col);
  npcs.push(n);
  return n;
}
const NPC = {
  lan: npc("Cô Lan · Tạp hóa", { shirt: 0x6fb6d9, pants: 0x2b2b2b, hat: "bun", outfit: "shirt", pattern: "floral", patternColor: 0xffffff, feet: "sandal", sandal: 0xe2463a, height: 0.96 }, P.taphoa.x + 2.2, P.taphoa.z + 3.5, 0),
  nam: npc("Dì Năm · Quán bún", { shirt: 0xe58a8a, pants: 0x333333, hat: "bun", outfit: "apron", apron: 0xffffff, wide: 1.18, height: 0.95, feet: "sandal" }, W.QUAN.owner.x, W.QUAN.owner.z, 0, { y: W.QUAN.owner.y, idle: "call" }),
  tu: npc("Chú Tư · Vựa ve chai", { shirt: 0x7a8f5a, pants: 0x4a3a2a, hat: "cap", capColor: 0x3d6e3a, sleeves: false, scarf: true, wide: 1.1, feet: "sandal", sandal: 0x3a3a3a }, P.vua.x + 0.8, P.vua.z + 2.8, 0),
  sau: npc("Bà Sáu · Nhà trọ", { shirt: 0xb487d9, pants: 0x2b2b2b, hat: "bun", age: "old", glasses: true, pattern: "floral", outfit: "baba", height: 0.93, feet: "sandal", sandal: 0x8a5a3a }, P.tro.x + 2.6, P.tro.z + 3.9, 0, { idle: "fan" }),
  hoa: npc("Y tá Hoa · Trạm y tế", { shirt: 0xffffff, pants: 0xffffff, hat: "nurse", outfit: "nurse", long: true, hairStyle: "ponytail", tie: 0x2f6fd0, shoe: 0xf2f2f2, height: 1.02 }, P.yte.x + 1.1, P.yte.z + 3.0, 0),   // on the clinic porch, off the road
  su: npc("Sư thầy Minh Tâm", { shirt: 0xe58a2a, pants: 0xe58a2a, hat: "bald", outfit: "robe" }, P.hall.x + 4.6, P.hall.z + 5.4, -0.5, { y: 14, tag: "rgba(150,70,10,.85)" }),
  ba: npc("Ngư dân Ba", { shirt: 0x3d6fa8, pants: 0x2b2b2b, hat: "nonla", sleeves: false, skin: 0xc98f5a, scarf: true, feet: "sandal", sandal: 0x5a4a3a, height: 1.04 }, -47, 80, 2.6, { idle: "sitGround" }),
};
// villagers strolling the beach road, tourists in the plaza
const walkers = [];
[[0x2ab3b1, 0x24384a, "cap"], [0xf6a84b, 0x2b2b2b, "nonla"], [0xffffff, 0x3d6fa8, null]].forEach(([shirt, pants, hat], i) => {
  const n = npc(["Du khách", "Cô bán vé số", "Anh xe ôm"][i], { shirt, pants, hat, capColor: 0x2f6fd0, outfit: i === 1 ? "aodai" : "shirt", long: i === 1, hairStyle: i === 0 ? "spiky" : null,
    pattern: ["stripe", null, "check"][i], patternColor: [0x1d5f8a, 0, 0x8a3a3a][i], backpack: i === 0 ? 0x3d6e3a : null, feet: i === 2 ? "sandal" : null, height: [1.08, 0.95, 1][i], wide: i === 2 ? 1.08 : 1 }, 0, 70, 0, { walk: true, tag: "rgba(40,40,40,.6)" });
  n.path = ROADS[0]; n.s = i / 3; n.dir = i % 2 ? 1 : -1; n.speed = 1.3 + i * 0.2; n.lane = i * 0.12;
  walkers.push(n);
});
npc("Du khách", { shirt: 0xff6f91, pants: 0xf4efe2, hat: "cap", capColor: 0xffffff, long: true, hairStyle: "ponytail", tie: 0xffffff, pattern: "stripe", patternColor: 0xffffff, feet: "sandal", sandal: 0xffffff, height: 0.97 }, P.plaza.x + 5, P.plaza.z + 6.5, 2.6, { idle: "photo", tag: "rgba(40,40,40,.6)" });
// townsfolk: two neighbours chatting outside the grocery, an old man with a cane, kids playing in the plaza
const town = [
  npc("Bà hàng xóm", { shirt: 0x8a9a6a, pants: 0x2b2b2b, hat: "bun", age: "old", outfit: "baba", pattern: "check", patternColor: 0x5a6a3a, feet: "sandal", height: 0.92 }, P.plaza.x - 7.5, P.plaza.z - 6.2, 0.9, { idle: "chat", tag: "rgba(40,40,40,.6)" }),
  npc("Cô hàng xóm", { shirt: 0xf2c94c, pants: 0x3a3a3a, long: true, hairStyle: "ponytail", pattern: "floral", patternColor: 0xd2553a, feet: "sandal", sandal: 0x2fa36b, wide: 1.08 }, P.plaza.x - 6.3, P.plaza.z - 5.4, -2.25, { idle: "chat", tag: "rgba(40,40,40,.6)" }),
  npc("Ông Bảy", { shirt: 0xe9e4d4, pants: 0x4a4a4a, hat: "bald", age: "old", cane: true, outfit: "baba", feet: "sandal", sandal: 0x5a4a3a, height: 0.95 }, P.plaza.x + 8.2, P.plaza.z - 4.5, -0.8, { idle: "cane", tag: "rgba(40,40,40,.6)" }),
  npc("Bé Na", { shirt: 0xff8fb1, pants: 0xff8fb1, kid: true, long: true, hairStyle: "ponytail", tie: 0xffd23f, outfit: "aodai", feet: "sandal", sandal: 0xffd23f }, P.plaza.x + 9.5, P.plaza.z + 7, 0, { idle: "play", tag: "rgba(40,40,40,.6)" }),
  npc("Bé Bin", { shirt: 0x5cc6ff, pants: 0x2b3a55, kid: true, hairStyle: "spiky", pattern: "stripe", patternColor: 0xffffff, feet: "sandal", sandal: 0xe2463a }, P.plaza.x + 9.5, P.plaza.z + 5.3, 3, { idle: "play", tag: "rgba(40,40,40,.6)" }),
];
const BARKS = {
  su: ["A Di Đà Phật. Tâm an thì đường đi sẽ sáng.", "Con nhớ thắp nhang bằng cả tấm lòng, không cần nhiều.", "Lên chùa mệt thì ngồi nghỉ, ngắm thành phố một chút."],
  ba: ["Trời này ra khơi là được mẻ lớn đó con.", "Đi ghềnh Hòn Chồng coi chừng cầu gai nghen!", "Hang yến ngoài mỏm đá đó, nhảy qua mà trượt là té xuống biển đó."],
};

/* ---------------- monkey (wandering; becomes a companion in phase 2) ---------------- */
const monkey = buildMonkey();
const MK = { x: -6, z: -38, tx: -6, tz: -38, wait: 0, bubble: emojiSprite("", 1) };
scene.add(MK.bubble);

/* ---------------- hazards ---------------- */
// jellyfish (shallow water south-east)
const jellies = [];
{
  const bellM = new THREE.MeshStandardMaterial({ color: 0xff9ad5, transparent: true, opacity: 0.55, emissive: 0xff5fb0, emissiveIntensity: 0.25, roughness: 0.2 });
  const tentM = new THREE.MeshBasicMaterial({ color: 0xffc2e6, transparent: true, opacity: 0.5 });
  for (let tries = 0; tries < 600 && jellies.length < 9; tries++) {
    const x = rnd() * 80 - 5, z = 55 + rnd() * 60, h = H(x, z);
    if (h > -0.35 || h < -1.2 || Math.abs(x) < 4) continue;
    const g = new THREE.Group();
    add(g, new THREE.SphereGeometry(0.45, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), bellM, 0, 0, 0, { cast: false });
    for (let i = 0; i < 6; i++) add(g, new THREE.CylinderGeometry(0.02, 0.01, 0.8, 3), tentM, Math.cos(i) * 0.25, -0.4, Math.sin(i) * 0.25, { cast: false });
    g.position.set(x, -0.15, z); scene.add(g);
    jellies.push({ g, vx: (rnd() - 0.5) * 0.6, vz: (rnd() - 0.5) * 0.6, ph: rnd() * 6 });
  }
}
// sea urchins on the rocky shore
const urchins = W.urchinSpots;
{
  const parts = [new THREE.SphereGeometry(0.2, 8, 6)];
  for (let i = 0; i < 14; i++) { const c = new THREE.ConeGeometry(0.03, 0.32, 3).translate(0, 0.3, 0); c.rotateX(rnd() * 6); c.rotateZ(rnd() * 6); parts.push(c); }
  const geo = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  const im = new THREE.InstancedMesh(geo, mat(0x1c1626, { roughness: 0.4 }), urchins.length);
  const o = new THREE.Object3D();
  urchins.forEach((u, i) => { o.position.set(u.x, u.y + 0.1, u.z); o.rotation.set(rnd(), rnd(), rnd()); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  scene.add(im);
}
// wasp nests in forest trees near trails
const nests = [];
{
  const cand = W.trees.filter((t) => t.z < -40 && TRAILS.some((tr) => { const d = polyDist(t.x, t.z, tr, 9); return d > 3 && d < 7; }));
  for (const t of cand) {
    if (nests.length >= 3) break;
    if (nests.some((n) => Math.hypot(n.x - t.x, n.z - t.z) < 25)) continue;
    const g = new THREE.Group();
    const nest = add(g, new THREE.SphereGeometry(0.5, 10, 8), mat(0x9a917f, { roughness: 1 }), 0, 0, 0);
    nest.scale.set(0.9, 1.3, 0.9);
    for (let i = 0; i < 4; i++) add(g, new THREE.TorusGeometry(0.42 - i * 0.04, 0.03, 4, 12), mat(0x7d7566), 0, 0.3 - i * 0.22, 0).rotation.x = Math.PI / 2;
    const y = t.y + t.h * 0.55;
    g.position.set(t.x + 1, y, t.z); scene.add(g);
    const pts = new Float32Array(28 * 3), geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pts, 3));
    const swarm = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x2a2000, size: 0.12, sizeAttenuation: true }));
    swarm.frustumCulled = false; scene.add(swarm);
    nests.push({ x: t.x + 1, z: t.z, y, swarm, sx: t.x + 1, sy: y, sz: t.z, active: false, t: 0, cd: 0, tick: 0 });
  }
}
// snakes hiding in the paddies and forest undergrowth
const snakes = [];
{
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 8 }, (_, i) => new THREE.Vector3(Math.sin(i * 1.3) * 0.25, 0.08, -i * 0.22))), 30, 0.07, 6);
  const spots = [];
  for (let i = 0; i < 400 && spots.length < 3; i++) {
    const x = P.paddy.x + (rnd() - 0.5) * 30, z = P.paddy.z + (rnd() - 0.5) * 30;
    if (Math.hypot(x - P.paddy.x, z - P.paddy.z) < 15 && H(x, z) > 1 && !spots.some((s) => Math.hypot(s.x - x, s.z - z) < 9)) spots.push({ x, z });
  }
  for (const tr of [TRAILS[3], TRAILS[6], TRAILS[2]]) { const p = tr[Math.floor(tr.length * 0.6)]; spots.push({ x: p.x + 3, z: p.z + 1.5 }); }
  for (const s of spots) {
    const g = new THREE.Group();
    add(g, geo, mat(0x4a6b2a), 0, 0, 0);
    const head = add(g, new THREE.SphereGeometry(0.11, 8, 6), mat(0x3d5a22), 0, 0.1, 0.12); head.scale.set(1, 0.7, 1.4);
    g.position.set(s.x, H(s.x, s.z) - 0.25, s.z); scene.add(g);
    const b = emojiSprite("", 0.9); scene.add(b);
    snakes.push({ ...s, g, head, bubble: b, state: "hide", t: 0, cd: 0 });
  }
}
// coconuts: falling + lying on the ground
const coconuts = [];   // ground pickups
const shadowRing = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }));
shadowRing.rotation.x = -Math.PI / 2; shadowRing.visible = false; scene.add(shadowRing);
const nutGeo = new THREE.SphereGeometry(0.22, 8, 6), nutMat = mat(0x6aa33a);
const bowlSteam = W.emitter(new THREE.Vector3(0, -50, 0), { count: 6, rise: 0.8, size: 0.3 });
bowlSteam.on = false;
const falling = { on: false, t: 0, palm: null, mesh: add(scene, nutGeo, nutMat, 0, -50, 0), cd: 6 };
function dropCoconut(x, z, life = 120) { const y = H(x, z); const m = add(scene, nutGeo, nutMat, x, y + 0.2, z); coconuts.push({ m, x, z, y, life }); }
for (let i = 0; i < 6; i++) { const p = W.palms[Math.floor(rnd() * W.palms.length)]; dropCoconut(p.x + 1.2, p.z + 0.8, 9999); }

/* ---------------- trash (ve chai) ---------------- */
const trashSpots = [];
{
  for (let i = 0; i < 2000 && trashSpots.length < 160; i++) {
    const a = rnd() * Math.PI * 2, r = coastR(a) - 1.5 - rnd() * 8, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z < -25 || H(x, z) < 0.15) continue;
    trashSpots.push({ x, z });
  }
  for (const rd of [...ROADS, TRAILS[0], TRAILS[1]]) for (let i = 0; i < rd.length; i += 3) trashSpots.push({ x: rd[i].x + (rnd() - 0.5) * 3, z: rd[i].z + (rnd() - 0.5) * 3 });
}
const trash = [];
const bottleG = new THREE.CylinderGeometry(0.09, 0.09, 0.36, 7).rotateZ(Math.PI / 2), canG = new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8).rotateZ(Math.PI / 2);
const bottleM = new THREE.MeshStandardMaterial({ color: 0x9fd8ea, transparent: true, opacity: 0.85, roughness: 0.15 }), canM = mat(0xd23c3c, { metalness: 0.6, roughness: 0.35 });
function spawnTrash() {
  const s = trashSpots[Math.floor(rnd() * trashSpots.length)];
  if (trash.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < 3) || colliders.some((c) => Math.abs(c.x - s.x) < c.r + 0.4 && Math.abs(c.z - s.z) < c.r + 0.4)) return;
  const id = rnd() < 0.68 ? "chai" : "lon", y = ground(s.x, s.z);
  const m = add(scene, id === "chai" ? bottleG : canG, id === "chai" ? bottleM : canM, s.x, y + 0.09, s.z);
  m.rotation.y = rnd() * 6;
  trash.push({ id, m, x: s.x, z: s.z, y });
}
for (let i = 0; i < 22; i++) spawnTrash();

/* ---------------- collectibles ---------------- */
const coastPoint = (deg, inset) => { const a = (deg * Math.PI) / 180, r = coastR(a) - inset; return { x: Math.cos(a) * r, z: Math.sin(a) * r }; };
const collectSpots = {
  nonla: { x: P.paddy.x + 5, z: P.paddy.z + 3 }, tramhuong: { x: P.clearing.x + 2, z: P.clearing.z + 1 },
  ngoctrai: { x: -91, z: 36 }, tuva: coastPoint(18, 5), gomcham: { x: P.ponagar.x + 9, z: P.ponagar.z - 7 }, sanh: { x: P.islet.x + 4.5, z: P.islet.z + 3 },
};
const collectibles = COLLECT.map((c) => {
  const p = collectSpots[c.id], y = ground(p.x, p.z);
  const s = emojiSprite(c.icon, 1.1, false); s.position.set(p.x, y + 1.3, p.z); scene.add(s);
  const beam = add(scene, new THREE.CylinderGeometry(0.4, 0.7, 14, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }), p.x, y + 7, p.z, { cast: false, receive: false });
  return { ...c, ...p, y, s, beam };
});

/* ---------------- quán job ---------------- */
const JOB = { on: false, t: 0, dur: 150, served: 0, earned: 0, missed: 0, spawn: 2, customers: [] };
const ORDERS = W.QUAN.stations;
for (let i = 0; i < 4; i++) {
  const r = person({ shirt: [0x6c7ae0, 0xf2b52e, 0x2fa36b, 0xe2463a][i], pants: [0x2b2b2b, 0x3d6fa8, 0x4a3a2a, 0x24384a][i], hat: ["cap", null, "nonla", "bun"][i], long: i === 3, capColor: 0xffffff });
  r.root.visible = false; scene.add(r.root);
  const b = emojiSprite("", 0.9); scene.add(b);
  const barC = document.createElement("canvas"); barC.width = 64; barC.height = 10;
  const barT = new THREE.CanvasTexture(barC), bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: barT, depthTest: false, transparent: true }));
  bar.scale.set(0.8, 0.12, 1); bar.renderOrder = 16; scene.add(bar);
  JOB.customers.push({ rig: r, bubble: b, bar, barC, barT, state: "off", seat: null, order: null, patience: 0, t: 0, x: 0, z: 0, bowl: null });
}

/* ---------------- interactions ---------------- */
const hotspots = [];
const spot = (o) => hotspots.push(o);
const open = (a, b) => { const h = S.min / 60; return h >= a && h < b; };
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;
for (const [id, n] of Object.entries(NPC)) spot({ get x() { return n.x; }, get z() { return n.z; }, get y() { return n.y; }, r: id === "nam" ? 3.4 : 2.6, npc: true, hy: 2.25, ox: 46, get icon() { return NPCINFO[id].icon; }, off: () => n.hidden, label: () => `Nói chuyện với ${NPCINFO[id].short}`, act: () => talkTo(id) });
spot({ x: P.burner.x, z: P.burner.z + 2, y: 14, r: 2.4, icon: "🪔", label: () => (inv.count("nhang") ? "Thắp nhang" : "Thắp nhang (công đức 5.000đ)"), act: doIncense });
spot({ x: P.prayMat.x, z: P.prayMat.z, y: 14, r: 2.2, icon: "🙏", label: "Vái lạy Đức Phật", act: doPray });
spot({ x: P.altar.x, z: P.altar.z, y: 4.5, r: 2.4, icon: "💐", label: () => (inv.count("hoa") ? "Dâng hoa lên Thánh Mẫu" : "Dâng hoa (cần 💐 Bó hoa)"), act: doFlowers });
spot({ x: W.cave.x, z: W.cave.z, y: W.cave.y, r: 2.2, icon: "🪺", label: () => (S.day - S.yenDay >= 2 ? "Lấy tổ yến" : "Tổ yến chưa có lại (2 ngày)"), act: doYen });
W.benches.forEach((b) => spot({ x: b.front.x, z: b.front.z, y: b.y, r: 1.8, icon: "🪑", label: "Ngồi ghế đá", act: () => benchMenu(b) }));

function nearestHotspot() {
  const px = player.position.x, pz = player.position.z, py = player.position.y;
  let best = null, bd = Infinity;
  const near = [];
  const consider = (o) => {
    if (o.off && o.off()) return;
    const d = Math.hypot(o.x - px, o.z - pz);
    if (d > 9 && d > o.r) return;
    if (d < o.r && d < bd && (o.y === undefined || Math.abs(o.y - py) < 2.5)) { bd = d; best = o; }
    if (d < 9 && (o.y === undefined || Math.abs(o.y - py) < 4)) near.push({ o, d });
  };
  hotspots.forEach(consider);
  trash.forEach((t) => consider({ x: t.x, z: t.z, y: t.y, r: 1.5, label: `Nhặt ${ITEMS[t.id].icon} ${ITEMS[t.id].name}`, act: () => pickTrash(t) }));
  coconuts.forEach((c) => consider({ x: c.x, z: c.z, y: c.y, r: 1.5, label: "Nhặt 🥥 Trái dừa", act: () => pickCoconut(c) }));
  phase2Spots(consider);
  phase2bSpots(consider);
  phase3Spots(consider);
  collectibles.forEach((c) => { if (!S.found[c.id]) consider({ x: c.x, z: c.z, y: c.y, r: 1.8, label: `Nhặt ${c.icon} ${c.name}`, act: () => pickCollect(c) }); });
  if (JOB.on) {
    ORDERS.forEach((s) => consider({ x: s.x, z: s.z, y: s.y, r: 1.4, label: `Lấy ${s.icon} ${s.name}`, act: () => takeDish(s) }));
    if (G.carry) JOB.customers.forEach((c) => { if (c.state === "sit") consider({ x: c.x, z: c.z, y: c.seat.y, r: 1.7, label: `Bưng ${G.carry.icon} cho khách (gọi ${c.order.icon})`, act: () => serve(c) }); });
  }
  near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, 8);
  if (best && !near.some((it) => it.o === best)) near[Math.max(0, near.length - 1)] = { o: best, d: bd };
  for (const it of near) { const l = typeof it.o.label === "function" ? it.o.label() : it.o.label; it.lbl = l; it.icon = spotIcon(it.o, l); }
  G.near = near;
  return best;
}

/* ---------------- actions (animated sequences) ---------------- */
function startAction(a) {
  if (G.act) return;
  if (G.riding) dismountBike(true);
  G.act = { ...a, t: 0, stage: a.spot ? "move" : "play", from: { x: player.position.x, z: player.position.z, y: player.position.y, rot: G.facing } };
  keysClear();
}
function endAction() {
  const a = G.act; if (!a) return;
  G.act = null;
  a.onEnd && a.onEnd();
  rig.body.rotation.set(0, 0, 0);
}
function updateAction(dt) {
  const a = G.act;
  if (a.stage === "move") {
    a.t += dt;
    const k = Math.min(1, a.t / 0.35), s = a.spot;
    player.position.x = lerp(a.from.x, s.x, k); player.position.z = lerp(a.from.z, s.z, k);
    player.position.y = lerp(a.from.y, s.y ?? ground(s.x, s.z), k);
    G.facing = angleLerp(a.from.rot, s.rot, k); player.rotation.y = G.facing;
    applyPose(rig, STAND, Math.min(1, dt * 10));
    if (k >= 1) { a.stage = "play"; a.t = 0; a.onStart && a.onStart(); }
    return;
  }
  a.t += dt;
  const p = a.pose ? a.pose(a.t) : STAND;
  applyPose(rig, p, Math.min(1, dt * (a.snap || 9)));
  a.update && a.update(a.t, dt);
  if (a.events) for (const ev of a.events) if (!ev.done && a.t >= ev.at) { ev.done = true; ev.fn(); }
  if (a.t >= a.dur) endAction();
}
const bowCycle = (t, start, period, depth) => (t < start ? 0 : Math.max(0, Math.sin(((t - start) / period) * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5) * depth);

function doIncense() {
  const free = inv.count("nhang") > 0;
  if (!free && S.money < 5000) { banner("Bạn không có tiền công đức 🙏", "bad"); return; }
  if (free) inv.take("nhang"); else change("money", -5000);
  const sticks = PROPS.incense();
  startAction({
    name: "incense", dur: 8.2, cam: { yaw: 1.3, dist: 6, h: 1.3 },
    spot: { x: P.burner.x, z: P.burner.z + 2.1, y: 14, rot: Math.PI },
    onStart() { hold(rig, "R", sticks); },
    pose(t) {
      if (t < 1) return pose({ rax: -0.6 * t, re: -0.8 * t, lax: -0.3 * t, le: -0.5 * t });
      if (t < 6) return pose({ ...POSES.incense, torsoX: bowCycle(t, 1.6, 1.45, 0.5), headX: bowCycle(t, 1.6, 1.45, 0.25) });
      if (t < 7.4) return pose({ bodyY: 0, torsoX: 0.35, lax: -1.3, laz: 0.2, le: -0.3, rax: -1.35, raz: -0.2, re: -0.25 });
      return pose({ ...POSES.prayHands, torsoX: 0.3 });
    },
    update(t) { if (t > 6 && t < 7) { const k = (t - 6) / 1; player.position.z = P.burner.z + 2.1 - 0.5 * Math.sin(k * Math.PI); } },
    events: [
      { at: 0.9, fn: () => SFX.play("bell") },
      { at: 7, fn: () => {
        hold(rig, "R", null);
        for (let i = 0; i < 3; i++) {
          const st = add(W.burner.sticks, new THREE.CylinderGeometry(0.015, 0.015, 0.8, 4), mat(0xc0392b), (rnd() - 0.5) * 0.4, 1.9, 0.3 + (rnd() - 0.5) * 0.2, { cast: false });
          add(st, new THREE.SphereGeometry(0.03, 5, 4), new THREE.MeshBasicMaterial({ color: 0xff7a2a }), 0, 0.4, 0, { cast: false });
          if (W.burner.sticks.children.length > 24) W.burner.sticks.remove(W.burner.sticks.children[0]);
        }
      } },
    ],
    onEnd() {
      hold(rig, "R", null);
      const first = S.incenseDay !== S.day;
      S.incenseDay = S.day;
      change("mood", first ? 22 : 6);
      if (first) { S.binhAn = inv.count("bua") ? 270 : 180; toast("🙏 Bình an", "Thắp nhang xong, lòng thấy nhẹ nhõm. Trong 3 giờ tới bạn hồi sức khỏe nhanh hơn và bị thương nhẹ hơn.", "#e58a2a"); }
      stamp("longson"); tick("pray");
      save();
    },
  });
}
function doPray() {
  startAction({
    name: "pray", dur: 9.4, cam: { yaw: 1.4, dist: 6.5, h: 1.0 },
    spot: { x: P.prayMat.x, z: P.prayMat.z, y: 14.03, rot: Math.PI },
    pose(t) {
      const kneel = mix(STAND, POSES.kneel, smooth(0, 1, t) * (1 - smooth(8.4, 9.3, t)));
      const hands = t > 0.8 && t < 8.6 ? POSES.prayHands : {};
      const bow = bowCycle(t, 1.6, 2.2, 1.15) * (t < 8.2 ? 1 : 0);
      return { ...kneel, ...hands, torsoX: kneel.torsoX + bow, headX: bow * 0.3 };
    },
    events: [{ at: 1.2, fn: () => SFX.play("bell") }],
    onEnd() {
      const first = S.prayDay !== S.day;
      S.prayDay = S.day;
      change("mood", first ? 16 : 4); if (first) change("energy", 18);
      if (first) toast("🙏 Vái lạy Đức Phật", "Gió trên đồi Trại Thủy mát rượi. Bạn thấy khỏe khoắn và vững tâm hơn.", "#e58a2a");
      stamp("buddha"); tick("pray");
      save();
    },
  });
}
function doFlowers() {
  if (!inv.count("hoa")) { banner("Cần 💐 Bó hoa — mua ở Tạp hóa Cô Lan", "warn"); return; }
  inv.take("hoa");
  startAction({
    name: "flowers", dur: 7, cam: { yaw: 1.3, dist: 6, h: 1.2 },
    spot: { x: P.altar.x, z: P.altar.z + 0.2, y: ground(P.altar.x, P.altar.z + 0.2), rot: Math.PI },
    onStart() { hold(rig, "R", PROPS.flowers()); },
    pose(t) {
      if (t < 2.4) return pose({ ...POSES.hold, rax: -1.2, re: -0.7, lax: -1.1, le: -0.8 });
      if (t < 3.4) return pose({ torsoX: 0.45, rax: -1.4, re: -0.2, raz: -0.1, lax: -0.4 });
      return pose({ ...POSES.prayHands, torsoX: bowCycle(t, 3.6, 1.1, 0.5) });
    },
    events: [{ at: 3.2, fn: () => {
      hold(rig, "R", null);
      const f = PROPS.flowers(); f.position.set(P.altar.x + (rnd() - 0.5) * 1.2, ground(P.altar.x, P.altar.z - 1.2) + 0.9, P.altar.z - 1.15); scene.add(f);
    } }],
    onEnd() {
      const first = S.flowerDay !== S.day; S.flowerDay = S.day;
      change("mood", first ? 18 : 5);
      if (first) toast("🛕 Dâng hoa Thánh Mẫu", "Người Chăm và người Việt cùng thờ Mẹ xứ sở Po Nagar. Bạn thấy lòng an yên.", "#b5532f");
      stamp("ponagar"); save();
    },
  });
}
function doYen() {
  if (S.day - S.yenDay < 2) { banner("Chim yến chưa làm tổ lại. Quay lại sau 2 ngày.", "warn"); return; }
  if (inv.full("yen")) { banner("🎒 Túi đầy!", "warn"); return; }
  startAction({
    name: "yen", dur: 2, spot: { x: W.cave.x + 0.6, z: W.cave.z, y: W.cave.y, rot: -Math.PI / 2 }, cam: { yaw: 1.2, dist: 6, h: 1 },
    pose: (t) => (t < 1.6 ? mix(STAND, POSES.crouch, smooth(0, 0.5, t)) : STAND),
    onEnd() {
      inv.add("yen"); S.yenDay = S.day; S.stats.yen++;
      SFX.play("pickup"); toast("🪺 Tổ yến!", "Chim yến làm tổ bằng nước bọt trong hang đá ven biển. Một tổ bán được 150.000đ ở vựa.", "#f6a84b");
      if (!S.found.yenFirst) { S.found.yenFirst = 1; change("mood", 10); }
      save();
    },
  });
}
function pickTrash(t) {
  if (inv.full(t.id)) { banner("🎒 Túi đầy! Đem bán bớt ở vựa.", "warn"); return; }
  startAction({
    name: "pick", dur: 0.9, pose: (k) => mix(STAND, POSES.crouch, Math.sin(Math.min(1, k / 0.9) * Math.PI)), snap: 14,
    events: [{ at: 0.45, fn: () => {
      const i = trash.indexOf(t); if (i < 0) return;
      scene.remove(t.m); trash.splice(i, 1);
      inv.add(t.id); S.stats.scrap++; tick("scrap"); SFX.play("click"); floatText(`+1 ${ITEMS[t.id].icon}`);
    } }],
  });
}
function pickCoconut(c) {
  if (inv.full("dua")) { banner("🎒 Túi đầy!", "warn"); return; }
  startAction({
    name: "pick", dur: 0.9, pose: (k) => mix(STAND, POSES.crouch, Math.sin(Math.min(1, k / 0.9) * Math.PI)), snap: 14,
    events: [{ at: 0.45, fn: () => { const i = coconuts.indexOf(c); if (i < 0) return; scene.remove(c.m); coconuts.splice(i, 1); inv.add("dua"); SFX.play("click"); floatText("+1 🥥"); } }],
  });
}
function pickCollect(c) {
  startAction({
    name: "pick", dur: 0.9, pose: (k) => mix(STAND, POSES.crouch, Math.sin(Math.min(1, k / 0.9) * Math.PI)), snap: 14,
    events: [{ at: 0.45, fn: () => {
      S.found[c.id] = 1; c.s.visible = c.beam.visible = false;
      SFX.play("pickup"); change("mood", 10);
      toast(`${c.icon} ${c.name}`, c.info, "#f6a84b");
      save();
    } }],
  });
}
function useItem(idx) {
  const slot = S.inv[idx]; if (!slot) return;
  const it = ITEMS[slot.id];
  if (!it.use) { banner(`${it.icon} ${it.name}: ${it.desc}`, "", 2200); return; }
  if (G.act || G.carry) return;
  inv.take(slot.id);
  const anims = {
    drinkCoconut: { prop: PROPS.coconut, hand: "R", pose: (t) => pose({ rax: -1.75, raz: -0.45, re: -1.5, lax: -1.7, laz: 0.45, le: -1.5, headX: -0.35 * smooth(0.3, 0.8, t) }), dur: 2.6, sfx: "drink" },
    drinkBottle: { prop: PROPS.bottle, hand: "R", pose: (t) => pose({ rax: -1.85, raz: -0.3, re: -1.55, headX: -0.4 * smooth(0.3, 0.8, t) }), dur: 2.2, sfx: "drink" },
    eatBread: { prop: PROPS.bread, hand: "R", pose: (t) => pose({ rax: -1.3 - Math.max(0, Math.sin(t * 6)) * 0.5, raz: -0.35, re: -1.7, headX: 0.1 }), dur: 2.8, sfx: "eat" },
    bandage: { prop: null, hand: "R", pose: (t) => pose({ rax: -0.9, raz: -0.6, re: -1.4 - Math.sin(t * 10) * 0.2, lax: -0.6, le: -0.6, torsoX: 0.2 }), dur: 2, sfx: "click" },
  };
  const A = anims[it.anim];
  startAction({
    name: "use", dur: A.dur, snap: 10,
    onStart() { if (A.prop) hold(rig, A.hand, A.prop()); SFX.play(A.sfx); },
    pose: A.pose,
    onEnd() {
      hold(rig, "R", null);
      const u = it.use;
      ["hp", "food", "water", "energy", "mood"].forEach((k) => u[k] && change(k, u[k]));
      if (u.cure === "sting") { S.sting = 0; } if (u.cure === "poison") { S.poison = 0; }
      if (u.cure === "ill" && S.ill) { S.ill = null; banner("💊 Đỡ bệnh rồi!", "good", 2200); }
      if (u.food && S.clean < 25 && !S.ill && Math.random() < 0.15) { S.ill = { kind: "bung", day: S.day }; toast("🤢 Đau bụng", "Tay bẩn mà ăn uống… Rửa tay, tắm rửa trước khi ăn nhé.", "#c0392b"); }
    },
  });
}

/* ---------------- shops / menus ---------------- */
function barkMenu(icon, who, lines) {
  openMenu({ icon, who, title: "", text: lines[Math.floor(Math.random() * lines.length)], options: [{ label: "Cảm ơn!", fn: () => {} }] });
}
function shopMenu() {
  if (!open(6, 22)) { openMenu({ icon: "🛒", who: NPC.lan.name, title: "Đóng cửa", text: "Cô Lan đã đóng cửa. Mở lại lúc 6:00 sáng.", options: [{ label: "Được rồi" }] }); return; }
  openMenu({
    icon: "🛒", who: NPC.lan.name, title: "Con cần mua gì nè?",
    text: () => `Trong túi: ${money(S.money)}`,
    options: () => [...SHOP.map((id) => ({
      label: `${ITEMS[id].icon} ${ITEMS[id].name} — ${money(price(id))}`, sub: ITEMS[id].desc, keep: true,
      disabled: S.money < price(id) || inv.full(id),
      fn: () => { change("money", -price(id)); inv.add(id); addXp("buon", 1); SFX.play("coin"); save(); },
    })), { label: "Xong", fn: () => {} }],
  });
}
function vuaMenu() {
  if (!open(7, 18)) { openMenu({ icon: "♻️", who: NPC.tu.name, title: "Vựa nghỉ rồi", text: "Vựa mở từ 7:00 đến 18:00.", options: [{ label: "Được rồi" }] }); return; }
  const sell = (ids) => { let v = 0; for (const id of ids) { v += inv.count(id) * sellPrice(id); inv.take(id, inv.count(id)); } change("money", v); S.stats.sold++; S.stats.earned += v; addXp("buon", v / 5000); SFX.play("coin"); save(); };
  openMenu({
    icon: "♻️", who: NPC.tu.name, title: "Ve chai đây, ve chai đây!",
    text: () => `Chai ${money(sellPrice("chai"))} · Lon ${money(sellPrice("lon"))} · Ốc hương ${money(sellPrice("ochuong"))} · Tổ yến ${money(sellPrice("yen"))}`,
    options: () => [
      { label: `Bán ve chai (${inv.count("chai")} chai, ${inv.count("lon")} lon)`, sub: `Được ${money(inv.count("chai") * sellPrice("chai") + inv.count("lon") * sellPrice("lon"))}`, disabled: !(inv.count("chai") + inv.count("lon")), keep: true, fn: () => sell(["chai", "lon"]) },
      { label: `Bán đặc sản (${inv.count("yen")} 🪺, ${inv.count("ochuong")} 🐌)`, sub: `Được ${money(inv.count("yen") * sellPrice("yen") + inv.count("ochuong") * sellPrice("ochuong"))}`, disabled: !(inv.count("yen") + inv.count("ochuong")), keep: true, fn: () => sell(["yen", "ochuong"]) },
      { label: "Thôi", fn: () => {} },
    ],
  });
}
function quanMenu() {
  if (JOB.on) {
    openMenu({ icon: "🍜", who: NPC.nam.name, title: "Đang trong ca làm", text: `Đã bưng ${JOB.served} món · Kiếm được ${money(JOB.earned)}`, options: [{ label: "Làm tiếp" }, { label: "Xin nghỉ ca sớm", fn: () => endJob(true) }] });
    return;
  }
  if (!open(6, 21)) { openMenu({ icon: "🍜", who: NPC.nam.name, title: "Quán đóng cửa", text: "Quán mở từ 6:00 đến 21:00.", options: [{ label: "Được rồi" }] }); return; }
  openMenu({
    icon: "🍜", who: NPC.nam.name, title: "Ăn gì nè con?",
    text: () => `Trong túi: ${money(S.money)}`,
    options: [
      { label: `🍜 Ăn tô bún chả cá — ${money(svc("nam", 25000))}`, sub: "+55 no, +15 nước, tâm trạng vui", disabled: S.money < svc("nam", 25000), fn: eatBun },
      { label: `🥤 Uống ly trà đá — ${money(svc("nam", 5000))}`, sub: "+30 nước", disabled: S.money < svc("nam", 5000), fn: drinkTea },
      { label: "💼 Làm phụ quán một ca (~4 giờ)", sub: open(7, 19) ? "12.000đ/món + tiền boa nếu bưng nhanh" : "Chỉ nhận ca từ 7:00 đến 19:00", disabled: !open(7, 19) || S.energy < 15, fn: startJob },
      { label: "Thôi" },
    ],
  });
}
function eatBun() {
  change("money", -svc("nam", 25000));
  const seat = W.QUAN.eatSeat, table = W.QUAN.eatTable;
  let bowl = null, chop = PROPS.chopsticks();
  startAction({
    name: "eat", dur: 8, cam: { yaw: 0.9, dist: 5, h: 0.8 }, snap: 8,
    spot: { x: seat.x, z: seat.z, y: seat.y, rot: seat.rot },
    onStart() {
      bowl = PROPS.bowl(); bowl.position.set(seat.x, table.top + 0.08, seat.z - 0.5); scene.add(bowl);
      hold(rig, "R", chop);
      bowlSteam.pos.set(seat.x, table.top + 0.15, seat.z - 0.5); bowlSteam.on = true;
    },
    pose(t) {
      const sit = POSES.sitStool;
      if (t > 6.6) return pose({ ...sit, lax: -0.55, laz: 0.45, le: -1.35, rax: -0.55, raz: -0.45, re: -1.35, torsoX: -0.05 });   // pat the belly
      const c = Math.max(0, Math.sin(t * 4.2));
      return { ...sit, lax: -0.75, laz: 0.25, le: -1.15, rax: -0.75 - c * 0.7, raz: -0.25, re: -1.2 - c * 0.6, torsoX: 0.18 + c * 0.08, headX: 0.15 - c * 0.1 };
    },
    events: [{ at: 1, fn: () => SFX.play("eat") }, { at: 3.5, fn: () => SFX.play("eat") }, { at: 6, fn: () => SFX.play("drink") }],
    onEnd() {
      hold(rig, "R", null); scene.remove(bowl); bowlSteam.on = false;
      change("food", 55); change("water", 15); change("mood", 9);
      S.stats.ate++;
      toast("🍜 Bún chả cá", "Nước dùng ngọt thanh từ cá, chả cá chiên vàng — món sáng quen thuộc của người Nha Trang.", "#e2463a");
      save();
    },
  });
}
function drinkTea() {
  change("money", -svc("nam", 5000));
  startAction({
    name: "tea", dur: 2.4, onStart() { hold(rig, "R", PROPS.tray("🥤").children[1] || PROPS.bottle()); SFX.play("drink"); },
    pose: (t) => pose({ rax: -1.85, raz: -0.3, re: -1.55, headX: -0.4 * smooth(0.3, 0.8, t) }),
    onEnd() { hold(rig, "R", null); change("water", 30); },
  });
}
function troMenu() {
  openMenu({
    icon: "🏠", who: NPC.sau.name, title: "Nhà trọ Hải Âu", text: "Phòng quạt sạch sẽ, có nước nóng. 60.000đ một đêm.",
    options: [
      ...(S.freeNight > 0 ? [{ label: `🎟️ Ngủ miễn phí (Bà Sáu tặng, còn ${S.freeNight})`, fn: () => { S.freeNight--; sleep("inn"); } }] : []),
      ...(S.room >= S.day ? [{ label: `🗝️ Về phòng của bạn (thuê tới ngày ${S.room})`, sub: "Đã trả tiền tuần", fn: () => sleep("inn") }]
        : [{ label: `🗝️ Thuê phòng theo tuần — ${money(svc("sau", 300000))}`, sub: "7 đêm, rẻ hơn thuê lẻ · có chỗ ở cố định, không lo bị móc túi", disabled: S.money < svc("sau", 300000), fn: () => { change("money", -svc("sau", 300000)); S.room = S.day + 6; lifeLog("🗝️", "Thuê phòng trọ theo tuần ở Nhà trọ Hải Âu"); save(); sleep("inn"); } }]),
      { label: `🛏️ Thuê phòng ngủ — ${money(svc("sau", 60000))}`, sub: S.min >= 18 * 60 || S.min < 5 * 60 ? "Ngủ đến 6:00 sáng · hồi đầy năng lượng" : "Ngủ 8 tiếng · hồi đầy năng lượng", disabled: S.money < svc("sau", 60000), fn: () => { change("money", -svc("sau", 60000)); sleep("inn"); } },
      { label: "Thôi" },
    ],
  });
}
function yteMenu() {
  openMenu({
    icon: "🏥", who: NPC.hoa.name, title: "Trạm y tế", text: `Sức khỏe hiện tại: ${Math.round(S.hp)}/100${S.poison ? " · đang trúng độc" : ""}${S.sting ? " · bị đốt" : ""}`,
    options: [
      { label: `🩺 Khám và chữa trị — ${money(svc("hoa", 40000))}`, sub: "Hồi đầy sức khỏe, giải độc", disabled: S.money < svc("hoa", 40000) || (S.hp > 98 && !S.poison && !S.sting && !S.ill), fn: () => { change("money", -svc("hoa", 40000)); change("hp", 100); S.poison = S.sting = 0; S.ill = null; SFX.play("pickup"); save(); } },
      { label: "Thôi" },
    ],
  });
}
function benchMenu(b) {
  const night = S.min >= 20 * 60 || S.min < 5 * 60;
  openMenu({
    icon: "🪑", who: "Ghế đá", title: { beach: "Ghế đá bờ biển", plaza: "Ghế đá quảng trường", hill: "Ghế đá trên đồi", ponagar: "Ghế đá Tháp Bà", forest: "Ghế đá giữa rừng" }[b.tag],
    text: night ? "Trời đã khuya. Ngủ ngoài ghế đá thì miễn phí nhưng không ngon giấc, và dễ bị móc túi." : "Ngồi nghỉ để hồi năng lượng, ngắm cảnh để thư giãn.",
    options: [
      { label: "Ngồi nghỉ", sub: "Nhấn E hoặc di chuyển để đứng dậy", fn: () => sitBench(b) },
      { label: "💤 Ngủ ở ghế đá (miễn phí)", sub: night ? "Ngủ đến 6:00" : "Chỉ ngủ được sau 20:00", disabled: !night, fn: () => sleep("bench", b) },
      { label: "Thôi" },
    ],
  });
}
function sitBench(b) {
  const fx = Math.sin(b.rot), fz = Math.cos(b.rot);
  let stamped = false;
  startAction({
    name: "sit", dur: Infinity, cancel: true, cam: { yaw: 0.45, dist: 7, h: 1.2 },
    spot: { x: b.x + fx * 0.12, z: b.z + fz * 0.12, y: b.y - 0.52, rot: b.rot },
    pose: (t) => ({ ...POSES.sitBench, headY: Math.sin(t * 0.4) * 0.5, torsoX: -0.12 + Math.sin(t * 1.2) * 0.02 }),
    update(t, dt) {
      change("energy", dt * 0.9, false);
      if (b.tag !== "forest") change("mood", dt * 0.12, false);
      if (b.tag === "plaza" && t > 3 && !stamped) { stamped = true; stamp("tramhuong"); }
    },
  });
}
async function sleep(kind, b) {
  if (G.riding) dismountBike(true);
  const night = S.min >= 18 * 60 || S.min < 5 * 60;
  if (kind === "bench") {
    startAction({
      name: "sleepBench", dur: 2.2, spot: { x: b.x - Math.cos(b.rot) * 1.05, z: b.z + Math.sin(b.rot) * 1.05, y: b.y + 0.3, rot: b.rot - Math.PI / 2 },
      cam: { yaw: 1.5, dist: 6, h: 1 },
      pose: () => ({ ...POSES.lie, bodyRX: -Math.PI / 2 }),
      snap: 6,
    });
    await new Promise((r) => setTimeout(r, 1800));
  }
  SFX.play("sleep");
  const until = night ? ((S.min >= 18 * 60 ? 24 * 60 : 0) + 6 * 60) - S.min : 8 * 60;
  await fade("💤 Zzz…", 2200, kind === "home" ? "Ngủ ngon trong căn nhà của mình 🏠" : kind === "inn" ? "Bạn ngủ một giấc ngon trong phòng trọ" : "Bạn ngủ co ro trên ghế đá…");
  advanceTime(until, true);
  if (kind === "inn" || kind === "home") { const cf = kind === "home" ? comfort() : 0; S.energy = 100; change("mood", 10 + cf * 2); change("hp", 15 + cf * 2); S.clean = Math.max(S.clean, kind === "home" ? 100 : 85); }
  else {
    S.energy = Math.max(S.energy, 70); change("mood", -10); S.clean = Math.max(0, S.clean - 12); G.sleptOut = true;
    const loose = S.inv.filter((x) => !ITEMS[x.id].key);
    const stolen = { item: null, money: 0 }, chase = Math.random() < 0.55;
    if (loose.length && Math.random() < 0.2) { const x = loose[Math.floor(Math.random() * loose.length)]; inv.take(x.id, 1); stolen.item = x.id; if (!chase) setTimeout(() => toast("😱 Mất đồ!", `Ai đó lấy mất 1 ${ITEMS[x.id].icon} ${ITEMS[x.id].name} trong lúc bạn ngủ.`, "#c0392b"), 3200); }
    if (Math.random() < 0.35 && S.money > 0) { const lost = Math.min(S.money, 10000 + Math.floor(Math.random() * 3) * 5000); change("money", -lost); stolen.money = lost; if (!chase) toast("😱 Bị móc túi!", `Sáng dậy bạn thấy mất ${money(lost)}. Lần sau nên thuê nhà trọ.`, "#d9534f"); }
    if (chase && (stolen.item || stolen.money)) setTimeout(() => thiefChase(stolen), 1600);
  }
  if (G.act) endAction();
  S.stats.slept++;
  banner(`☀️ Chào buổi sáng! Ngày ${S.day} · ${hhmm(S.min)}`, "good", 3000);
  save();
}
function advanceTime(mins, sleeping) {
  S.min += mins;
  while (S.min >= 1440) { S.min -= 1440; S.day++; }
  S.food = Math.max(5, S.food - mins * (sleeping ? 0.04 : 0.11));
  S.water = Math.max(5, S.water - mins * (sleeping ? 0.05 : 0.15));
  S.binhAn = Math.max(0, S.binhAn - mins);
  S.poison = 0; S.sting = 0;
  if (S.pet.tamed && !S.pet.sulk) S.pet.hunger = Math.max(1, S.pet.hunger - mins * 0.02);
  scheduleAll(true); syncOc();
  if (SH.on) endShop(true);
}

/* ---------------- job: phụ quán ---------------- */
function startJob() {
  Object.assign(JOB, { on: true, t: 0, served: 0, earned: 0, missed: 0, spawn: 1.5 });
  banner("💼 Bắt đầu ca! Lấy món ở quầy (E), bưng đúng món khách gọi.", "good", 3500);
  SFX.play("coin");
}
function takeDish(s) {
  G.carry = s; hold(rig, "R", PROPS.tray(s.icon)); SFX.play("click");
}
function serve(c) {
  if (G.carry.id !== c.order.id) { banner(`Khách này gọi ${c.order.icon} ${c.order.name}!`, "warn", 1600); SFX.play("error"); change("mood", -1); return; }
  const tip = Math.round((c.patience / 40) * 8) * 1000, pay = Math.round(((12000 + tip) * (1 + 0.1 * (skillLv("nau") - 1))) / 1000) * 1000;
  addXp("nau", 3);
  change("money", pay); JOB.earned += pay; JOB.served++; S.stats.earned += pay;
  SFX.play("coin"); floatText(tip ? `Tiền boa +${money(tip)}` : "Cảm ơn!", "#ffd23f");
  c.state = "eat"; c.t = 0; c.bubble.userData.set("😋"); c.bar.visible = false;
  c.bowl = PROPS.tray(c.order.icon); c.bowl.position.set(c.seat.x + Math.sin(c.seat.rot) * 0.5, c.seat.y + 0.55, c.seat.z + Math.cos(c.seat.rot) * 0.5); c.bowl.rotation.y = c.seat.rot; c.bowl.children.forEach((m) => (m.position.z -= 0.25)); scene.add(c.bowl);
  G.carry = null; hold(rig, "R", null);
}
function endJob(early) {
  JOB.on = false;
  G.carry = null; hold(rig, "R", null);
  JOB.customers.forEach((c) => { if (c.state !== "off") c.state = "leave"; });
  if (JOB.served >= 3) { S.stats.shifts++; change("mood", 5); }
  toast("💼 Hết ca", `Bưng ${JOB.served} món, ${JOB.missed} khách bỏ về. Kiếm được ${money(JOB.earned)}.${early ? " (nghỉ sớm)" : ""}`, "#2fa36b");
  save();
}
function updateJob(dt) {
  if (!JOB.on && JOB.customers.every((c) => c.state === "off")) return;
  if (JOB.on) {
    JOB.t += dt;
    change("energy", -dt * 0.12, false);
    if (JOB.t >= JOB.dur || S.min >= 20 * 60) endJob(false);
    JOB.spawn -= dt;
    const active = JOB.customers.filter((c) => c.state !== "off").length;
    if (JOB.on && JOB.spawn <= 0 && active < 4) {
      JOB.spawn = 6 + Math.random() * 5;
      const free = W.QUAN.tables.slice(0, 3).flatMap((t) => t.seats).filter((s) => !s.taken);
      const c = JOB.customers.find((c) => c.state === "off");
      if (c && free.length) {
        const seat = free[Math.floor(Math.random() * free.length)]; seat.taken = true;
        Object.assign(c, { seat, state: "walk", t: 0, order: ORDERS[Math.floor(Math.random() * 3)], patience: 40, x: P.quan.x + (Math.random() - 0.5) * 8, z: P.quan.z + 7.5 });
        c.rig.root.visible = true;
      }
    }
  }
  for (const c of JOB.customers) {
    if (c.state === "off") continue;
    const r = c.rig, s = c.seat;
    c.t += dt;
    if (c.state === "walk" || c.state === "leave") {
      const tx = c.state === "walk" ? s.x + Math.sin(s.rot) * -0.65 : P.quan.x + (s.x > P.quan.x ? 9 : -9), tz = c.state === "walk" ? s.z + Math.cos(s.rot) * -0.65 : P.quan.z + 9;
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d > 0.1) { c.x += (dx / d) * Math.min(d, 2.2 * dt); c.z += (dz / d) * Math.min(d, 2.2 * dt); r.root.rotation.y = angleLerp(r.root.rotation.y, Math.atan2(dx, dz), dt * 8); }
      applyPose(r, walkPose(c.t * 7, 1, false), Math.min(1, dt * 10));
      r.root.position.set(c.x, ground(c.x, c.z), c.z);
      if (d <= 0.1) {
        if (c.state === "walk") { c.state = "sit"; c.t = 0; c.x = s.x; c.z = s.z; r.root.rotation.y = s.rot; c.bubble.userData.set(c.order.icon); c.bar.visible = true; }
        else { c.state = "off"; r.root.visible = false; c.bubble.userData.set(""); c.bar.visible = false; s.taken = false; if (c.bowl) { scene.remove(c.bowl); c.bowl = null; } }
      }
    } else {
      r.root.position.set(s.x, s.y, s.z); r.root.rotation.y = s.rot;
      if (c.state === "sit") {
        c.patience -= dt;
        applyPose(r, { ...POSES.sitStool, headY: Math.sin(c.t * 0.8) * 0.4 }, Math.min(1, dt * 8));
        if (Math.floor(c.t * 4) !== Math.floor((c.t - dt) * 4)) {
          const g = c.barC.getContext("2d"), k = Math.max(0, c.patience / 40);
          g.clearRect(0, 0, 64, 10); g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(0, 0, 64, 10);
          g.fillStyle = k > 0.5 ? "#2fa36b" : k > 0.25 ? "#f2b52e" : "#d9534f"; g.fillRect(1, 1, 62 * k, 8); c.barT.needsUpdate = true;
        }
        if (c.patience <= 0) { c.state = "leave"; c.t = 0; c.bubble.userData.set("😠"); c.bar.visible = false; JOB.missed++; change("mood", -3); banner("😠 Khách chờ lâu quá nên bỏ về!", "bad", 1800); }
      } else if (c.state === "eat") {
        const k = Math.max(0, Math.sin(c.t * 4.2));
        applyPose(r, { ...POSES.sitStool, rax: -0.75 - k * 0.7, re: -1.2 - k * 0.6, torsoX: 0.18 }, Math.min(1, dt * 8));
        if (c.t > 6) { c.state = "leave"; c.t = 0; c.bubble.userData.set("👍"); if (c.bowl) { scene.remove(c.bowl); c.bowl = null; } }
      }
    }
    const hy = r.root.position.y + (c.state === "sit" || c.state === "eat" ? 2.2 : 2.6);
    c.bubble.position.set(r.root.position.x, hy, r.root.position.z);
    c.bar.position.set(r.root.position.x, hy - 0.55, r.root.position.z);
    if (c.state === "leave" && c.t > 1.5 && c.bubble.userData.icon) c.bubble.userData.set("");
  }
}

/* ---------------- stamps & collection ---------------- */
function stamp(id) {
  if (S.stamps[id]) return;
  S.stamps[id] = 1;
  const s = STAMPS.find((x) => x.id === id);
  SFX.play("stamp");
  banner(`📮 Nhận dấu: ${s.icon} ${s.name}`, "good", 2600);
}

/* ---------------- faint ---------------- */
async function faint(reason) {
  if (G.fainting) return;
  G.fainting = true;
  if (G.riding) dismountBike(true);
  if (G.yoke) setYoke(false);
  G.swim = false;
  if (G.act) endAction();
  if (JOB.on) endJob(true);
  if (SH.on) endShop(true);
  SFX.play("thud");
  startAction({ name: "faint", dur: 1.6, pose: (t) => ({ ...STAND, bodyRX: smooth(0, 0.8, t) * 1.45, lax: -2.4, rax: -2.4, le: -0.2, re: -0.2 }), snap: 6 });
  await new Promise((r) => setTimeout(r, 1400));
  await fade("😵 Bạn đã ngất…", 2600, reason);
  if (G.act) endAction();
  const fee = Math.min(S.money, 50000);
  const lost = [];
  for (let i = 0; i < 2 && S.inv.length; i++) { const s = S.inv[Math.floor(Math.random() * S.inv.length)]; lost.push(ITEMS[s.id].icon); inv.take(s.id); }
  change("money", -fee, false);
  advanceTime(180, false);
  Object.assign(S, { hp: 45, food: Math.max(S.food, 30), water: Math.max(S.water, 35), energy: Math.max(S.energy, 40), poison: 0, sting: 0 });
  change("mood", -15, false);
  player.position.set(P.yte.x + 2.3, ground(P.yte.x, P.yte.z + 5.5), P.yte.z + 5.5);
  G.vy = 0; G.onGround = true; G.facing = 0;
  toast("🏥 Tỉnh dậy ở trạm y tế", `Y tá Hoa đã sơ cứu cho bạn. Viện phí ${money(fee)}.${lost.length ? ` Bạn đánh rơi ${lost.join(" ")} lúc ngất.` : ""}`, "#d9534f");
  G.fainting = false;
  save();
}

/* ---------------- input ---------------- */
const keys = new Set(), pressed = new Set();
function keysClear() { keys.clear(); }
window.addEventListener("keydown", (e) => {
  if (G.fight) return;
  if (G.cine) { if (!e.repeat) finishCine(); e.preventDefault(); return; }
  if (G.story) { if (!e.repeat && (e.code === "Enter" || e.code === "Space" || e.code === "Escape")) $("stGo").click(); e.preventDefault(); return; }
  if (e.code === "F9" && G.started) { e.preventDefault(); if (menuOpen()) closeMenu(); else demoMenu(); return; }
  if (menuOpen()) return;
  if (!keys.has(e.code)) pressed.add(e.code);
  keys.add(e.code);
  if (e.code.startsWith("Arrow") || e.code === "Space" || e.code === "Tab") e.preventDefault();
  if (!G.started) return;
  if (G.photo) {
    if (e.code === "KeyP" || e.code === "Escape") togglePhoto(false);
    else if (e.code === "Space") takePhoto();
    else if (e.code === "Tab") $("photoBar").classList.toggle("dim");
    else if (/^Digit[1-5]$/.test(e.code)) setPhFilter([0, 3, 1, 4, 2][+e.code.slice(5) - 1]);
    return;
  }
  if (e.code === "KeyP" && !G.bag && !G.act && !G.settings) { togglePhoto(true); return; }
  if (G.journal) { if (e.code === "KeyJ" || e.code === "Escape") toggleJournal(false); return; }
  if (e.code === "KeyJ") { toggleJournal(true); return; }
  if (e.code === "Escape") { if (G.settings) toggleSettings(false); else if (G.bag) toggleBag(false); else if (G.mapBig) toggleMap(); else togglePause(); }
  if (e.code === "Tab" || e.code === "KeyI") toggleBag();
  if (e.code === "KeyM") toggleMap();
  if (e.code === "KeyO") toggleSettings();
  if (e.code === "KeyH") { G.helpT = 0; document.body.classList.toggle("showhelp"); }
  if (e.code === "KeyB" && !G.paused && !G.bag && !G.act) toggleBike();
  if (/^Digit[1-6]$/.test(e.code) && !G.paused && !G.bag) useItem(+e.code.slice(5) - 1);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => { keys.clear(); if (G.started && !G.paused && !menuOpen() && !G.cine && !G.photo && !G.settings) togglePause(true); });
let camYaw = 0, camDist = isTouch ? 16 : 14, camPitch = 0.5;
window.addEventListener("wheel", (e) => { if (G.photo) PH.dist = clamp(PH.dist + Math.sign(e.deltaY) * 1.6, 1.5, 90); else camDist = clamp(camDist + Math.sign(e.deltaY) * 1.2, 6, 32); }, { passive: true });
{
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (G.photo) { PH.yaw -= (e.clientX - drag.x) * 0.005; PH.pitch = clamp(PH.pitch + (e.clientY - drag.y) * 0.003, -0.35, 1.5); }
    else { camYaw -= (e.clientX - drag.x) * 0.006; camPitch = clamp(camPitch + (e.clientY - drag.y) * 0.003, 0.15, 1.1); }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = () => (drag = null);
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
}
const joy = { x: 0, y: 0, id: null };
{
  const el = $("joy"), knob = $("knob");
  const move = (e) => {
    const r = el.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2 - 10, d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`; joy.x = dx / max; joy.y = dy / max;
  };
  el.addEventListener("pointerdown", (e) => { joy.id = e.pointerId; el.setPointerCapture(e.pointerId); move(e); });
  el.addEventListener("pointermove", (e) => { if (e.pointerId === joy.id) move(e); });
  const end = () => { joy.id = null; joy.x = joy.y = 0; knob.style.transform = ""; };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  let runTouch = false;
  const btn = (id, down, up) => { const b = $(id); b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); down(); b.classList.add("on"); }); ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => b.addEventListener(ev, () => { up && up(); b.classList.remove("on"); })); };
  btn("jumpBtn", () => pressed.add("Space"));
  btn("runBtn", () => { runTouch = true; }, () => { runTouch = false; });
  btn("actBtn", () => pressed.add("KeyE"));
  btn("bagBtn", () => toggleBag());
  btn("bikeBtn", () => toggleBike());
  G.runTouch = () => runTouch;
}

/* ---------------- player physics ---------------- */
const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function resolve(pos, radius, py) {
  for (const c of colliders) {
    const dx = pos.x - c.x, dz = pos.z - c.z;
    if (Math.abs(dx) > c.r + radius || Math.abs(dz) > c.r + radius) continue;
    if (c.h !== undefined && py > c.h - 0.15) continue;
    const d = Math.hypot(dx, dz), min = c.r + radius;
    if (d < min && d > 1e-4) { pos.x = c.x + (dx / d) * min; pos.z = c.z + (dz / d) * min; }
  }
  resolveSolids(pos, radius, py);
}
function canStand(x0, z0, x1, z1, y) {
  const g1 = ground(x1, z1, y);
  if (G.riding && g1 < -0.12) return false;                       // no riding into the sea
  if (g1 < -1.3 && y < 0.6 && !canSwim()) return false;           // deep water: need the swimming skill
  if (G.onGround && !G.swim) {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1;
    const gp = ground(x0 + (dx / l) * 0.5, z0 + (dz / l) * 0.5, y), g0 = ground(x0, z0, y);
    const lim = G.riding ? 0.6 : 1.35;
    if ((gp - g0) / 0.5 > lim) { if (G.riding && cd("steep", 3)) banner("🚲 Dốc quá — nhấn B xuống dắt bộ", "warn", 1800); return false; }
  }
  return true;
}
const rescue = () => {
  const p = player.position;
  const cands = [{ x: BRIDGE.a.x, z: BRIDGE.a.z + 1.5 }, { x: BRIDGE.b.x, z: BRIDGE.b.z - 1.5 }, { x: -84, z: 40 }, { x: P.islet.x, z: P.islet.z + 6 }];
  for (let a = 0; a < 360; a += 12) cands.push(coastPoint(a, 6));
  return cands.filter((c) => H(c.x, c.z) > 0.3).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
};
function swept(msg = "Bị nước cuốn trôi! Bạn bám được vào bờ.") {
  const r = rescue();
  SFX.play("splash");
  if (G.yoke) setYoke(false);
  hurt(8, msg, "🌊", "sea");
  addXp("song", 3);
  player.position.set(r.x, ground(r.x, r.z), r.z);
  G.vy = 0; G.onGround = true; G.swim = false;
}
let dustT = 0;
function updatePlayer(dt, t) {
  let ix = 0, iz = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) iz -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) iz += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
  ix += joy.x; iz += joy.y;
  const len = Math.hypot(ix, iz), moving = len > 0.15;
  const tired = S.energy < 3, suc = skillLv("suc");
  const wantRun = (keys.has("ShiftLeft") || keys.has("ShiftRight") || G.runTouch()) && !tired && S.energy >= 6 && !G.carry && !G.yoke;
  const running = moving && wantRun;

  const p = player.position;
  const g0 = ground(p.x, p.z, p.y);
  G.wading = g0 < -0.15 && p.y < 0.2;
  // enter / leave swimming
  const deep = g0 < -1.15;
  if (deep && canSwim() && G.onGround && !G.riding) { if (!G.swim) { G.swim = true; SFX.play("splash"); if (G.yoke) setYoke(false, true); } }
  else if (!deep) G.swim = false;

  if (pressed.has("Space")) {
    if (G.riding) SFX.play("bell");
    else if (G.yoke) banner("🪣 Đang gánh nước, nhảy là đổ hết!", "warn", 1500);
    else if (G.onGround && !G.wading && !G.swim) {
      if (S.energy < 2) banner("⚡ Hết sức để nhảy…", "warn", 1200);
      else { G.vy = 8.6; G.onGround = false; G.peak = p.y; change("energy", -1.5, false); addXp("suc", 0.4); SFX.play("jump"); }
    }
  }
  let speed = 0;
  if (moving) {
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const dx = (rx * ix - fx * iz) / Math.max(1, len), dz = (rz * ix - fz * iz) / Math.max(1, len);
    if (G.swim) {
      const lv = skillLv("song");
      speed = (3 + 0.6 * (lv - 2)) * (running ? 1.45 : 1) * Math.min(1, len);
      change("energy", -dt * (running ? 1.9 : 1.0) * Math.max(0.25, 1 - 0.2 * (lv - 2)), false);
      addXp("song", dt * 1);
    } else if (G.riding) {
      const mo = S.bike.motor && S.bike.fuel > 0;
      speed = mo ? (running ? 19 : 15) * Math.min(1, len) : (running ? 12.5 : 9.5) * Math.min(1, len) * (tired ? 0.6 : 1);
      if (mo) { S.bike.fuel = Math.max(0, S.bike.fuel - dt * speed * 0.035); if (S.bike.fuel === 0) banner("⛽ Hết xăng! Đạp bộ tới tạp hóa Cô Lan đổ xăng.", "warn", 3000); }
      else change("energy", -dt * (running ? 0.9 : 0.12), false);
      addXp("suc", dt * 0.22);
    } else {
      speed = (running ? 10.5 * (1 + 0.04 * (suc - 1)) : 6.2) * Math.min(1, len) * (tired ? 0.65 : 1) * (G.wading ? 0.55 : 1) * (S.mood < 20 ? 0.9 : 1) * (S.water < 20 ? 0.9 : 1) * (S.hp < 25 ? 0.85 : 1);
      if (G.carry) speed = Math.min(speed, 5.5);
      if (G.yoke) speed = Math.min(speed, 4);
      if (running) { change("energy", -dt * 2.2 * Math.max(0.3, 1 - 0.15 * (suc - 1)), false); addXp("suc", dt * 0.5); }
      if (G.wading) { S.wadeT = (S.wadeT || 0) + dt; addXp("song", dt * 0.5); }
      if (p.z < -45) addXp("sinh", dt * 0.12);
    }
    const nx = p.x + dx * speed * dt, nz = p.z + dz * speed * dt;
    if (canStand(p.x, p.z, nx, nz, p.y)) { p.x = nx; p.z = nz; }
    else if (canStand(p.x, p.z, nx, p.z, p.y)) p.x = nx;
    else if (canStand(p.x, p.z, p.x, nz, p.y)) p.z = nz;
    resolve(p, G.riding ? 0.6 : 0.45, p.y);
    G.facing = angleLerp(G.facing, Math.atan2(dx, dz), Math.min(1, dt * (G.riding ? 6 : G.swim ? 5 : 12)));
    player.rotation.y = G.facing;
    G.phase += dt * speed * (G.riding ? 0.9 : G.swim ? 1.1 : 1.55);
    const stepI = Math.floor(G.phase / Math.PI);
    if (stepI !== G.stepI) {
      G.stepI = stepI;
      if (G.swim) { if (stepI % 2 === 0) SFX.step("water", 0.55); }
      else if (G.onGround && !G.riding) SFX.step(surfaceAt(p), running ? 1.15 : 0.75);
    }
    dustT -= dt;
    if ((G.wading || G.swim) && dustT <= 0) { puff(p.x + Math.sin(G.facing) * (G.swim ? 1 : 0), p.z + Math.cos(G.facing) * (G.swim ? 1 : 0), 0xffffff, 0.05); dustT = 0.15; }
    else if ((running || G.riding) && G.onGround && dustT <= 0) { puff(p.x, p.z, 0xe9dcc0, g0 + 0.25); dustT = G.riding ? 0.14 : 0.08; }
  } else if (G.swim) change("energy", -dt * 0.3 * Math.max(0.25, 1 - 0.2 * (skillLv("song") - 2)), false);
  if (G.swim) {
    if (G.wading) S.wadeT = (S.wadeT || 0) + dt;
    if (S.energy <= 0.5) { swept("Kiệt sức giữa biển! Một chiếc thuyền thúng kéo bạn vào bờ."); return; }
  }
  // keep clear of the villagers
  for (const n of Object.values(NPC)) if (!n.hidden) { const dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz); if (d < 0.8 && d > 1e-3 && Math.abs(n.y - p.y) < 1.5) { p.x = n.x + (dx / d) * 0.8; p.z = n.z + (dz / d) * 0.8; } }

  // vertical
  const g = ground(p.x, p.z, p.y);
  const floorY = G.swim ? SWIM_Y + Math.sin(t * 2.2) * 0.05 : g + (G.riding ? 0.12 : 0);
  if (G.onGround) {
    if (!G.swim && g < p.y - 0.5 - (G.riding ? 0.12 : 0)) { G.onGround = false; G.vy = 0; G.peak = p.y; }
    else p.y = lerp(p.y, floorY, Math.min(1, dt * (G.swim ? 4 : 16)));
  } else {
    G.vy -= 24 * dt; p.y += G.vy * dt; G.peak = Math.max(G.peak, p.y);
    const land = canSwim() && g < -1.15 ? SWIM_Y : g;
    if (p.y <= land) {
      p.y = land; G.onGround = true; G.vy = 0;
      const drop = G.peak - land, safe = 3.4 + 0.5 * (suc - 1);
      if (g < -0.15) { SFX.play("splash"); puff(p.x, p.z, 0xffffff, 0.05); puff(p.x, p.z, 0xffffff, 0.05); }
      else if (drop > safe) { hurt(Math.round((drop - safe) * 9), `Ngã từ độ cao ${drop.toFixed(1)}m!`, "🤕", "fall"); if (G.yoke) setYoke(false, true); }
      else SFX.play("land");
      G.landT = 0.28; G.landK = clamp(drop / 1.5, 0.4, 1.3);
    }
  }
  if (G.onGround && g < -1.3 && p.y < 0.3 && !canSwim()) swept();
  if (p.z < BRIDGE.b.z - 1 && p.z > -80 && Math.abs(p.x - BRIDGE.b.x) < 8 && !S.stats.bridge) { S.stats.bridge = true; banner("🌉 Bạn đã qua cầu khỉ! Rừng phía bắc có nhiều nguy hiểm…", "good", 3000); }

  // pose
  const amt = moving ? Math.min(1, len) : 0;
  let target;
  if (G.swim) target = swimPose(G.phase + t * (moving ? 0 : 2), moving);
  else if (G.riding) target = ridePose(G.phase);
  else {
    target = walkPose(G.phase, amt, running);
    // lean into turns (from how fast the facing changes)
    const turn = clamp(angleDelta(G.facing, G.lastFacing ?? G.facing) / Math.max(dt, 1e-3), -6, 6); G.lastFacing = G.facing;
    G.turnLean = lerp(G.turnLean || 0, moving ? -turn * (running ? 0.05 : 0.03) : 0, Math.min(1, dt * 8));
    target.bodyRZ += G.turnLean;
    if (!G.onGround) {
      // rising: tuck one knee and reach; falling: legs reach down for the landing, arms out for balance
      const up = clamp(G.vy / 5, -1, 1);
      target = pose({ lhx: -0.9 * (0.5 + up * 0.5) - 0.2, lk: 1.3 * (0.6 + up * 0.4), rhx: 0.25, rk: 0.5 + Math.max(0, -up) * 0.4,
        lax: -1.6 - up * 0.6, laz: -0.5 + Math.max(0, -up) * -0.4, rax: -1.4 - up * 0.6, raz: 0.5 + Math.max(0, -up) * 0.4, le: -0.4, re: -0.4, torsoX: 0.12 - up * 0.1, headX: Math.max(0, -up) * 0.2 });
    }
    if (G.landT > 0) {   // knees soak up the landing
      G.landT -= dt; const k = Math.sin(Math.min(1, G.landT / 0.28) * Math.PI);
      target.hipsDrop = (target.hipsDrop || 0) + 0.16 * k * (G.landK || 1); target.lk += 0.7 * k; target.rk += 0.7 * k; target.lhx -= 0.45 * k; target.rhx -= 0.45 * k; target.torsoX += 0.22 * k;
    }
    if (G.carry) Object.assign(target, POSES.hold, { raz: -0.1, laz: 0.1 });
    if (G.yoke) Object.assign(target, { rax: -0.35, raz: 0.15, re: -2.3, torsoX: 0.08, torsoZ: 0.06 });
    if (tired && moving) target.torsoX = 0.3;
    bodyFxPose(target, moving, t, dt);
    if (G.hurtT > 0) { G.hurtT -= dt; target.torsoX = -0.35; target.headX = -0.3; }
    if (!moving && G.onGround) {
      // idle: weight shifts from foot to foot, glances around now and then
      const w = Math.sin(t * 0.55);
      target.torsoX += Math.sin(t * 2) * 0.015; target.bodyY = 0;
      target.bodyRZ += w * 0.03; target.torsoZ -= w * 0.03; target.lk += Math.max(0, w) * 0.12; target.rk += Math.max(0, -w) * 0.12;
      const look = Math.sin(t * 0.31) * Math.sin(t * 0.17);
      target.headY += Math.abs(look) > 0.55 ? Math.sign(look) * 0.45 : 0;
    }
  }
  applyPose(rig, target, Math.min(1, dt * (G.swim ? 8 : 12)));
  rig.body.position.z = lerp(rig.body.position.z, G.swim ? -0.95 : 0, Math.min(1, dt * 6));
  if (G.riding) {
    bike.wheels.forEach((w) => (w.rotation.x += (speed * dt) / 0.34));
    bike.crank.rotation.x = G.phase;
  }
}

/* ---------------- dust / splash puffs ---------------- */
const puffs = [];
{
  const m = new THREE.SpriteMaterial({ map: softTex, transparent: true, depthWrite: false, opacity: 0 });
  for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(m.clone()); s.visible = false; scene.add(s); puffs.push({ s, life: 0 }); }
}
let puffI = 0;
function puff(x, z, color, y) {
  const d = puffs[puffI++ % puffs.length];
  d.s.material.color.setHex(color);
  d.s.position.set(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5);
  d.life = 1; d.s.visible = true;
}

/* ---------------- hazards update ---------------- */
function cd(key, sec) { const now = performance.now() / 1000; if ((G.dmgCD[key] || 0) > now) return false; G.dmgCD[key] = now + sec; return true; }
function updateHazards(dt, t) {
  const p = player.position;
  // jellyfish
  for (const j of jellies) {
    const nx = j.g.position.x + j.vx * dt, nz = j.g.position.z + j.vz * dt, h = H(nx, nz);
    if (h > -0.35 || h < -1.3) { j.vx *= -1; j.vz *= -1; } else j.g.position.set(nx, -0.15 + Math.sin(t * 2 + j.ph) * 0.06, nz);
    j.g.scale.set(1 + Math.sin(t * 3 + j.ph) * 0.1, 1 - Math.sin(t * 3 + j.ph) * 0.1, 1 + Math.sin(t * 3 + j.ph) * 0.1);
    if (Math.random() < dt * 0.2) { j.vx = (Math.random() - 0.5) * 0.7; j.vz = (Math.random() - 0.5) * 0.7; }
    if (Math.hypot(p.x - j.g.position.x, p.z - j.g.position.z) < 1.1 && p.y < 0.5 && cd("jelly", 1.5)) { hurt(10, "Bị sứa đốt! Rát quá…", "🪼", "hazard", j.g.position); S.sting = 20; }
  }
  // urchins
  for (const u of urchins) if (Math.hypot(p.x - u.x, p.z - u.z) < 0.75 && p.y - ground(p.x, p.z) < 0.25 && cd("urchin", 1.2)) {
    hurt(7, "Giẫm phải cầu gai! Nhảy qua thì an toàn hơn.", "🦔", "hazard", u);
    const dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz) || 1; p.x += (dx / d) * 0.8; p.z += (dz / d) * 0.8;
  }
  // wasps
  for (const n of nests) {
    const dn = Math.hypot(p.x - n.x, p.z - n.z);
    n.cd = Math.max(0, n.cd - dt);
    if (!n.active && n.cd <= 0 && dn < (keys.has("ShiftLeft") ? 8 : 6) - (skillLv("sinh") >= 3 ? 2 : 0)) { n.active = true; n.t = 0; banner("🐝 Tổ ong vò vẽ! Chạy mau hoặc nhảy xuống nước!", "bad", 2600); }
    const tx = n.active ? p.x : n.x, ty = n.active ? p.y + 1.4 : n.y, tz = n.active ? p.z : n.z;
    const dx = tx - n.sx, dy = ty - n.sy, dz = tz - n.sz, d = Math.hypot(dx, dy, dz);
    const sp = n.active ? 7.2 : 4;
    if (d > 0.05) { n.sx += (dx / d) * Math.min(d, sp * dt); n.sy += (dy / d) * Math.min(d, sp * dt); n.sz += (dz / d) * Math.min(d, sp * dt); }
    const arr = n.swarm.geometry.attributes.position.array, spread = n.active ? 1.2 : 0.7;
    for (let i = 0; i < arr.length; i += 3) { arr[i] = n.sx + Math.sin(t * 9 + i) * spread; arr[i + 1] = n.sy + Math.cos(t * 11 + i * 1.3) * spread * 0.6; arr[i + 2] = n.sz + Math.sin(t * 7 + i * 0.7) * spread; }
    n.swarm.geometry.attributes.position.needsUpdate = true;
    if (n.active) {
      n.t += dt;
      if (Math.hypot(p.x - n.sx, p.z - n.sz) < 1.8) { if (cd("wasp", 0.9)) { hurt(4, "Bị ong chích!", "🐝", "hazard", { x: n.sx, z: n.sz }); S.sting = Math.max(S.sting, 12); } if (Math.random() < dt * 3) SFX.play("buzz"); }
      if (n.t > 13 || dn > 28 || G.wading) { n.active = false; n.cd = 30; banner(G.wading ? "🐝 Lũ ong không theo xuống nước!" : "🐝 Lũ ong đã bỏ đi.", "good", 1800); }
    }
  }
  // snakes
  for (const s of snakes) {
    const d = Math.hypot(p.x - s.x, p.z - s.z), gy = H(s.x, s.z);
    s.cd = Math.max(0, s.cd - dt);
    if (s.state === "hide") {
      s.g.position.y = lerp(s.g.position.y, gy - 0.25, dt * 4); s.head.position.y = 0.1;
      if (d < 5.5 && s.cd <= 0) { s.state = "alert"; s.t = 0; SFX.play("rustle"); s.bubble.userData.set("❗"); }
    } else if (s.state === "alert") {
      s.t += dt;
      s.g.position.y = lerp(s.g.position.y, gy + 0.02, dt * 6); s.head.position.y = 0.1 + Math.min(0.4, s.t * 0.6);
      s.g.rotation.y = angleLerp(s.g.rotation.y, Math.atan2(p.x - s.x, p.z - s.z) + Math.PI, dt * 6);
      if (s.t > 0.9) {
        if (d < 2.4 && p.y - ground(p.x, p.z) < 0.6) { SFX.play("hiss"); hurt(14, "Bị rắn cắn! Nọc độc đang ngấm…", "🐍", "hazard", s); S.poison = skillLv("sinh") >= 4 ? 15 : 30; s.state = "hide"; s.cd = 12; }
        else if (d > 6) { s.state = "hide"; addXp("sinh", 3); }
      }
    }
    s.reveal = Math.max(0, (s.reveal || 0) - dt);
    if (s.state === "hide") s.bubble.userData.set("");   // the danger marker shows hidden snakes now
    s.bubble.position.set(s.x, gy + 1.3, s.z);
  }
  // coconut fall
  falling.cd -= dt;
  if (!falling.on && falling.cd <= 0) {
    const palm = W.palms.find((pl) => Math.hypot(pl.cx - p.x, pl.cz - p.z) < 3.2);
    if (palm && Math.random() < dt * 0.5) {
      falling.on = true; falling.t = 0; falling.palm = palm;
      shadowRing.position.set(palm.cx, H(palm.cx, palm.cz) + 0.05, palm.cz); shadowRing.visible = true;
      falling.mesh.position.set(palm.cx, palm.cy - 0.4, palm.cz);
    }
  }
  if (falling.on) {
    falling.t += dt;
    const pl = falling.palm, gy = H(pl.cx, pl.cz);
    shadowRing.scale.setScalar(0.3 + smooth(0, 1.4, falling.t) * 1.2);
    shadowRing.material.opacity = 0.15 + smooth(0, 1.4, falling.t) * 0.35;
    if (falling.t > 1.4) {
      const k = (falling.t - 1.4) / 0.55;
      falling.mesh.position.y = lerp(pl.cy - 0.4, gy + 0.2, Math.min(1, k * k));
      if (k >= 1) {
        falling.on = false; falling.cd = 10 + Math.random() * 10; shadowRing.visible = false; falling.mesh.position.y = -50;
        SFX.play("thud");
        if (Math.hypot(p.x - pl.cx, p.z - pl.cz) < 1.0 && p.y < gy + 1.5) hurt(12, "Dừa rơi trúng đầu! Đứng dưới cây dừa coi chừng nha.", "🥥", "hazard", { x: pl.cx, z: pl.cz });
        dropCoconut(pl.cx + (Math.random() - 0.5), pl.cz + (Math.random() - 0.5));
      }
    }
  }
  for (let i = coconuts.length - 1; i >= 0; i--) { const c = coconuts[i]; c.life -= dt; if (c.life <= 0) { scene.remove(c.m); coconuts.splice(i, 1); } }
}

/* ---------------- danger awareness ----------------
   Every hazard gets a pulsing red ring on the ground/water showing exactly where it hurts, a floating icon,
   a one-time warning (sound + banner) when you get close, a red dot on the minimap, and an on-screen red
   edge pointing to whatever just hurt you. */
const DANGER = [];
const dRingGeo = new THREE.RingGeometry(0.88, 1, 56).rotateX(-Math.PI / 2), dDiscGeo = new THREE.CircleGeometry(0.88, 56).rotateX(-Math.PI / 2);
const dWarned = {};
function dangerMark(o) {
  const mk = (op) => new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false });
  const mRing = mk(0), mDisc = mk(0);
  const g = new THREE.Group(); g.add(new THREE.Mesh(dRingGeo, mRing), new THREE.Mesh(dDiscGeo, mDisc));
  g.children.forEach((m) => { m.renderOrder = 4; m.userData.noCut = true; }); g.visible = false; scene.add(g);
  const sp = emojiSprite("", 1.35); scene.add(sp);
  DANGER.push({ far: 17, iconY: 1.5, ...o, g, mRing, mDisc, sp, a: 0 });
}
jellies.forEach((j) => dangerMark({ kind: "jelly", icon: "🪼", r: 1.1, pos: () => [j.g.position.x, 0.02, j.g.position.z], iconY: 1.1, say: "Có sứa! Tránh vòng đỏ dưới nước", group: "jelly" }));
urchins.forEach((u) => dangerMark({ kind: "urchin", icon: "🦔", r: 0.75, far: 11, iconY: 0.9, pos: () => [u.x, ground(u.x, u.z), u.z], say: "Cầu gai trên đá — nhảy qua (Space) hoặc đi vòng", group: "urchin" }));
nests.forEach((n) => dangerMark({ kind: "nest", icon: "🐝", r: 6, far: 22, pos: () => [n.x, H(n.x, n.z), n.z], iconY: n.y - H(n.x, n.z) + 1.1, hot: () => n.active, say: "Tổ ong vò vẽ trên cây — đừng bước vào vòng đỏ!", group: "nest" }));
snakes.forEach((s) => dangerMark({ kind: "snake", icon: "🐍", r: 5.5, far: 15, pos: () => [s.x, H(s.x, s.z), s.z], iconY: 1.2, hot: () => s.state === "alert", say: "Bụi rậm có rắn — đi vòng qua vòng đỏ", group: "snake" }));
dangerMark({ kind: "coconut", icon: "🥥", r: 1.1, far: 30, pos: () => (falling.palm ? [falling.palm.cx, H(falling.palm.cx, falling.palm.cz), falling.palm.cz] : [0, -50, 0]), iconY: 2.4, see: () => falling.on, hot: () => falling.on, say: "Dừa sắp rơi — tránh ra!", group: "coconut", cool: 6 });
function updateDanger(dt, t) {
  const p = player.position, now = performance.now();
  for (const d of DANGER) {
    const [x, y, z] = d.pos(), dist = Math.hypot(p.x - x, p.z - z);
    const on = dist < d.far && (!d.see || d.see());
    const hot = d.hot && d.hot();
    const target = !on ? 0 : hot ? 1 : 0.35 + 0.65 * smooth(d.far, d.r + 1.5, dist);
    d.a += (target - d.a) * Math.min(1, dt * 5);
    d.g.visible = d.a > 0.02;
    if (!d.g.visible) { d.sp.userData.set(""); continue; }
    const pulse = hot ? 0.7 + Math.sin(t * 14) * 0.3 : 0.75 + Math.sin(t * 4 + x) * 0.25;
    d.g.position.set(x, y + 0.14, z); d.g.scale.setScalar(d.r);
    d.mRing.opacity = d.a * 0.85 * pulse; d.mDisc.opacity = d.a * (hot ? 0.3 : 0.14) * pulse;
    d.sp.userData.set(d.a > 0.3 ? d.icon : "");
    d.sp.position.set(x, y + d.iconY + Math.sin(t * 3 + z) * 0.08, z);
    d.sp.material.opacity = Math.min(1, d.a * 1.5);
    // warn once per approach (per hazard type, so a rocky shore of urchins doesn't spam)
    if (G.started && !G.act && dist < d.r + 4 && d.a > 0.3 && (dWarned[d.group] || 0) < now) {
      dWarned[d.group] = now + (d.cool || 25) * 1000;
      SFX.play("warn"); banner(`⚠️ ${d.say}`, "warn", 2400);
    }
  }
}
/* red screen edge pointing at what just hurt you */
const hitEl = document.createElement("div"); hitEl.id = "hitDir"; document.body.appendChild(hitEl);
{
  const st = document.createElement("style");
  st.textContent = `#hitDir{position:fixed;inset:0;pointer-events:none;z-index:30;opacity:0;transition:opacity .9s ease-out;
    background:conic-gradient(from calc(var(--a,0deg) - 32deg), rgba(255,40,30,.85) 0deg, rgba(255,40,30,.0) 64deg, transparent 64deg);
    -webkit-mask:radial-gradient(ellipse at center, transparent 52%, #000 82%);mask:radial-gradient(ellipse at center, transparent 52%, #000 82%)}
    #hitDir.on{opacity:1;transition:opacity .05s}`;
  document.head.appendChild(st);
}
const _hv = new THREE.Vector3(), _hf = new THREE.Vector3();
function showHitDir(x, z) {
  camera.getWorldDirection(_hf); _hf.y = 0; _hf.normalize();
  _hv.set(x - camera.position.x, 0, z - camera.position.z);
  const right = _hf.z * _hv.x - _hf.x * _hv.z;   // sign of (forward × v).y flipped → positive = to the right
  const ang = Math.atan2(-right, _hf.dot(_hv)) * 180 / Math.PI;
  hitEl.style.setProperty("--a", `${ang}deg`);
  hitEl.classList.add("on"); clearTimeout(showHitDir.t); showHitDir.t = setTimeout(() => hitEl.classList.remove("on"), 450);
}

/* ---------------- needs / statuses ---------------- */
function inShade(x, z) {
  for (const [sx, sz, r] of shadeSpots) if (Math.abs(sx - x) < r && Math.abs(sz - z) < r && Math.hypot(sx - x, sz - z) < r) return true;
  return false;
}
let shadeT = 0;
function updateNeeds(dt) {
  const gm = dt * MIN_PER_SEC;          // game minutes elapsed
  const h = S.min / 60;
  shadeT -= dt;
  if (shadeT <= 0) { shadeT = 0.4; G.shade = inShade(player.position.x, player.position.z); }
  const hot = h >= 10.5 && h < 15.5 && !G.shade && !G.wading && dayLight > 0.6 && WX.cloud < 0.45;
  G.sun = hot;
  const work = JOB.on ? 1.5 : 1;
  change("food", -gm * 0.11 * work, false);
  change("water", -gm * 0.15 * work * (hot ? 2.4 : 1), false);
  if (!G.act || G.act.name !== "sit") change("energy", -gm * 0.05, false);
  change("mood", (50 - S.mood) * gm * 0.0006, false);
  // health
  let dhp = 0;
  if (S.food <= 0) dhp -= 0.4 * dt;
  if (S.water <= 0) dhp -= 0.6 * dt;
  if (hot && S.water < 25) { dhp -= 0.3 * dt; change("mood", -0.08 * dt, false); }
  if (S.poison > 0) { S.poison -= dt; dhp -= 0.35 * dt; }
  if (S.sting > 0) { S.sting -= dt; dhp -= 0.15 * dt; }
  if (S.binhAn > 0) { S.binhAn -= gm; dhp += 0.12 * dt; }
  if (S.food > 40 && S.water > 40 && S.energy > 15 && !S.poison && !S.sting) dhp += 0.05 * dt;
  S.hp = clamp(S.hp + dhp, 0, 100);
  S.poison = Math.max(0, S.poison); S.sting = Math.max(0, S.sting);
  if (S.hp <= 0) {
    const why = S.poison ? "Nọc rắn quá nặng." : S.water <= 0 ? "Bạn bị mất nước và say nắng." : S.food <= 0 ? "Bạn đói lả người." : "Bạn bị thương quá nặng.";
    faint(why);
  }
  // advance clock
  S.min += gm;
  if (S.min >= 1440) { S.min -= 1440; S.day++; banner(`🌙 Sang ngày ${S.day}`, "", 2000); }
}

/* ---------------- day / night ---------------- */
let dayLight = 1, sunWarm = 0;
const C = (h) => new THREE.Color(h);
const FOG_DAY = C(0xbfe0ea), FOG_NIGHT = C(0x0a1626), FOG_DUSK = C(0xe9a77c), tmpC = new THREE.Color();
const WATER_DAY = C(0x0e7f93), WATER_NIGHT = C(0x05202e);
const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(0, 1, 0);
function updateSky(focus) {
  const h = S.min / 60, a = ((h - 6) / 12) * Math.PI;
  sunDir.set(Math.cos(a) * 0.9, Math.sin(a), -0.38).normalize();
  const elev = sunDir.y;
  dayLight = smooth(-0.1, 0.22, elev);
  const warm = smooth(0.45, 0.02, elev) * smooth(-0.15, 0.02, elev);
  sunWarm = warm;
  sky.material.uniforms.sunPosition.value.copy(sunDir);
  sky.material.uniforms.rayleigh.value = 1.3 + warm * 1.6;
  sun.intensity = 2.8 * dayLight;
  sun.color.setHex(0xfff0d6).lerp(C(0xffa060), warm);
  sun.shadow.autoUpdate = dayLight > 0.05;
  sun.position.set(focus.x + sunDir.x * 90, Math.max(8, sunDir.y * 90), focus.z + sunDir.z * 90);
  sun.target.position.set(focus.x, 0, focus.z);
  moon.intensity = 0.5 * (1 - dayLight);
  moon.position.set(focus.x - sunDir.x * 90, 80, focus.z - sunDir.z * 90); moon.target.position.set(focus.x, 0, focus.z);
  hemi.intensity = 0.28 + 0.65 * dayLight;
  hemi.color.setHex(0xd8efff).lerp(C(0x3a4f7a), 1 - dayLight);
  scene.environmentIntensity = 0.1 + 0.42 * dayLight;
  tmpC.copy(FOG_NIGHT).lerp(FOG_DAY, dayLight).lerp(FOG_DUSK, warm * 0.6);
  scene.fog.color.copy(tmpC);
  water.material.uniforms.sunDirection.value.copy(elev > 0 ? sunDir : new THREE.Vector3(-sunDir.x, 0.6, -sunDir.z).normalize());
  water.material.uniforms.waterColor.value.copy(WATER_NIGHT).lerp(WATER_DAY, dayLight);
  water.material.uniforms.sunColor.value.setHex(elev > 0 ? 0xfff2dd : 0x8899bb);
}

/* ---------------- HUD ---------------- */
function renderHotbar() {
  $("hotbar").innerHTML = Array.from({ length: 6 }, (_, i) => {
    const s = S.inv[i];
    return `<button class="hslot${s ? "" : " empty"}" data-i="${i}" title="${s ? ITEMS[s.id].name : ""}"><span class="k">${i + 1}</span>${s ? ITEMS[s.id].icon : ""}${s && s.n > 1 ? `<span class="n">${s.n}</span>` : ""}</button>`;
  }).join("");
  $("hotbar").querySelectorAll(".hslot").forEach((b) => (b.onclick = () => useItem(+b.dataset.i)));
}
let bagTab = "inv", bagSel = 0;
function toggleBag(force) {
  G.bag = force ?? !G.bag;
  $("bagOv").classList.toggle("hidden", !G.bag);
  if (G.bag) renderBag();
  SFX.play("click");
}
function renderBag() {
  document.querySelectorAll(".bag-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === bagTab));
  const body = $("bagBody");
  if (bagTab === "inv") {
    const cells = Array.from({ length: 12 }, (_, i) => { const s = S.inv[i]; return `<button class="cell${i === bagSel ? " sel" : ""}${s ? "" : " empty"}" data-i="${i}">${s ? ITEMS[s.id].icon : ""}${s && s.n > 1 ? `<span class="n">${s.n}</span>` : ""}${i < 6 ? `<span class="k">${i + 1}</span>` : ""}</button>`; }).join("");
    const s = S.inv[bagSel], it = s && ITEMS[s.id];
    body.innerHTML = `<div class="grid">${cells}</div><div class="detail">${it ? `<div class="big">${it.icon}</div><h3>${it.name} ×${s.n}</h3><p>${it.desc}</p>
      <p class="meta">${it.use ? "Dùng: " + Object.entries(it.use).filter(([k]) => k !== "cure").map(([k, v]) => `+${v} ${{ hp: "❤️", food: "🍚", water: "💧", energy: "⚡", mood: "🙂" }[k]}`).join(" ") : ""}${it.sell ? `Bán: ${money(it.sell)}` : ""}</p>
      <div class="row">${it.use ? `<button class="btn" id="useBtn">Dùng</button>` : ""}${it.key ? `<span class="muted">Vật phẩm nhiệm vụ</span>` : `<button class="btn btn-ghost" id="dropBtn">Bỏ 1</button>`}</div>` : `<p class="muted">Chọn một ô để xem chi tiết.</p>`}
      <p class="muted">💰 ${money(S.money)} · Ô 1–6 dùng nhanh bằng phím số</p></div>`;
    body.querySelectorAll(".cell").forEach((b) => (b.onclick = () => { bagSel = +b.dataset.i; renderBag(); }));
    if ($("useBtn")) $("useBtn").onclick = () => { toggleBag(false); useItem(bagSel); };
    if ($("dropBtn")) $("dropBtn").onclick = () => { inv.take(s.id); renderBag(); };
  } else if (bagTab === "col") {
    body.innerHTML = `<h4>Bộ sưu tập (${COLLECT.filter((c) => S.found[c.id]).length}/${COLLECT.length})</h4><div class="cards">${COLLECT.map((c) => `<div class="card2${S.found[c.id] ? "" : " lock"}"><b>${S.found[c.id] ? c.icon : "❔"}</b><span>${S.found[c.id] ? c.name : "Chưa tìm thấy"}</span>${S.found[c.id] ? `<small>${c.info}</small>` : ""}</div>`).join("")}</div>
      <h4>Dấu hộ chiếu (${STAMPS.filter((s) => S.stamps[s.id]).length}/${STAMPS.length})</h4><div class="cards">${STAMPS.map((s) => `<div class="card2 stampc${S.stamps[s.id] ? "" : " lock"}"><b>${S.stamps[s.id] ? s.icon : "◯"}</b><span>${s.name}</span><small>${s.how}</small></div>`).join("")}</div>`;
  } else if (bagTab === "skill") {
    body.innerHTML = `<div class="skills">${SKILLS.map((k) => {
      const xp = S.skills[k.id] || 0, lv = skillLv(k.id), lo = XP_LV[lv - 1], hi = XP_LV[lv];
      const pct = hi ? Math.round(((xp - lo) / (hi - lo)) * 100) : 100;
      return `<div class="skill"><b>${k.icon}</b><div><div class="sk-top"><span>${k.name}</span><em>Cấp ${lv}</em></div><div class="bar"><i style="width:${pct}%"></i></div><small>${hi ? `${Math.floor(xp - lo)}/${hi - lo} kinh nghiệm · ` : "Cấp tối đa · "}Luyện bằng: ${k.how}</small>${k.perks[lv + 1] ? `<small class="next">Cấp ${lv + 1}: ${k.perks[lv + 1]}</small>` : ""}</div></div>`;
    }).join("")}</div>
      <h4>Quan hệ</h4><div class="cards">${Object.keys(NPCINFO).map((id) => `<div class="card2"><b>${NPCINFO[id].icon}</b><span>${NPCINFO[id].short}</span><small>${tierName(rel(id).aff)} · ❤ ${Math.round(rel(id).aff)}</small></div>`).join("")}</div>`;
  } else if (bagTab === "badge") {
    const got = BADGES.filter((b) => S.badges[b.id]).length;
    body.innerHTML = `<h4>Huy hiệu (${got}/${BADGES.length})</h4><div class="cards">${BADGES.map((b) => `<div class="card2${S.badges[b.id] ? "" : " lock"}"><b>${S.badges[b.id] ? b.icon : "🔒"}</b><span>${b.name}</span><small>${b.desc}${S.badges[b.id] ? ` · ngày ${S.badges[b.id]}` : b.prog ? ` · ${b.prog()}` : ""}</small></div>`).join("")}</div>`;
  } else {
    const aq = activeQuests();
    body.innerHTML = `<h4>📋 Việc vặt hôm nay</h4><ul class="objs">${dailyList().list.map((c) => `<li class="${c.have >= c.n ? "done" : "cur"}">${c.have >= c.n ? "✅" : CHORE[c.id].icon} ${CHORE[c.id].text} <em>${c.have}/${c.n} · ${money(CHORE[c.id].pay)}</em></li>`).join("")}</ul>
      <h4>Nhiệm vụ đang làm (${aq.length})</h4>${aq.length ? `<ul class="objs">${aq.map(([id, q]) => `<li class="cur">${q.icon} ${q.title}${q.prog ? ` <em>${q.prog()}</em>` : ""}<br><small>${q.desc}${q.ready() ? ` — ✅ xong, quay về gặp ${NPCINFO[q.to || q.npc].short}` : ""}</small></li>`).join("")}</ul>` : `<p class="muted">Chưa có. Nói chuyện với người có dấu ❗ trên đầu.</p>`}
      <h4>Mục tiêu chính</h4><ol class="objs">${OBJECTIVES.map((o, i) => `<li class="${i < S.obj ? "done" : i === S.obj ? "cur" : ""}">${i < S.obj ? "✅" : i === S.obj ? "👉" : "▫️"} ${o.text}${o.prog && i === S.obj ? ` <em>${o.prog()}</em>` : ""}</li>`).join("")}</ol>
      ${S.house.own ? `<h4>🏠 Nhà của bạn</h4><p class="muted">Độ ấm cúng ${comfort()} · Nội thất ${DECOR.filter((d) => S.house.decor[d.id]).length}/${DECOR.length}</p>` : ""}
      ${S.shop.own ? `<h4>🏪 Quán của bạn</h4><p class="muted">⭐ Danh tiếng ${Math.round(S.shop.rep)}/100 · 🍜 Đã bán ${S.shop.served} món · 🥡 Nguyên liệu ${S.shop.stock} phần · 🪑 ${S.shop.tables} bàn${S.shop.helper ? " · 👦 Bé Tí phụ quán" : ""}</p>` : ""}
      <p class="muted">Đã kiếm được tổng cộng ${money(S.stats.earned)} · Ngày ${S.day}</p>`;
  }
}
document.querySelectorAll(".bag-tabs button").forEach((b) => (b.onclick = () => { if (b.dataset.tab === "obj") { toggleBag(false); toggleJournal(true); return; } bagTab = b.dataset.tab; renderBag(); SFX.play("click"); }));
$("bagClose").onclick = () => toggleBag(false);

let hudT = 0;
const vitLast = {}, vitChg = {};
const STATUS = () => [
  S.hp < 25 && ["❤️‍🩹", "Bị thương nặng"],
  S.binhAn > 0 && ["🙏", "Bình an"], S.poison > 0 && ["🐍", "Trúng độc"], S.sting > 0 && ["🪼", "Bị đốt"],
  G.sun && ["☀️", S.water < 25 ? "Say nắng!" : "Nắng gắt"], nests.some((n) => n.active) && ["🐝", "Ong đuổi"],
  G.swim && ["🏊", "Đang bơi"], G.riding && (S.bike.motor && S.bike.fuel > 0 ? ["🛵", "Chạy xe máy"] : ["🚲", "Đạp xe"]), G.yoke && ["🪣", "Gánh nước"], S.pet.tamed && (S.pet.sulk ? ["😤", "Mít dỗi"] : S.pet.hunger < 25 && ["🐒", "Mít đói"]),
  S.ill && [ILL[S.ill.kind].icon, ILL[S.ill.kind].name], S.clean < 20 && ["🪰", "Bẩn thỉu"],
  S.job?.st === "hired" && shiftOpen(JOBS[S.job.id]) && S.job.last !== S.day && ["💼", "Tới giờ đi làm!"],
  S.energy < 10 && ["🥱", "Kiệt sức"], S.food < 15 && ["🍚", "Đói"], S.water < 15 && ["💧", "Khát"], JOB.on && ["💼", "Đang làm"],
  G.riding && S.bike.motor && S.bike.fuel < 20 && ["⛽", S.bike.fuel > 0 ? "Sắp hết xăng" : "Hết xăng"], S.billDue > 0 && ["💡", "Nợ tiền điện"],
  SH.on && ["🏪", "Đang bán quán"], S.deliver.on && ["📦", "Giao hàng"], S.shop.fresh > 0 && SH.on && ["🐟", "Nước dùng cá tươi"],
  G.wet > 20 && ["💦", "Ướt sũng"], G.raining && inv.count("aomua") && ["☔", "Mặc áo mưa"], G.storm && ["⛈️", "Bão"], G.radio && ["📻", "Nghe radio"],
].filter(Boolean);
function updateHUD(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.12;
  const now = performance.now();
  for (const k of ["hp", "food", "water", "energy", "mood", "clean"]) {
    const v = S[k], el = $("vit-" + k);
    if (vitLast[k] === undefined) vitLast[k] = v;
    $("r-" + k).style.strokeDashoffset = (97.4 * (1 - v / 100)).toFixed(1);
    if (Math.abs(v - vitLast[k]) >= 2) { vitLast[k] = v; vitChg[k] = now; }
    const recent = now - (vitChg[k] || 0) < 2500;
    el.classList.toggle("low", v < 20); el.classList.toggle("ok", v >= 60 && !recent); el.classList.toggle("chg", recent);
    $("v-" + k).textContent = Math.round(v);
  }
  const h = S.min / 60;
  $("clock").textContent = `${WX.type !== "clear" && WX.type !== "mist" ? WXNAME[WX.type].split(" ")[0] : h >= 5 && h < 18 ? (h < 7 || h > 16.5 ? "🌅" : "☀️") : "🌙"} Ngày ${S.day} · ${hhmm(S.min)}`;
  $("money").textContent = "💰 " + money(S.money);
  $("statuses").innerHTML = STATUS().slice(0, 4).map(([i, l]) => `<span class="st">${i} ${l}</span>`).join("");
  // objective
  while (S.obj < OBJECTIVES.length - 1 && OBJECTIVES[S.obj].done()) {
    S.obj++; SFX.play("combo"); change("mood", 5);
    // a new chapter gets its own card (storyCheck below); inside a chapter, a small "done" card
    if (chapIdx(S.obj) === chapIdx(S.obj - 1)) doneCard("🎯 Hoàn thành mục tiêu!", OBJECTIVES[S.obj - 1].text, OBJECTIVES[S.obj].text);
    G.guideT = 0;
  }
  storyCheck();
  const o = OBJECTIVES[S.obj], ci = chapIdx(S.obj), ch = STORY[ci];
  $("objChap").textContent = ch ? `${ch.icon} Chương ${ci + 1}/${STORY.length} · ${ch.title}` : "🎉 Câu chuyện đã trọn";
  $("objStep").textContent = ch ? `Bước ${S.obj - ch.from + 1}/${ch.to - ch.from}` : "";
  $("objBar").style.width = ch ? `${Math.round(((S.obj - ch.from) / (ch.to - ch.from)) * 100)}%` : "100%";
  $("objText").textContent = o.text; $("objProg").textContent = o.prog ? o.prog() : "";
  $("objHow").textContent = OBJ_GUIDE[S.obj]?.how || "";
  const tq = S.track && S.track !== "obj" && S.quests[S.track]?.st === "active" ? [S.track, QUESTS[S.track]] : activeQuests()[0];
  $("qLine").innerHTML = tq ? `<span>${tq[1].icon} ${tq[1].title}${tq[1].prog ? " · " + tq[1].prog() : ""}</span><small>${tq[1].ready() ? `✅ Về gặp ${NPCINFO[tq[1].to || tq[1].npc].short}` : "➡️ " + (questTarget(tq[0])?.name || "")}</small>` : "";
  $("objBox").classList.toggle("qtracked", !!(tq && S.track === tq[0]));
  const gt = G.target, gd = gt ? `${Math.round(Math.hypot(gt.x - player.position.x, gt.z - player.position.z))}m` : "";
  $("objNav").textContent = gt && gt.kind === "o" ? "📍 " + gd : "";
  if (gt && gt.kind === "n") $("qLine").innerHTML = `<span>📍 Đang chỉ đường: ${gt.name} · ${gd}</span><small>Người này có việc nhờ bạn (❗). Bấm E để nói chuyện.</small>`;
  else if (gt && gt.kind === "q") $("qLine").querySelector("small")?.insertAdjacentText("beforeend", ` · 📍 ${gd}`);
  updateMarks();
  // job HUD
  const dv = S.deliver;
  const jt = JOB.on ? `💼 Phụ quán · ${JOB.served} món · ${money(JOB.earned)} · còn ${Math.max(0, Math.ceil(JOB.dur - JOB.t))}s${G.carry ? ` · đang cầm ${G.carry.icon}` : ""}`
    : SH.on ? `🏪 Quán bạn · ${SH.served} món · ${money(SH.earned)} · 🥡 ${S.shop.stock} · ⭐ ${Math.round(S.shop.rep)}${G.carry?.own ? ` · đang cầm ${G.carry.icon}` : ""}`
    : dv.on ? `📦 ${dv.name} · ${dv.t <= dv.limit ? `còn ${Math.ceil(dv.limit - dv.t)}s` : "trễ hạn!"}` : "";
  $("jobHud").classList.toggle("hidden", !jt);
  $("jobHud").style.background = dv.on && !JOB.on && !SH.on ? (dv.t > dv.limit ? "rgba(217,83,79,.9)" : "rgba(47,143,181,.9)") : "";
  if (jt) $("jobHud").textContent = jt;
  // prompt
  const hs = G.act || G.paused || menuOpen() || G.bag || G.mini ? null : nearestHotspot();
  G.hint = hs;
  const lbl = hs ? (typeof hs.label === "function" ? hs.label() : hs.label) : G.act?.cancel ? G.act.cancelLabel || "Đứng dậy" : "";
  $("prompt").classList.toggle("show", !!lbl);
  $("prompt").classList.toggle("cancel", !!lbl && (!hs || !SET.marks));
  if (G.helpT > 0) { G.helpT -= 0.12; if (G.helpT <= 0) document.body.classList.toggle("showhelp", SET.help); }
  $("promptText").textContent = lbl;
  $("actBtn").classList.toggle("show", !!lbl);
  document.body.classList.toggle("hot", G.sun);
}

/* ---------------- minimap ---------------- */
const mm = $("minimap"), mg = mm.getContext("2d");
const MMN = 256, mmBase = makeMinimapBase(MMN);
const MAP_ICONS = [
  [P.taphoa, "🛒"], [P.quan, "🍜"], [P.vua, "♻️"], [P.tro, "🏠"], [P.yte, "🏥"], [P.burner, "🪷"], [P.buddha, "🙏"],
  [P.ponagar, "🛕"], [P.plaza, "🗼"], [{ x: BRIDGE.a.x, z: (BRIDGE.a.z + BRIDGE.b.z) / 2 }, "🌉"], [W.cave, "🪺"], [P.paddy, "🌾"], [{ x: 0, z: 100 }, "⚓"], [P.fishing, "🎣"], [P.islet, "🏝️"],
];
function drawMinimap(t) {
  const big = G.mapBig, N = mm.width, c = N / 2;
  const scale = big ? N / (2 * MAP_R) : (N / (2 * 55)), px = player.position.x, pz = player.position.z;
  const cx = big ? 0 : px, cz = big ? 0 : pz;
  const toS = (x, z) => [c + (x - cx) * scale, c + (z - cz) * scale];
  mg.clearRect(0, 0, N, N);
  mg.save();
  if (!big) { mg.beginPath(); mg.arc(c, c, c - 1, 0, 7); mg.clip(); }
  mg.fillStyle = "#1a7f93"; mg.fillRect(0, 0, N, N);
  const src = MMN / (2 * MAP_R);
  const sx = (cx - N / 2 / scale + MAP_R) * src, sz = (cz - N / 2 / scale + MAP_R) * src, sw = (N / scale) * src;
  mg.drawImage(mmBase, sx, sz, sw, sw, 0, 0, N, N);
  mg.font = `${big ? 20 : 15}px serif`; mg.textAlign = "center"; mg.textBaseline = "middle";
  for (const [p, ic] of MAP_ICONS) { const [x, y] = toS(p.x, p.z); mg.fillText(ic, x, y); }
  for (const [p, ic] of [[LOT, "🏪"], [CART, "🥥"], [CAB.A, "🚡"], [CAB.B, "🚡"], [DIVE, "🤿"], [HOUSE, liveIn() ? "🏠" : "🏚️"], [BOARD, "📋"], [LIFE.office, "🏛️"], [LIFE.stall, "👕"], [LIFE.shower, "🚿"], [LIFE.bank, "🏦"], [LIFE.dojo, "🥋"]]) { const [x, y] = toS(p.x, p.z); mg.fillText(ic, x, y); }
  if (S.deliver.on) { const [x, y] = toS(S.deliver.x, S.deliver.z); mg.globalAlpha = 0.6 + Math.sin(t * 6) * 0.4; mg.fillText("📦", x, y); mg.globalAlpha = 1; }
  collectibles.forEach((cl) => { if (S.found[cl.id]) return; const [x, y] = toS(cl.x, cl.z); mg.globalAlpha = 0.6 + Math.sin(t * 4) * 0.4; mg.fillText("✨", x, y); mg.globalAlpha = 1; });
  if (S.bike.own && !G.riding) { const [x, y] = toS(S.bike.x, S.bike.z); mg.fillText("🚲", x, y); }
  if (S.pet.tamed && !MK.inBasket) { const [x, y] = toS(MK.x, MK.z); mg.fillText("🐒", x, y); }
  for (const n of Object.values(NPC)) { const m = n.mark.userData.icon; if (m && !n.hidden) { const [x, y] = toS(n.x, n.z); mg.fillText(m, x, y - 10); } }
  mg.fillStyle = "#ffd23f"; qPick.forEach((q) => { const [x, y] = toS(q.x, q.z); mg.beginPath(); mg.arc(x, y, big ? 4 : 3, 0, 7); mg.fill(); });
  for (const d of DANGER) { if (d.a < 0.05 && !(d.hot && d.hot())) continue; const [hx, , hz] = d.pos(); const [x, y] = toS(hx, hz); mg.globalAlpha = 0.55 + Math.sin(t * 6) * 0.35; mg.fillStyle = "#ff3b2f"; mg.beginPath(); mg.arc(x, y, Math.max(big ? 4 : 3, d.r * scale), 0, 7); mg.fill(); mg.globalAlpha = 1; }
  if (G.target) {   // where the guide points: a pulsing gold ring + a dashed line from the player
    const [tx, ty] = toS(G.target.x, G.target.z), [ox, oy] = toS(px, pz);
    mg.save(); mg.setLineDash([5, 5]); mg.strokeStyle = "rgba(255,210,63,.85)"; mg.lineWidth = big ? 3 : 2; mg.beginPath(); mg.moveTo(ox, oy); mg.lineTo(tx, ty); mg.stroke(); mg.restore();
    mg.strokeStyle = "#ffd23f"; mg.lineWidth = 3; mg.beginPath(); mg.arc(tx, ty, (big ? 9 : 6) + Math.sin(t * 5) * 2, 0, 7); mg.stroke();
  }
  if (big) trash.forEach((tr) => { const [x, y] = toS(tr.x, tr.z); mg.fillStyle = "#9fd8ea"; mg.fillRect(x - 2, y - 2, 4, 4); });
  const [x, y] = toS(px, pz);
  mg.translate(x, y); mg.rotate(Math.PI - G.facing);
  mg.fillStyle = "#fff"; mg.strokeStyle = "#06324a"; mg.lineWidth = 2;
  const s = big ? 1.4 : 1;
  mg.beginPath(); mg.moveTo(0, -8 * s); mg.lineTo(6 * s, 7 * s); mg.lineTo(0, 3 * s); mg.lineTo(-6 * s, 7 * s); mg.closePath(); mg.fill(); mg.stroke();
  mg.restore();
}
function toggleMap() { G.mapBig = !G.mapBig; $("mmWrap").classList.toggle("big", G.mapBig); mm.width = mm.height = G.mapBig ? 640 : 300; SFX.play("click"); }
$("mmWrap").addEventListener("click", toggleMap);

/* ---------------- pause ---------------- */
function togglePause(force) {
  G.paused = force ?? !G.paused;
  $("pauseOv").classList.toggle("hidden", !G.paused);
  if (G.paused) save();
}
$("resumeBtn").onclick = () => togglePause(false);
$("saveQuit").onclick = () => { save(); location.href = "../index.html#games"; };
$("restartBtn").onclick = () => { if (confirm("Xóa tiến độ và bắt đầu lại từ đầu?")) { localStorage.removeItem(SAVE_KEY); location.reload(); } };
const syncMute = () => { $("muteBtn").textContent = SFX.muted ? "🔇" : "🔊"; $("pMute").textContent = SFX.muted ? "🔇 Âm thanh: tắt" : "🔊 Âm thanh: bật"; };
const mute = () => { SFX.toggle(); syncMute(); if (!SFX.muted && G.started) SFX.ambience(true); };
$("muteBtn").onclick = mute; $("pMute").onclick = mute;
const syncMusic = () => ($("pMusic").textContent = SFX.musicOn === false ? "🎵 Nhạc nền: tắt" : "🎵 Nhạc nền: bật");
$("pMusic").onclick = () => { SFX.setMusic && SFX.setMusic(!SFX.musicOn); syncMusic(); SFX.play("click"); };
syncMusic();

/* ---------------- settings (graphics / audio / UI) ---------------- */
const SET_KEY = "nt-settings";
const SET = Object.assign({ q: "auto", vol: { master: 80, music: 60, sfx: 85, amb: 80 }, ui: 100, marks: true, fx: true, help: false, hero: "ai" }, JSON.parse(localStorage.getItem(SET_KEY) || "{}"));
const QNAME = { low: "Thấp", mid: "Vừa", high: "Cao" };
const QINFO = {
  auto: "Game chọn theo máy và tự giảm nếu chạy chậm.",
  low: "Nhẹ nhất: tắt hậu kỳ và cỏ, bóng đổ thô. Hợp máy yếu, máy chiếu.",
  mid: "Cân bằng: có phát sáng, chỉnh màu theo giờ, ít cỏ.",
  high: "Đẹp nhất: khử răng cưa, phát sáng, cỏ dày.",
};
function applySettings(save = true) {
  if (save) localStorage.setItem(SET_KEY, JSON.stringify(SET));
  SFX.setVol && SFX.setVol(Object.fromEntries(Object.entries(SET.vol).map(([k, v]) => [k, v / 100])));
  document.documentElement.style.setProperty("--ui", SET.ui / 100);
  document.body.classList.toggle("nomarks", !SET.marks);
  document.body.classList.toggle("nofx", !SET.fx);
  if (!(G.helpT > 0)) document.body.classList.toggle("showhelp", SET.help);
  FXM.setQuality(SET.q === "auto" ? (FXM.Q.auto ? FXM.Q.level : FXM.Q.guess) : SET.q, SET.q === "auto");
  renderSettings();
}
function renderSettings() {
  document.querySelectorAll("#setQ button").forEach((b) => b.classList.toggle("on", b.dataset.v === SET.q));
  $("setQInfo").textContent = QINFO[SET.q] + (SET.q === "auto" ? ` Đang dùng: ${QNAME[FXM.Q.level]}.` : "");
  document.querySelectorAll("[data-vol]").forEach((r) => { r.value = SET.vol[r.dataset.vol]; r.nextElementSibling.textContent = r.value; });
  $("setUi").value = SET.ui; $("setUi").nextElementSibling.textContent = SET.ui + "%";
  $("setMarks").checked = SET.marks; $("setFx").checked = SET.fx; $("setHelp").checked = SET.help;
  document.querySelectorAll("#setHero button").forEach((b) => { b.classList.toggle("on", b.dataset.v === SET.hero); b.disabled = b.dataset.v === "ai" && SKIN.status !== "ready"; });
  $("setHeroInfo").textContent = SKIN.status === "ready" ? `${SKIN.msg}. Đối thủ có model AI cũng đổi theo (từ trận sau). Mọi động tác vẫn dùng khung xương gốc.` : SKIN.status === "loading" ? "Đang tải nhân vật AI…"
    : SKIN.status === "error" ? `⚠️ ${SKIN.msg}` : "Chưa có nhân vật AI. Xem hướng dẫn trong assets/models/HUONG-DAN-NHAN-VAT-AI.md";
}
function toggleSettings(force) {
  G.settings = force ?? !G.settings;
  $("setOv").classList.toggle("hidden", !G.settings);
  if (G.settings) { keysClear(); renderSettings(); }
  SFX.play("click");
}
document.querySelectorAll("#setQ button").forEach((b) => (b.onclick = () => { SET.q = b.dataset.v; if (SET.q === "auto") FXM.Q.auto = false; perf.step = 0; applySettings(); SFX.play("click"); }));
document.querySelectorAll("[data-vol]").forEach((r) => (r.oninput = () => { SET.vol[r.dataset.vol] = +r.value; applySettings(); }));
$("setUi").oninput = () => { SET.ui = +$("setUi").value; applySettings(); };
$("setMarks").onchange = () => { SET.marks = $("setMarks").checked; applySettings(); };
$("setFx").onchange = () => { SET.fx = $("setFx").checked; FX.vars = ""; applySettings(); };
$("setHelp").onchange = () => { SET.help = $("setHelp").checked; G.helpT = 0; applySettings(); };
document.querySelectorAll("#setHero button").forEach((b) => (b.onclick = () => { SET.hero = b.dataset.v; setSkinOn(SET.hero === "ai"); applySettings(); SFX.play("click"); }));
// AI-made hero model (assets/models/models.json → hero); the procedural rig stays underneath and drives it
SKIN_PREF.ai = SET.hero !== "orig";
preloadFoes();
loadLandmarks();
loadVehicles();
loadSkin(rig, (r) => applyPose(r, STAND, 1)).then(() => { if (SKIN.status === "ready") setSkinOn(SET.hero !== "orig"); renderSettings(); });
$("setClose").onclick = () => toggleSettings(false);
$("setOv").addEventListener("pointerdown", (e) => { if (e.target.id === "setOv") toggleSettings(false); });
$("setBtn").onclick = () => G.started && toggleSettings();
$("pSet").onclick = () => { togglePause(false); toggleSettings(true); };
$("objBox").onclick = () => toggleJournal(true);
$("jourBtn").onclick = () => toggleJournal(true);
document.body.classList.toggle("touchui", isTouch);
FXM.onQuality(() => { if (G.settings) renderSettings(); });
$("pauseBtn").onclick = () => G.started && togglePause();
syncMute();

/* ======================================================================
   PHASE 2a — skills, NPC relationships & quests, schedules, swimming,
   offshore islet, monkey companion, bicycle
   ====================================================================== */

/* ---------------- skills ---------------- */
const SKILLS = [
  { id: "suc", icon: "💪", name: "Sức bền", how: "Chạy, nhảy, đạp xe, gánh nước", perks: { 2: "Chạy tốn ít sức hơn", 3: "Ngã từ chỗ cao ít đau hơn", 4: "Chạy nhanh hơn", 5: "Khỏe như dân chài: chạy gần như không mệt" } },
  { id: "nau", icon: "🍳", name: "Nấu ăn", how: "Phụ quán, làm nhiệm vụ của Dì Năm", perks: { 2: "Tiền công phụ quán +10%", 3: "Tiền công +20%", 4: "Tiền công +30%", 5: "Tay nghề như đầu bếp: tiền công +40%" } },
  { id: "buon", icon: "🗣️", name: "Buôn bán", how: "Mua bán, giao hàng", perks: { 2: "Mua rẻ hơn 4%, bán đắt hơn 6%", 3: "Mua rẻ hơn 8%, bán đắt hơn 12%", 4: "Mua rẻ hơn 12%, bán đắt hơn 18%", 5: "Mua rẻ hơn 16%, bán đắt hơn 24%" } },
  { id: "song", icon: "🌊", name: "Sông nước", how: "Lội nước, bơi, học với chú Ba", perks: { 2: "Biết bơi ở nước sâu!", 3: "Bơi nhanh và đỡ mệt hơn", 4: "Bơi khỏe như rái cá", 5: "Con của biển: bơi gần như không mệt" } },
  { id: "sinh", icon: "🌿", name: "Sinh tồn", how: "Đi rừng, né nguy hiểm, hái lá thuốc", perks: { 2: "Nhận ra rắn đang núp ở gần", 3: "Ít bị ong để ý hơn", 4: "Nọc rắn ngấm chậm hơn một nửa", 5: "Dân rừng: nguy hiểm gây sát thương ít hơn 28%" } },
];
SKILLS.push(
  { id: "tri", icon: "📚", name: "Trí tuệ", how: "Đọc sách ở tủ sách cộng đồng, trực đêm, làm văn thư", perks: { 2: "Nhận ra những lời rủ rê lừa đảo", 3: "Đủ sức làm văn thư phường", 4: "Học nhanh: kỹ năng khác lên nhanh hơn", 5: "Hiểu biết rộng" } },
  { id: "giao", icon: "💬", name: "Giao tiếp", how: "Trò chuyện, chỉ đường, bán hàng, phỏng vấn", perks: { 2: "Phỏng vấn dễ đậu hơn", 3: "Đủ sức làm hướng dẫn viên", 4: "Ai cũng quý: thân thiết nhanh hơn", 5: "Ăn nói có duyên" } });
const XP_LV = [0, 30, 90, 200, 380];
function skillLv(id) { const xp = S.skills[id] || 0; let lv = 0; for (const t of XP_LV) if (xp >= t) lv++; return lv; }
function addXp(id, v) {
  const before = skillLv(id);
  S.skills[id] = (S.skills[id] || 0) + v;
  const after = skillLv(id);
  if (after > before) {
    const sk = SKILLS.find((s) => s.id === id);
    SFX.play("combo");
    toast(`⬆️ ${sk.icon} ${sk.name} lên cấp ${after}`, sk.perks[after], "#2fa36b");
    if (G.bag) renderBag();
  }
}
const canSwim = () => skillLv("song") >= 2;
const dmgMul = () => 1 - 0.07 * (skillLv("sinh") - 1);

/* ---------------- relationships ---------------- */
const NPCINFO = {
  lan: {
    icon: "🛒", short: "Cô Lan", likes: ["dua", "hoadai"],
    services: () => [{ label: "🛒 Mua đồ", sub: "Có cần câu 🎣, áo mưa ☔", fn: shopMenu }, ...fuelOption(),
      S.bike.own ? { label: "📦 Nhận đơn giao hàng (xe đạp)", sub: S.deliver.on ? `Đang giao tới ${S.deliver.name}` : !open(7, 19) ? "Nhận đơn 7:00–19:00" : "Giao nhanh có thưởng · tối đa 6 đơn/ngày", disabled: S.deliver.on || !open(7, 19), fn: deliverOffer }
        : { label: "📦 Giao hàng (cần 🚲 xe đạp)", sub: "Mua xe đạp cũ của chú Tư trước", disabled: true }],
  },
  nam: { icon: "🍜", short: "Dì Năm", likes: ["hoadai", "dua"], services: () => [{ label: "🍜 Ăn uống / làm phụ quán", fn: quanMenu }] },
  tu: {
    icon: "♻️", short: "Chú Tư", likes: ["nuoc", "banhmi"],
    services: () => [{ label: "♻️ Bán ve chai, đặc sản", fn: vuaMenu },
      ...(S.bike.own && !S.bike.motor ? [{ label: "🛵 Hỏi mua xe máy cũ", sub: `${money(svc("tu", 2500000))} · cần CCCD`, fn: motorMenu }] : []),
      ...(S.quests.tu1?.st === "done" && !S.bike.own ? [{ label: `🚲 Mua xe đạp cũ — ${money(svc("tu", 300000))}`, sub: "Chú Tư tự sửa lại, chạy êm ru", disabled: S.money < svc("tu", 300000), fn: buyBike }] : [])],
  },
  sau: { icon: "🏠", short: "Bà Sáu", likes: ["banhmi", "hoa"], services: () => [{ label: "🛏️ Thuê phòng", fn: troMenu }] },
  hoa: { icon: "🏥", short: "Y tá Hoa", likes: ["hoa", "hoadai"], services: () => [{ label: "🩺 Khám bệnh", fn: yteMenu }] },
  su: { icon: "🧘", short: "Sư thầy", likes: ["nhang", "hoa"], services: () => [{ label: "🧠 Nghe thầy đố về văn hóa xứ Trầm", sub: S.quiz.day === S.day && S.quiz.n >= 3 ? "Hôm nay đố đủ 3 câu rồi" : "3 câu mỗi ngày · đúng cả 3 được Bình an", fn: quizMenu }] },
  ba: {
    icon: "🎣", short: "Chú Ba", likes: ["nuoc", "banhmi"],
    services: () => [
      ...(S.quests.nam2?.st === "active" && inv.count("ca") < 3 ? [{ label: "🐟 Xin cá tươi cho Dì Năm", sub: "Chú Ba gửi 3 con", disabled: inv.full("ca"), fn: () => { inv.add("ca", 3); SFX.play("pickup"); banner("🐟 Chú Ba: \"Đem về cho bả nấu nồi nước lèo cho ngọt nghen!\"", "good"); } }] : []),
      NPC.ba.slot === "shore" ? { label: "🌅 Phụ chú Ba kéo lưới rùng", sub: S.jobs.netDay === S.day ? "Hôm nay kéo xong rồi" : "~60–110k + cá · tốn sức", disabled: S.jobs.netDay === S.day || S.energy < 20, fn: netJob }
        : { label: "🌅 Kéo lưới rùng (chỉ 4:00–9:00 sáng)", sub: "Sáng sớm ra bờ biển tìm chú Ba", disabled: true },
      ...(fishCount() ? [{ label: `🐟 Bán cá (${fishCount()} con) — ${money(fishValue())}`, fn: sellFish }] : []),
      ...(inv.count("ochuong") && S.quests.ba2?.st !== "active" ? [{ label: `🐌 Bán ốc hương (${inv.count("ochuong")}) — ${money(sellPrice("ochuong"))}/con`, fn: () => { const n = inv.count("ochuong"), v = n * sellPrice("ochuong"); inv.take("ochuong", n); change("money", v); S.stats.earned += v; addXp("buon", v / 5000); SFX.play("coin"); save(); } }] : []),
    ],
  },
};
const LINES = {
  lan: [["Con mới tới Nha Trang hả? Cần gì cứ ghé cô nghen.", "Trưa nắng nhớ mua chai nước mang theo, say nắng là mệt lắm.", "Sáng sớm chợ Đầm đông lắm, hàng của cô lấy ở đó về."],
    ["Con dạo này siêng quá, cô bớt cho con chút đỉnh nè.", "Rảnh thì ghé cô uống ly trà nghen con.", "Nhìn con làm lụng, cô nhớ hồi cô mới lên phố bán hàng."]],
  nam: [["Bún chả cá phải có chả chiên với chả hấp, nước dùng nấu từ xương cá mới ngọt.", "Sáng nào quán cũng đông, con muốn phụ thì nói dì.", "Ăn bún nhớ thêm chút ớt xanh với chanh mới đúng vị."],
    ["Con bưng bê lanh lẹ ghê, khách khen hoài.", "Mai mốt con mở quán, dì qua ủng hộ liền!", "Bí quyết là cá phải tươi, xương phải hầm đủ lâu."]],
  tu: [["Ve chai đâu đem lại chú cân cho, giá công bằng.", "Lon nhôm giá cao hơn chai nhựa đó nghe.", "Khách du lịch xả rác bãi biển nhiều, lượm giùm là có tiền mà biển cũng sạch."],
    ["Thằng nhỏ này chịu khó, chú quý!", "Xe đạp chú sửa chạy êm ru, đi đâu cũng lẹ.", "Hồi trước chú cũng đi lượm ve chai như con vậy đó."]],
  sau: [["Phòng sạch sẽ, có quạt, giá phải chăng nghen con.", "Ngủ ghế đá ngoài biển coi chừng bị móc túi đó.", "Con mèo Mướp nhà bà ham chơi lắm, đi hoài à."],
    ["Con ở đây lâu rồi, bà coi như con cháu trong nhà.", "Tối nay trời mát, ngủ ngon nghen con.", "Có gì khó khăn cứ nói bà nghe."]],
  hoa: [["Bị sứa đốt thì thoa dầu gió, đừng gãi nghen.", "Rắn cắn thì phải uống thuốc giải độc liền, đừng để lâu.", "Trưa nắng gắt nhớ tìm bóng mát và uống đủ nước."],
    ["Dạo này bạn khỏe hơn nhiều rồi đó.", "Sáng sớm đi bộ dọc biển tốt cho sức khỏe lắm.", "Mình hay đi hái lá thuốc trong rừng, mà giờ bận quá."]],
  su: [BARKS.su, ["Con có lòng thì việc gì cũng thành.", "Tiếng chuông chùa chiều nay nghe thanh tịnh quá.", "Làm việc thiện không cần ai biết, lòng mình biết là đủ."]],
  ba: [BARKS.ba, ["Biển cho mình cái ăn, mình phải giữ biển sạch.", "Ngoài Hòn Mực có lăng Ông, dân chài tụi chú hay ra thắp nhang cầu bình an.", "Con bơi giỏi rồi đó, mai mốt theo chú ra khơi!"]],
};
const rel = (id) => (S.rel[id] ||= { aff: 0, chat: -1, gift: -1 });
const TIERS = [[70, "Như người nhà"], [40, "Thân thiết"], [15, "Quen biết"], [0, "Người lạ"]];
const tierName = (a) => TIERS.find(([t]) => a >= t)[1];
const affDisc = (id) => { const a = rel(id).aff; return a >= 70 ? 0.15 : a >= 40 ? 0.1 : a >= 15 ? 0.05 : 0; };
function addAff(id, v) {
  const r = rel(id), before = tierName(r.aff);
  r.aff = clamp(r.aff + v, 0, 100);
  floatText(`+${v} ❤ ${NPCINFO[id].short}`, "#ff9ad5");
  const after = tierName(r.aff);
  if (after !== before) toast(`🤝 ${NPCINFO[id].short}: ${after}`, `${NPCINFO[id].short} giờ coi bạn là "${after}". Được giảm ${Math.round(affDisc(id) * 100)}% khi dùng dịch vụ của họ.`, "#d96fa8");
}
/** service price after Buôn bán skill + friendship discount, rounded to 1.000đ */
const svc = (id, base) => Math.round((base * (1 - 0.04 * (skillLv("buon") - 1)) * (1 - 0.02 * (skillLv("giao") - 1)) * (1 - affDisc(id)) * (S.clean < 20 ? 1.1 : 1)) / 1000) * 1000;   // the dirty pay a little more
const price = (item) => svc("lan", ITEMS[item].price);
const sellPrice = (item) => Math.round((ITEMS[item].sell * (1 + 0.06 * (skillLv("buon") - 1)) * (1 + affDisc("tu"))) / 500) * 500;

function talkTo(id) {
  const n = NPC[id], info = NPCINFO[id], r = rel(id), h = S.min / 60;
  const greet = h < 11 ? "Chào buổi sáng!" : h < 14 ? "Trưa rồi, ăn gì chưa con?" : h < 18 ? "Chiều mát ghê ha." : "Tối rồi, đi đâu đó con?";
  const lines = LINES[id][r.aff >= 40 ? 1 : 0];
  const opts = [...info.services()];
  for (const [qid, q] of Object.entries(QUESTS)) {
    if (S.quests[qid]?.st === "active" && (q.to || q.npc) === id && q.ready()) opts.push({ label: `✅ Trả nhiệm vụ: ${q.title}`, sub: rewardText(q), fn: () => completeQuest(qid) });
  }
  const av = availableQuest(id);
  if (av) opts.push({ label: `❗ Nhiệm vụ: ${QUESTS[av].title}`, sub: QUESTS[av].desc, fn: () => offerQuest(av) });
  opts.push(...friendOptions(id));
  opts.push({ label: "💬 Trò chuyện", sub: r.chat === S.day ? "" : "+ thân thiết", fn: () => chat(id) });
  const gifts = S.inv.filter((s) => !ITEMS[s.id].key && !ITEMS[s.id].tool && s.id !== "ca");
  opts.push({ label: "🎁 Tặng quà", sub: r.gift === S.day ? "Hôm nay đã tặng rồi" : `Thích: ${info.likes.map((i) => ITEMS[i].icon).join(" ")}`, disabled: r.gift === S.day || !gifts.length, fn: () => giftMenu(id) });
  opts.push({ label: "Tạm biệt" });
  openMenu({ icon: info.icon, who: `${n.name} · ${tierName(r.aff)} ❤ ${Math.round(r.aff)}`, title: greet, text: lines[Math.floor(Math.random() * lines.length)], options: opts });
}
function chat(id) {
  const r = rel(id);
  const lines = LINES[id][r.aff >= 40 ? 1 : 0];
  if (r.chat !== S.day) { r.chat = S.day; addAff(id, S.clean < 20 ? 1 : 3); change("mood", 2); tick("chat"); addXp("giao", 2); }
  openMenu({ icon: NPCINFO[id].icon, who: NPC[id].name, title: "", text: lines[Math.floor(Math.random() * lines.length)], options: [{ label: "Dạ, cảm ơn!", fn: () => talkTo(id) }] });
}
function giftMenu(id) {
  const info = NPCINFO[id], seen = new Set();
  const opts = S.inv.filter((s) => !ITEMS[s.id].key && !ITEMS[s.id].tool && s.id !== "ca" && !seen.has(s.id) && seen.add(s.id)).map((s) => ({
    label: `${ITEMS[s.id].icon} ${ITEMS[s.id].name}${info.likes.includes(s.id) ? " ❤" : ""}`,
    fn: () => {
      inv.take(s.id); rel(id).gift = S.day; tick("gift");
      const liked = info.likes.includes(s.id);
      addAff(id, liked ? 10 : 4); SFX.play("pickup");
      openMenu({ icon: info.icon, who: NPC[id].name, title: liked ? "Ôi, đúng món tui thích!" : "Cảm ơn con nha!", text: liked ? "Con khéo quá, sao biết hay vậy. Bữa nào ghé chơi tiếp nghen!" : "Có lòng là quý rồi.", options: [{ label: "Dạ", fn: () => talkTo(id) }] });
    },
  }));
  openMenu({ icon: "🎁", who: NPC[id].name, title: "Tặng quà gì đây?", text: `${info.short} thích: ${info.likes.map((i) => `${ITEMS[i].icon} ${ITEMS[i].name}`).join(", ")}`, options: [...opts, { label: "Thôi", fn: () => talkTo(id) }] });
}

/* ---------------- quests ---------------- */
const pickRing = (cx, cz, r, n, ok) => { const out = []; for (let i = 0; i < 40 && out.length < n; i++) { const a = i * 2.39, x = cx + Math.cos(a) * r * (0.85 + (i % 3) * 0.1), z = cz + Math.sin(a) * r * (0.85 + (i % 3) * 0.1); if (ok(x, z)) out.push({ x, z }); } return out; };
const trailPts = (tr, fr, off) => fr.map((f) => { const p = tr[Math.floor((tr.length - 1) * f)]; return { x: p.x + off, z: p.z + off * 0.6 }; });
const QUESTS = {
  lan1: { npc: "lan", need: 0, icon: "📦", title: "Giao hàng cho Bà Sáu", desc: "Mang thùng mì gói 📦 tới Nhà trọ Hải Âu giao cho Bà Sáu.", to: "sau",
    canStart: () => !inv.full("thungmi"), start: () => inv.add("thungmi"), ready: () => inv.count("thungmi") > 0, finish: () => inv.take("thungmi"),
    reward: { money: 30000, aff: { lan: 12, sau: 6 }, xp: { buon: 12 } } },
  lan2: { npc: "lan", need: 20, icon: "🌼", title: "Hoa dại trên đồi", desc: "Hái 3 bông hoa dại 🌼 mọc quanh chân đồi Trại Thủy cho Cô Lan.", item: "hoadai", n: 3,
    spots: () => pickRing(P.hill.x, P.hill.z, 18, 5, (x, z) => H(x, z) > 1.5 && Math.abs(x - P.hill.x) > 4.5),
    ready: () => inv.count("hoadai") >= 3, finish: () => inv.take("hoadai", 3),
    reward: { money: 40000, items: { hoa: 2 }, aff: { lan: 12 }, xp: { buon: 5 } } },
  nam1: { npc: "nam", need: 0, icon: "🍜", title: "Phụ Dì Năm ba ca", desc: "Làm đủ 3 ca phụ quán (mỗi ca bưng ít nhất 3 món). Dì Năm sẽ truyền công thức nước dùng.",
    start: (q) => (q.base = S.stats.shifts), ready: () => S.stats.shifts - S.quests.nam1.base >= 3, prog: () => `${Math.min(3, S.stats.shifts - S.quests.nam1.base)}/3 ca`,
    reward: { items: { congthuc: 1 }, aff: { nam: 15 }, xp: { nau: 35 } } },
  nam2: { npc: "nam", need: 20, icon: "🐟", title: "Cá tươi cho nồi nước dùng", desc: "Ra bãi thuyền thúng xin chú Ba 3 con cá 🐟 rồi mang về cho Dì Năm.",
    ready: () => inv.count("ca") >= 3, finish: () => inv.take("ca", 3), prog: () => `${inv.count("ca")}/3 🐟`,
    reward: { money: 50000, aff: { nam: 12, ba: 5 }, xp: { nau: 15 } } },
  tu1: { npc: "tu", need: 0, icon: "♻️", title: "Gom 30 ve chai", desc: "Nhặt thêm 30 ve chai (chai, lon). Chú Tư sẽ bán lại cho bạn chiếc xe đạp cũ.",
    start: (q) => (q.base = S.stats.scrap), ready: () => S.stats.scrap - S.quests.tu1.base >= 30, prog: () => `${Math.min(30, S.stats.scrap - S.quests.tu1.base)}/30`,
    reward: { aff: { tu: 15 }, xp: { buon: 15 }, note: "Chú Tư đồng ý bán xe đạp cũ 🚲" } },
  sau1: { npc: "sau", need: 0, icon: "🐈", title: "Tìm mèo Mướp", desc: "Con mèo Mướp của Bà Sáu đi lạc. Nghe nói thấy nó ở ruộng bậc thang phía tây.",
    spots: () => [{ x: P.paddy.x + 6, z: P.paddy.z - 5 }], action: "cat",
    ready: () => !!S.quests.sau1.cat, finish: () => { S.quests.sau1.cat = 0; syncCat(); },
    reward: { freeNight: 1, aff: { sau: 15 }, mood: 10 } },
  hoa1: { npc: "hoa", need: 0, icon: "🌿", title: "Lá thuốc trong rừng", desc: "Qua cầu khỉ, hái 4 nắm lá thuốc 🌿 trong rừng phía bắc. Coi chừng rắn!", item: "lathuoc", n: 4,
    spots: () => [...trailPts(TRAILS[3], [0.35, 0.7, 0.95], 3.2), ...trailPts(TRAILS[6], [0.2, 0.45, 0.7], -3.2)].filter((p) => H(p.x, p.z) > 0.5),
    ready: () => inv.count("lathuoc") >= 4, finish: () => inv.take("lathuoc", 4),
    reward: { items: { bang: 2 }, aff: { hoa: 15 }, xp: { sinh: 20 } } },
  su1: { npc: "su", need: 0, icon: "🍂", title: "Quét lá sân chùa", desc: "Mượn chổi, quét 4 đống lá trên sân chùa Long Sơn.", action: "sweep",
    spots: () => [{ x: -30, z: -10 }, { x: -34, z: -8.5 }, { x: -26, z: -8.5 }, { x: -31, z: -6.5 }],
    ready: () => (S.quests.su1.got || []).length >= 4, prog: () => `${(S.quests.su1.got || []).length}/4`,
    reward: { items: { bua: 1 }, aff: { su: 15 }, mood: 15, xp: { sinh: 5 } } },
  su2: { npc: "su", need: 25, icon: "🪣", title: "Gánh nước lên chùa", desc: "Gánh 2 chuyến nước từ giếng dưới chân bậc thang lên đổ vào lu sau chánh điện. Đừng chạy nhảy kẻo đổ!",
    start: (q) => (q.trips = 0), ready: () => S.quests.su2.trips >= 2, prog: () => `${S.quests.su2.trips}/2 chuyến`,
    reward: { food: 55, aff: { su: 15 }, xp: { suc: 40 }, note: "Sư thầy mời bạn một mâm cơm chay 🍱" } },
  ba1: { npc: "ba", need: 0, icon: "🏊", title: "Học bơi với chú Ba", desc: "Lội nước ở bãi biển (nước tới ngực) đủ 40 giây để quen nước.",
    start: (q) => (q.base = S.wadeT), ready: () => S.wadeT - S.quests.ba1.base >= 40, prog: () => `${Math.min(40, Math.floor(S.wadeT - S.quests.ba1.base))}/40 giây`,
    finish: () => { if ((S.skills.song || 0) < XP_LV[1]) addXp("song", XP_LV[1] - (S.skills.song || 0)); },
    reward: { aff: { ba: 10 }, note: "Giờ bạn đã bơi được ở nước sâu! Phía đông nam ngoài khơi là Hòn Mực." } },
  ba2: { npc: "ba", need: 20, icon: "🐌", title: "Ốc hương ở Hòn Mực", desc: "Bơi ra Hòn Mực (đông nam) bắt 5 con ốc hương 🐌 đem về cho chú Ba.",
    ready: () => inv.count("ochuong") >= 5, finish: () => inv.take("ochuong", 5), prog: () => `${inv.count("ochuong")}/5 🐌`,
    reward: { money: 60000, aff: { ba: 12 }, xp: { song: 20 } } },
};
function availableQuest(id) {
  for (const [qid, q] of Object.entries(QUESTS)) {
    if (q.npc !== id) continue;
    const st = S.quests[qid];
    if (st?.st === "done") continue;
    if (st?.st === "active") return null;
    return rel(id).aff >= q.need ? qid : null;
  }
  return null;
}
function rewardText(q) {
  const r = q.reward, p = [];
  if (r.money) p.push(money(r.money));
  if (r.items) for (const [k, v] of Object.entries(r.items)) p.push(`${ITEMS[k].icon}×${v}`);
  if (r.food) p.push(`+${r.food} 🍚`);
  if (r.mood) p.push(`+${r.mood} 🙂`);
  if (r.freeNight) p.push("🎟️ 1 đêm trọ miễn phí");
  if (r.xp) for (const [k, v] of Object.entries(r.xp)) p.push(`+${v} ${SKILLS.find((s) => s.id === k).icon}`);
  return "Thưởng: " + p.join(" · ");
}
function offerQuest(qid) {
  const q = QUESTS[qid];
  openMenu({
    icon: q.icon, who: `Nhiệm vụ · ${NPCINFO[q.npc].short}`, title: q.title, text: q.desc,
    options: [
      { label: "Nhận lời", sub: rewardText(q), disabled: q.canStart && !q.canStart(), fn: () => {
        const st = (S.quests[qid] = { st: "active", got: [] });
        q.start && q.start(st);
        SFX.play("stamp"); banner(`📜 Nhận nhiệm vụ: ${q.title} · 📍 đang chỉ đường (J để đổi)`, "good", 3200);
        S.track = qid; G.guideT = 0;
        syncQuestSpawns(); save();
      } },
      { label: "Để sau", fn: () => talkTo(q.npc) },
    ],
  });
}
function completeQuest(qid) {
  const q = QUESTS[qid], r = q.reward;
  q.finish && q.finish();
  S.quests[qid] = { st: "done" };
  if (r.money) { change("money", r.money); S.stats.earned += r.money; }
  if (r.items) for (const [k, v] of Object.entries(r.items)) inv.add(k, v);
  if (r.food) change("food", r.food);
  if (r.mood) change("mood", r.mood);
  if (r.freeNight) S.freeNight = (S.freeNight || 0) + r.freeNight;
  if (r.aff) for (const [k, v] of Object.entries(r.aff)) addAff(k, v);
  if (r.xp) for (const [k, v] of Object.entries(r.xp)) addXp(k, v);
  SFX.play("win");
  if (S.track === qid) S.track = "obj";
  doneCard(`🏅 Xong nhiệm vụ: ${q.title}`, r.note || rewardText(q), activeQuests().length ? "Xem nhiệm vụ còn lại (J)" : OBJECTIVES[S.obj].text); G.guideT = 0;
  syncQuestSpawns(); save();
}
const activeQuests = () => Object.entries(QUESTS).filter(([id]) => S.quests[id]?.st === "active");

/* quest pickups / spots in the world */
const qPick = [];
const leafGeo = new THREE.ConeGeometry(0.7, 0.35, 9), leafMat = mat(0xb7782f, { roughness: 1 });
const spotCache = {};
function syncQuestSpawns() {
  for (const p of qPick) { scene.remove(p.obj); if (p.mesh) scene.remove(p.mesh); }
  qPick.length = 0;
  for (const [qid, q] of activeQuests()) {
    if (!q.spots) continue;
    const st = S.quests[qid]; st.got ||= [];
    if (q.action === "cat" && st.cat) continue;
    const spots = (spotCache[qid] ||= q.spots());
    spots.forEach((s, i) => {
      if (st.got.includes(i)) return;
      if (q.item && inv.count(q.item) + qPick.filter((p) => p.qid === qid).length >= q.n + 2) return;
      const y = ground(s.x, s.z);
      const icon = q.action === "cat" ? "🐈" : q.action === "sweep" ? "🍂" : ITEMS[q.item].icon;
      const obj = emojiSprite(icon, q.action === "cat" ? 1.1 : 0.8, false); obj.position.set(s.x, y + 0.6, s.z); scene.add(obj);
      const mesh = q.action === "sweep" ? add(scene, leafGeo, leafMat, s.x, y + 0.15, s.z) : null;
      qPick.push({ qid, i, x: s.x, z: s.z, y, obj, mesh });
    });
  }
}
function collectQuestPick(p) {
  const q = QUESTS[p.qid], st = S.quests[p.qid];
  if (q.action === "sweep") {
    const broom = new THREE.Group();
    add(broom, new THREE.CylinderGeometry(0.025, 0.025, 1.3, 5), mat(0xc9a465), 0, -0.2, 0.2).rotation.x = 0.4;
    add(broom, new THREE.ConeGeometry(0.16, 0.35, 8), mat(0xd9c27a), 0, -0.85, 0.45).rotation.x = Math.PI + 0.4;
    startAction({
      name: "sweep", dur: 2.6, snap: 10,
      onStart() { hold(rig, "R", broom); SFX.play("rustle"); },
      pose: (t) => pose({ torsoX: 0.45, torsoY: Math.sin(t * 7) * 0.35, rax: -0.7, raz: -0.3, re: -0.6, lax: -0.8, laz: 0.4, le: -0.8, lk: 0.3, rk: 0.3, lhx: -0.2, rhx: -0.2 }),
      update(t) { if (p.mesh) p.mesh.scale.setScalar(Math.max(0.05, 1 - t / 2.6)); },
      onEnd() { hold(rig, "R", null); st.got.push(p.i); addXp("suc", 2); change("mood", 2); syncQuestSpawns(); if (q.ready()) banner("🍂 Sân chùa sạch rồi! Quay lại báo Sư thầy.", "good"); save(); },
    });
    return;
  }
  if (q.item && inv.full(q.item)) { banner("🎒 Túi đầy!", "warn"); return; }
  startAction({
    name: "pick", dur: 0.9, pose: (k) => mix(STAND, POSES.crouch, Math.sin(Math.min(1, k / 0.9) * Math.PI)), snap: 14,
    events: [{ at: 0.45, fn: () => {
      st.got.push(p.i);
      if (q.action === "cat") { st.cat = 1; syncCat(); SFX.play("monkey"); banner("🐈 Bế được mèo Mướp! Đem về Nhà trọ Hải Âu cho Bà Sáu.", "good", 3000); }
      else { inv.add(q.item); SFX.play("pickup"); floatText(`+1 ${ITEMS[q.item].icon}`); if (q.item === "lathuoc") addXp("sinh", 2); }
      syncQuestSpawns(); save();
    } }],
  });
}
// carried cat
const catSprite = emojiSprite("🐈", 0.75, false);
catSprite.position.set(0.35, 1.55, 0.3);
function syncCat() { if (S.quests.sau1?.cat) player.add(catSprite); else player.remove(catSprite); }

// well + water jar for su2, shoulder pole prop
// the well stands on the lawn west of the Long Sơn gate, off Yersin and 23/10
const WELL = { x: P.hill.x - 9, z: 27 }, JAR = { x: P.hall.x - 5.5, z: P.hall.z + 3.5 };
{
  const y = H(WELL.x, WELL.z);
  add(scene, new THREE.CylinderGeometry(0.8, 0.85, 0.8, 14, 1, true), mat(0x9d9a92, { side: THREE.DoubleSide }), WELL.x, y + 0.4, WELL.z);
  add(scene, new THREE.CircleGeometry(0.78, 14).rotateX(-Math.PI / 2), mat(0x16455a, { roughness: 0.1 }), WELL.x, y + 0.2, WELL.z, { cast: false });
  for (const s of [-1, 1]) add(scene, new THREE.BoxGeometry(0.1, 1.6, 0.1), mat(0x6b4a2a), WELL.x + s * 0.85, y + 0.8, WELL.z);
  add(scene, new THREE.BoxGeometry(1.9, 0.1, 0.1), mat(0x6b4a2a), WELL.x, y + 1.6, WELL.z);
  colliders.push({ x: WELL.x, z: WELL.z, r: 0.95 });
  const jy = H(JAR.x, JAR.z);
  const jar = add(scene, new THREE.SphereGeometry(0.6, 14, 10), mat(0x8a4b2a, { roughness: 0.6 }), JAR.x, jy + 0.55, JAR.z); jar.scale.set(1, 1.15, 1);
  add(scene, new THREE.CylinderGeometry(0.35, 0.4, 0.15, 14), mat(0x7a3f22), JAR.x, jy + 1.2, JAR.z);
  colliders.push({ x: JAR.x, z: JAR.z, r: 0.7 });
}
function yokeProp() {
  const g = new THREE.Group(), wood = mat(0xb08a52), bucket = mat(0x6b5a45);
  add(g, new THREE.CylinderGeometry(0.035, 0.035, 1.8, 6), wood, 0, 0, 0).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.55, 3), mat(0x444444), 0, -0.28, s * 0.82, { cast: false });
    add(g, new THREE.CylinderGeometry(0.2, 0.17, 0.32, 10), bucket, 0, -0.68, s * 0.82);
    add(g, new THREE.CircleGeometry(0.19, 10).rotateX(-Math.PI / 2), mat(0x4aa3c9), 0, -0.53, s * 0.82, { cast: false });
  }
  return g;
}
const yoke = yokeProp();
function setYoke(on, spilled) {
  G.yoke = on;
  if (on) { yoke.position.set(0.3, 0.74, 0); rig.torso.add(yoke); }
  else rig.torso.remove(yoke);
  if (spilled) { SFX.play("splash"); banner("💦 Nước đổ hết rồi! Quay lại giếng gánh lại.", "warn", 2400); }
}

/* ---------------- offshore islet: Lăng Ông, ốc hương ---------------- */
const SHRINE = { x: P.islet.x, z: P.islet.z - 0.5 };
{
  // Lăng Ông Nam Hải: a little whale-god shrine — stone base, ochre walls, red columns, curved tile roof with
  // dragons, round windows, festival flags (cờ ngũ sắc) and two lanterns. The urn stays where the incense goes.
  const y = H(SHRINE.x, SHRINE.z), g = new THREE.Group(), B = A.builder();
  const stone = A.M.flat(0xbdb5a4), ochre = A.M.wall(0xf0cf72), red = A.M.flat(0xa3241a), gold = A.M.flat(0xd9a93a, { metalness: 0.5, roughness: 0.4 });
  B.box(stone, 3.8, 0.25, 3.4, 0, 0.12, 0); B.box(stone, 3.4, 0.22, 3.0, 0, 0.36, -0.1);
  B.box(stone, 1.6, 0.18, 0.5, 0, 0.09, 1.9);                                   // front step
  B.box(ochre, 2.4, 1.7, 1.7, 0, 1.32, -0.45);
  for (const sx of [-1, 1]) {
    B.cyl(red, 0.11, 0.12, 1.75, sx * 1.15, 1.35, 0.75, 8); B.box(stone, 0.3, 0.12, 0.3, sx * 1.15, 0.53, 0.75); B.box(gold, 0.26, 0.1, 0.26, sx * 1.15, 2.2, 0.75);
    B.cyl(A.M.flat(0x3a2a1e), 0.3, 0.3, 0.06, sx * 1.21, 1.4, -0.45, 14, 0, Math.PI / 2);
    B.geo(gold, new THREE.TorusGeometry(0.33, 0.05, 6, 16).rotateY(Math.PI / 2).translate(sx * 1.23, 1.4, -0.45));
  }
  B.box(red, 2.6, 0.2, 0.22, 0, 2.2, 0.75);
  B.box(red, 0.9, 1.25, 0.06, 0, 1.1, 0.42); B.box(gold, 1.05, 0.08, 0.08, 0, 1.75, 0.44);
  for (const sd of [-1, 1]) B.box(gold, 0.07, 1.25, 0.08, sd * 0.5, 1.1, 0.44);
  A.pagodaRoof(B, 3.0, 2.9, 1.05, 2.25, { z: -0.1, over: 0.55, lift: 0.45, dragons: true });
  // flag poles with five-colour festival flags behind the shrine
  const poleM = A.M.flat(0xe8e4da);
  for (const sx of [-1, 1]) B.cyl(poleM, 0.04, 0.06, 4.2, sx * 1.9, 2.1, -1.6, 6);
  B.build(g);
  W.sign(g, "LĂNG ÔNG NAM HẢI", 0, 2.0, 0.88, 1.5, 0.3, "#8a1f1a", "#ffd76a");
  const fl = [0xd8342c, 0xf2c12e, 0x2f8f4e, 0x2f6fd0, 0xf4efe4];
  const pts = []; for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(new THREE.Vector3(-1.9 + 3.8 * t, 4.0 - Math.sin(Math.PI * t) * 0.6, -1.6)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.012, 3), mat(0x333333)));
  for (let k = 1; k < 10; k++) { const p = pts[k]; const f = add(g, new THREE.PlaneGeometry(0.28, 0.4), mat(fl[k % 5], { side: THREE.DoubleSide }), p.x, p.y - 0.22, p.z, { cast: false }); f.rotation.y = 0.2; }
  for (const sx of [-1, 1]) add(g, new THREE.SphereGeometry(0.15, 10, 8), W.NIGHTLIGHTS.lantern, sx * 1.0, 1.72, 0.9).scale.y = 1.3;
  add(g, new THREE.CylinderGeometry(0.25, 0.2, 0.35, 10), mat(0x8a6a2a, { metalness: 0.5 }), 0, 0.5, 1.1);
  g.position.set(SHRINE.x, y, SHRINE.z); scene.add(g);
  colliders.push({ x: SHRINE.x, z: SHRINE.z - 0.3, r: 1.4 });
  for (const sx of [-1, 1]) colliders.push({ x: SHRINE.x + sx * 1.15, z: SHRINE.z + 0.75, r: 0.2 }, { x: SHRINE.x + sx * 1.9, z: SHRINE.z - 1.6, r: 0.15 });
}
const OC_SPOTS = Array.from({ length: 6 }, (_, i) => { const a = i * 1.047 + 0.3; return { x: P.islet.x + Math.cos(a) * 8.2, z: P.islet.z + Math.sin(a) * 8.2 }; });
const ocMeshes = OC_SPOTS.map((s) => { const m = add(scene, new THREE.ConeGeometry(0.1, 0.26, 7), mat(0xe8c9a0, { roughness: 0.5 }), s.x, ground(s.x, s.z) + 0.08, s.z); m.rotation.z = 1.3; return m; });
function syncOc() {
  if (S.oc.day !== S.day) S.oc = { day: S.day, got: [] };
  ocMeshes.forEach((m, i) => (m.visible = !S.oc.got.includes(i)));
}
function pickOc(i) {
  if (inv.full("ochuong")) { banner("🎒 Túi đầy!", "warn"); return; }
  startAction({ name: "pick", dur: 0.9, pose: (k) => mix(STAND, POSES.crouch, Math.sin(Math.min(1, k / 0.9) * Math.PI)), snap: 14,
    events: [{ at: 0.45, fn: () => { S.oc.got.push(i); syncOc(); inv.add("ochuong"); addXp("song", 2); SFX.play("pickup"); floatText("+1 🐌"); } }] });
}
function doShrine() {
  if (!inv.count("nhang")) { banner("Cần 🪔 bó nhang — mua ở Tạp hóa Cô Lan trước khi ra đảo", "warn"); return; }
  inv.take("nhang");
  const sticks = PROPS.incense();
  startAction({
    // stand on the lower stone tier right in front of the urn (it is 0.25 m above the shrine's base), camera in front
    name: "shrine", dur: 6, cam: { yaw: 2.35, dist: 4.6, h: 1.5 },
    spot: { x: SHRINE.x, z: SHRINE.z + 1.58, y: H(SHRINE.x, SHRINE.z) + 0.25, rot: Math.PI },
    onStart() { hold(rig, "R", sticks); SFX.play("bell"); },
    pose: (t) => pose({ ...POSES.incense, torsoX: bowCycle(t, 0.8, 1.4, 0.5), headX: bowCycle(t, 0.8, 1.4, 0.25) }),
    onEnd() {
      hold(rig, "R", null); change("mood", 15); addXp("song", 10);
      if (!S.stamps.langong) toast("🐋 Lăng Ông", "Ngư dân miền Trung thờ cá Ông (cá voi) như vị thần cứu người gặp nạn trên biển. Mỗi năm có lễ Cầu Ngư rất lớn.", "#0b6e8a");
      stamp("langong"); save();
    },
  });
}

/* ---------------- NPC schedules ---------------- */
const benchSeat = (b) => ({ x: b.x + Math.sin(b.rot) * 0.12, z: b.z + Math.cos(b.rot) * 0.12, y: b.y - 0.52, rot: b.rot, idle: "bench" });
const stoolSeat = (s) => ({ x: s.x, z: s.z, y: s.y, rot: s.rot, idle: "sit" });
const shoreBa = coastPoint(123, 3.5);
const SCHED = {
  lan: { slots: [[6, 22, "post"]], home: { x: P.taphoa.x, z: P.taphoa.z - 1 } },
  nam: { slots: [[5.5, 21.5, "post"]], home: { x: W.QUAN.owner.x, z: W.QUAN.owner.z - 2.5 } },
  tu: { slots: [[7, 18, "post"], [18.25, 20.5, "quan0"]], home: { x: P.vua.x - 2, z: P.vua.z - 2 } },
  sau: { slots: [[0, 24, "post"]], home: null },
  hoa: { slots: [[7, 19, "post"], [19.25, 21, "bench"]], home: { x: P.yte.x, z: P.yte.z } },
  su: { slots: [[5, 18, "post"], [18, 19.5, "chant"]], home: { x: P.hall.x, z: P.hall.z } },
  ba: { slots: [[4, 9, "shore"], [9, 16, "post"], [16.25, 19, "quan1"]], home: { x: P.fishing.x, z: P.fishing.z } },
};
function slotPos(id, key) {
  const n = NPC[id];
  if (key === "post") return { ...n.post };
  if (key === "quan0") return stoolSeat(W.QUAN.tables[3].seats[0]);
  if (key === "quan1") return stoolSeat(W.QUAN.tables[3].seats[1]);
  if (key === "bench") return benchSeat(W.benches.filter((b) => b.tag === "plaza")[1] || W.benches[0]);
  if (key === "chant") return { x: P.buddha.x + 3, z: P.prayMat.z - 0.3, y: 14, rot: Math.PI, idle: "kneel" };
  if (key === "shore") return { x: shoreBa.x, z: shoreBa.z, rot: Math.atan2(-shoreBa.x, -shoreBa.z) + Math.PI, idle: "stand" };
  const h = SCHED[id].home; return { x: h.x, z: h.z, rot: 0, idle: "stand", hidden: true };
}
function slotFor(id) { const h = S.min / 60; for (const [a, b, k] of SCHED[id].slots) if (h >= a && h < b) return k; return "home"; }
function placeNPC(n, g) {
  Object.assign(n, { x: g.x, z: g.z, y: g.y ?? ground(g.x, g.z), rot: g.rot, idle: g.idle, hidden: !!g.hidden, moving: false });
  n.rig.root.position.set(n.x, n.y, n.z); n.rig.root.rotation.y = n.rot; n.rig.root.visible = !n.hidden;
}
function scheduleAll(snap) {
  for (const id of Object.keys(SCHED)) { const n = NPC[id], k = slotFor(id); if (snap || k !== n.slot) { n.slot = k; placeNPC(n, slotPos(id, k)); } }
}
function scheduleStep(n, dt, pp) {
  const k = slotFor(n.id);
  if (k !== n.slot) {
    n.slot = k; const g = slotPos(n.id, k); n.goal = g;
    n.wps = crossesRows(n.x, n.z, g.x, g.z) ? detour(n.x, n.z, g.x, g.z) : [];   // walk around the tube-house blocks
    if (Math.hypot(pp.x - n.x, pp.z - n.z) > 45 && Math.hypot(pp.x - g.x, pp.z - g.z) > 45) placeNPC(n, g);
    else { n.moving = true; n.hidden = false; n.rig.root.visible = true; n.y = ground(n.x, n.z); }
  }
  if (n.moving) {
    if (n.wps && n.wps.length && Math.hypot(n.wps[0].x - n.x, n.wps[0].z - n.z) < 0.4) n.wps.shift();
    const wp = n.wps && n.wps.length ? n.wps[0] : null;
    const g = wp || n.goal, dx = g.x - n.x, dz = g.z - n.z, d = Math.hypot(dx, dz);
    if (!wp && d < 0.15) { placeNPC(n, g); return; }
    const s = Math.min(d, 2.6 * dt); n.x += (dx / d) * s; n.z += (dz / d) * s;
    n.y = d < 1 && g.y !== undefined ? lerp(ground(n.x, n.z), g.y, 1 - d) : ground(n.x, n.z);
    n.rig.root.position.set(n.x, n.y, n.z);
    n.rig.root.rotation.y = angleLerp(n.rig.root.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 8));
  }
}
function updateNPC(n, dt, t, frozen, pp) {
  const r = n.rig;
  if (n.id && !frozen) scheduleStep(n, dt, pp);
  if (n.hidden) return;
  if (n.moving) { applyPose(r, walkPose(t * 6 + n.ph, 1, false), Math.min(1, dt * 10)); return; }
  const d = Math.hypot(pp.x - n.x, pp.z - n.z);
  const look = d < 7 ? clamp(angleLerp(0, Math.atan2(pp.x - n.x, pp.z - n.z) - n.rot, 1), -1, 1) : 0;
  let p = pose({ torsoX: Math.sin(t * 1.6 + n.ph) * 0.02, headY: look });
  if (n.idle === "sitGround") p = { ...POSES.sitBench, hipsDrop: 0.75, lax: -0.9, rax: -0.9, le: -0.8 - Math.sin(t * 3) * 0.3, re: -0.8 + Math.sin(t * 3) * 0.3, torsoX: 0.3, headY: look };
  if (n.idle === "photo") p = pose({ rax: -1.5, re: -1.3, lax: -1.4, le: -1.4, laz: 0.3, raz: -0.3, headX: 0.05 });
  if (n.idle === "sit") { const c = Math.max(0, Math.sin(t * 3 + n.ph)); p = { ...POSES.sitStool, rax: -0.75 - c * 0.6, re: -1.2 - c * 0.5, torsoX: 0.15, headY: look * 0.5 }; }
  if (n.idle === "bench") p = { ...POSES.sitBench, headY: look * 0.6 + Math.sin(t * 0.3) * 0.3 };
  if (n.idle === "kneel") p = { ...POSES.kneel, ...POSES.prayHands, torsoX: bowCycle(t, 0, 3, 0.9) };
  if (n.idle === "fan") {   // fanning herself with a paper fan, a slow look around
    const f = Math.sin(t * 9 + n.ph); p = pose({ rax: -1.25 + f * 0.08, raz: -0.25, re: -1.55 + f * 0.25, lax: -0.35, le: -1.1, laz: 0.25, headY: look || Math.sin(t * 0.4 + n.ph) * 0.4, headX: -0.05 });
    if (!n.fan) { n.fan = PROPS.fan(); hold(r, "R", n.fan); } }
  else if (n.fan) { hold(r, "R", null); n.fan = null; }
  if (n.idle === "call") {   // calling out to passers-by: a wave and a lean every few seconds
    const c = (t * 0.35 + n.ph) % 1, k = c < 0.3 ? Math.sin((c / 0.3) * Math.PI) : 0;
    p = pose({ rax: -0.4 - k * 2.2, raz: -0.2 - k * 0.3, re: -0.3 - k * 0.5 + Math.sin(t * 14) * k * 0.35, lax: -0.6, le: -1.5, laz: 0.3, torsoX: -k * 0.08, headY: look || Math.sin(t * 0.5 + n.ph) * 0.5, headX: -k * 0.12 });
  }
  if (n.idle === "chat") {   // talking with hands, nodding, now and then a laugh
    const a = Math.sin(t * 2.2 + n.ph), b = Math.sin(t * 3.1 + n.ph * 2), laugh = Math.max(0, Math.sin(t * 0.7 + n.ph) - 0.85) * 6;
    p = pose({ rax: -0.6 - Math.max(0, a) * 0.6, re: -1.1 - a * 0.3, raz: -0.15, lax: -0.35 - Math.max(0, -b) * 0.4, le: -0.9, laz: 0.15, headX: Math.sin(t * 4 + n.ph) * 0.06 - laugh * 0.12, torsoX: laugh * 0.05, headY: Math.sin(t * 0.6 + n.ph) * 0.15 });
  }
  if (n.idle === "play") {   // kids: hop, spin, arms up
    const c = (t * 1.3 + n.ph) % 2, hop = Math.max(0, Math.sin(t * 7 + n.ph)) * (c < 1 ? 1 : 0.2);
    p = pose({ bodyY: hop * 0.22, rax: -2.6 * (c < 1 ? 1 : 0.3), lax: -2.6 * (c < 1 ? 1 : 0.3), re: -0.2, le: -0.2, lk: hop * 0.6, rk: hop * 0.6, headX: -0.1 });
    r.root.rotation.y = n.rot + Math.sin(t * 0.8 + n.ph) * 0.8;
  }
  if (n.idle === "cane") p = pose({ rax: -0.25, raz: 0.18, re: -0.35, lax: 0.15, laz: 0.1, le: -0.5, headY: look || Math.sin(t * 0.3 + n.ph) * 0.5 });
  if (n.idle === "pull") { const k = Math.max(0, Math.sin(t * 2.6)); p = pose({ hipsDrop: 0.12, lhx: -0.55, lk: 0.7, rhx: 0.35, rk: 0.25, torsoX: -0.12 - k * 0.35, lax: -1.35 + k * 0.5, rax: -1.3 + k * 0.5, le: -0.25, re: -0.25 }); }
  applyPose(r, p, Math.min(1, dt * 6));
}
// quest markers over heads
for (const [id, n] of Object.entries(NPC)) {
  n.id = id; n.post = { x: n.x, z: n.z, y: n.y, rot: n.rot, idle: n.idle };
  n.mark = emojiSprite("", 0.9, false); n.mark.position.y = 3.35; n.rig.root.add(n.mark);
}
function updateMarks() {
  for (const [id, n] of Object.entries(NPC)) {
    const turnIn = Object.entries(QUESTS).some(([qid, q]) => S.quests[qid]?.st === "active" && (q.to || q.npc) === id && q.ready());
    n.mark.userData.set(turnIn ? "✅" : availableQuest(id) ? "❗" : "");
  }
}

/* ============================================================
   GUIDANCE: where to go next, how to do it, a quest journal, first-time tips
   ============================================================ */
const npcAt = (id) => { const n = NPC[id]; return n && !n.hidden ? { x: n.x, z: n.z, name: NPCINFO[id]?.short } : null; };
const nearestOf = (list, ok = () => true) => { const p = player.position; let b = null, bd = 1e9; for (const t of list) { if (!ok(t)) continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; b = t; } } return b; };
const nearTrash = () => { const t = nearestOf(trash); return t && { x: t.x, z: t.z, name: "Ve chai gần nhất" }; };
const needNhang = (then) => (inv.count("nhang") ? then : { ...npcAt("lan"), name: "Tạp hóa Cô Lan (mua 🪔 nhang)" });
// per main objective: how to do it (shown under the objective and in the journal) and where it happens
const OBJ_GUIDE = [
  { how: "Đi dọc bãi biển. Đến gần chai/lon có vòng sáng rồi bấm E để nhặt.", at: () => nearTrash() },
  { how: "Mang ve chai tới Vựa ve chai, nói chuyện với chú Tư (E) và chọn Bán.", at: () => ({ ...npcAt("tu"), name: "Vựa chú Tư" }) },
  { how: "Tới quán bún Dì Năm, đến chỗ bàn ghế đỏ xanh và bấm E để gọi một tô.", at: () => ({ ...npcAt("nam"), name: "Quán Dì Năm" }) },
  { how: "Nói chuyện với Dì Năm, chọn Phụ quán. Lấy đúng món khách gọi ở quầy rồi bưng ra bàn.", at: () => ({ ...npcAt("nam"), name: "Dì Năm" }) },
  { how: "Mua 🪔 nhang ở Tạp hóa Cô Lan, rồi leo bậc thang chùa Long Sơn tới lư hương lớn và bấm E.", at: () => needNhang({ x: P.burner.x, z: P.burner.z, name: "Lư hương chùa Long Sơn" }) },
  { how: "Từ sân chùa đi tiếp lên đỉnh đồi. Đứng trên chiếu đỏ trước tượng Phật và bấm E.", at: () => ({ x: P.prayMat.x, z: P.prayMat.z, name: "Tượng Phật trên đồi" }) },
  { how: "Đi về phía bắc tới cây cầu khỉ bằng tre và đi qua hết cầu (đừng chạy).", at: () => ({ x: BRIDGE.a.x, z: BRIDGE.a.z, name: "Cầu khỉ" }) },
  { how: "Ra mỏm đá Hòn Chồng, tìm cửa hang có tổ yến 🪺 và bấm E.", at: () => ({ x: W.cave.x, z: W.cave.z, name: "Hang yến" }) },
  { how: "Thuê phòng ở Nhà trọ Hải Âu (gặp Bà Sáu), hoặc tối đến nằm ghế đá và bấm E.", at: () => ({ ...npcAt("sau"), name: "Nhà trọ Hải Âu" }) },
  { how: "Vòi tắm nước ngọt ở bãi biển, ngay bên trái đầu cầu tàu. 5.000đ một lần, sạch sẽ thì ai cũng dễ chịu.", at: () => ({ x: LIFE.shower.x, z: LIFE.shower.z, name: "Vòi tắm nước ngọt" }) },
  { how: "Gặp chú Ba ở bãi thuyền thúng, nhận việc Học bơi rồi lội nước ven bờ.", at: () => ({ ...npcAt("ba"), name: "Chú Ba" }) },
  { how: "Mua 🍌 chuối ở tạp hóa, đi tới bìa rừng phía bắc, lại gần chú khỉ và bấm E để cho ăn.", at: () => (inv.count("chuoi") ? { x: MK.x ?? MONKEY_HOME.x, z: MK.z ?? MONKEY_HOME.z, name: "Chú khỉ" } : { ...npcAt("lan"), name: "Tạp hóa (mua 🍌)" }) },
  { how: "Nói chuyện với chú Tư, nhận việc gom ve chai; đủ số ve chai thì chú bán lại xe đạp.", at: () => ({ ...npcAt("tu"), name: "Chú Tư" }) },
  { how: "Cần biết bơi (kỹ năng Sông nước cấp 2). Mang 🪔 nhang, bơi ra đảo nhỏ Hòn Mực rồi thắp nhang ở Lăng Ông.", at: () => needNhang({ x: SHRINE.x, z: SHRINE.z + 2, name: "Lăng Ông · Hòn Mực" }) },
  { how: "Kiếm tiền: phụ quán, bán ve chai, làm việc vặt trên bảng 📋 ở quảng trường.", at: () => ({ x: BOARD.x, z: BOARD.z, name: "Bảng việc vặt" }) },
  { how: "Tới UBND phường trong giờ hành chính (7:30–11:30, 13:30–17:00, nghỉ Chủ nhật). Tắm rửa trước để chụp ảnh thẻ.", at: () => ({ x: LIFE.office.x, z: LIFE.office.z, name: "UBND phường" }) },
  { how: "Sạp quần áo ở đầu phố quảng trường. Áo thun trắng 60.000đ là đủ đi xin việc chân tay.", at: () => ({ x: LIFE.stall.x, z: LIFE.stall.z, name: "Sạp quần áo" }) },
  { how: "Xem bảng tuyển dụng cạnh cửa UBND, nộp hồ sơ rồi tới chỗ làm đúng giờ để phỏng vấn. Bốc vác ở cầu cảng không cần giấy tờ.", at: () => (S.job ? { ...JOBS[S.job.id].at(), name: JOBS[S.job.id].where } : { ...LIFE.office.board, name: "Bảng tuyển dụng" }) },
  { how: "Ngân hàng ở phố phía đông, gần nhà bán. Gửi tiền thì khỏi lo bị móc túi, mỗi Thứ hai còn được cộng lãi.", at: () => ({ x: LIFE.bank.x, z: LIFE.bank.z, name: "Ngân hàng" }) },
  { how: "Kéo lưới với chú Ba (4–9h sáng), hái dừa bán ở xe dừa 🥥, câu cá ở cầu cảng, hoặc giao hàng cho Cô Lan.", at: () => (S.min / 60 < 9 && S.min / 60 >= 4 ? { ...npcAt("ba"), name: "Kéo lưới · chú Ba" } : { x: CART.x, z: CART.z, name: "Xe dừa" }) },
  { how: "Cần 📜 công thức (nhiệm vụ của Dì Năm) và 1.500.000đ. Tới mặt bằng 🏪 cạnh nhà trọ và bấm E.", at: () => ({ x: LOT.x, z: LOT.z, name: "Mặt bằng cho thuê" }) },
  { how: "Bấm E ở quầy để mở quán, nấu theo từng bước rồi mang món ra cho khách.", at: () => ({ x: LOT.x, z: LOT.z, name: "Quán của bạn" }) },
  { how: "Bán ngon, đúng món để tăng ⭐ danh tiếng tới 15, rồi thuê Bé Tí ở quán.", at: () => ({ x: LOT.x, z: LOT.z, name: "Quán của bạn" }) },
  { how: "Để dành 3.000.000đ rồi tới căn nhà bán 🏚️ phía đông nhà trọ.", at: () => ({ x: HOUSE.x, z: HOUSE.z, name: "Nhà bán" }) },
  { how: "Cần CCCD và 2.500.000đ (rút ở ngân hàng nếu đã gửi). Nói chuyện với chú Tư ở vựa ve chai.", at: () => ({ ...npcAt("tu"), name: "Vựa chú Tư" }) },
  { how: "Bạn đã hoàn thành chương 1! Tiếp tục làm việc, trang trí nhà, sưu tập huy hiệu.", at: () => null },
];
// side quests whose next step is not their giver
const QUEST_WHERE = {
  nam2: () => (inv.count("ca") >= 3 ? null : { ...npcAt("ba"), name: "Chú Ba (xin cá)" }),
  tu1: () => nearTrash(),
  su2: () => (G.yoke ? { x: JAR.x, z: JAR.z, name: "Lu nước sau chánh điện" } : { x: WELL.x, z: WELL.z, name: "Giếng dưới chân bậc thang" }),
  ba1: () => ({ ...npcAt("ba"), name: "Bãi thuyền thúng (lội nước)" }),
  ba2: () => { syncOc(); const s = nearestOf(OC_SPOTS.map((p, i) => ({ ...p, i })), (p) => !S.oc.got.includes(p.i)); return s && { x: s.x, z: s.z, name: "Ốc hương · Hòn Mực" }; },
};
function questTarget(qid) {
  const q = QUESTS[qid];
  if (q.ready()) { const who = q.to || q.npc; return { ...npcAt(who), name: `Gặp ${NPCINFO[who].short}` }; }
  if (QUEST_WHERE[qid]) { const w = QUEST_WHERE[qid](); if (w) return w; }
  const pk = nearestOf(qPick, (p) => p.qid === qid);
  if (pk) return { x: pk.x, z: pk.z, name: q.title };
  return { ...npcAt(q.npc), name: NPCINFO[q.npc].short };
}
function guideTarget() {
  const tr = S.track ?? "obj";
  if (tr !== "obj" && S.quests[tr]?.st === "active") { const t = questTarget(tr); return t && t.x != null ? { ...t, icon: QUESTS[tr].icon, kind: "q" } : null; }
  if (tr === "job") { const j = S.job && JOBS[S.job.id]; const t = !j ? { ...LIFE.office.board, name: "Bảng tuyển dụng (UBND phường)" } : { ...j.at(), name: `${j.where} · ${S.job.st === "apply" ? "phỏng vấn" : "vào ca"}` }; return { ...t, icon: "💼", kind: "q" }; }
  if (tr.startsWith?.("npc:")) { const t = npcAt(tr.slice(4)); return t && { ...t, icon: "❗", kind: "n" }; }
  const g = OBJ_GUIDE[S.obj]?.at(); return g && g.x != null ? { ...g, icon: "🎯", kind: "o" } : null;
}
function setTrack(t) { S.track = t; SFX.play("click"); G.guideT = 0; save(); }

/* the beacon: a soft column of light + a bobbing diamond over the target */
const beacon = new THREE.Group(); beacon.visible = false; scene.add(beacon);
{
  const beamTex = canvasTex(4, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.7, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,.9)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  // normal blending (additive washes out to white against a bright sky); a saturated core inside a softer sleeve
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 26, 14, 1, true).translate(0, 13, 0), new THREE.MeshBasicMaterial({ map: beamTex, color: 0xffb81c, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  const core2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 26, 8, 1, true).translate(0, 13, 0), new THREE.MeshBasicMaterial({ map: beamTex, color: 0xffe15a, transparent: true, opacity: 0.95, depthWrite: false, fog: false, toneMapped: false }));
  beam.add(core2);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: 0xffc21a, toneMapped: false }));
  gem.add(new THREE.LineSegments(new THREE.EdgesGeometry(gem.geometry), new THREE.LineBasicMaterial({ color: 0x7a4a00 })));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.7, depthWrite: false }));
  gem.position.y = 3.2; ring.position.y = 0.12;
  beacon.add(beam, gem, ring); beacon.userData = { gem, ring, noCut: true, reflect: false };
  beacon.traverse((o) => { o.userData.noCut = true; o.castShadow = false; });
}
const wpEl = $("wp"), wpIcon = $("wpIcon"), wpDist = $("wpDist"), wpArrow = $("wpArrow");
const _wp = new THREE.Vector3();
function updateGuide(dt, t) {
  G.guideT = (G.guideT || 0) - dt;
  if (G.guideT <= 0) { G.guideT = 0.4; G.target = G.started && SET.guide !== false ? guideTarget() : null; }
  const tg = G.target, show = tg && !G.act && !G.cine && !G.photo && G.started && !G.paused;
  const p = player.position, d = tg ? Math.hypot(tg.x - p.x, tg.z - p.z) : 0;
  beacon.visible = !!show && d > 3.5;
  wpEl.classList.toggle("hidden", !show || d < 3.5);
  if (!show) return;
  const gy = ground(tg.x, tg.z);
  beacon.position.set(tg.x, gy, tg.z);
  beacon.userData.gem.position.y = 3.2 + Math.sin(t * 2.4) * 0.25; beacon.userData.gem.rotation.y = t * 1.5;
  beacon.userData.ring.scale.setScalar(1 + ((t * 0.8) % 1) * 0.6); beacon.userData.ring.material.opacity = 0.7 * (1 - ((t * 0.8) % 1));
  // screen marker: on screen above the target, or pinned to the screen edge with an arrow
  _wp.set(tg.x, gy + 3.9, tg.z).project(camera);
  const W2 = innerWidth / 2, H2 = innerHeight / 2;
  let sx = _wp.x, sy = -_wp.y; const behind = _wp.z > 1;
  if (behind) { sx = -sx; sy = Math.max(1, Math.abs(sy)); }   // behind the camera: pin it to the bottom edge, on the correct side
  // keep clear of the HUD: top bar, minimap corner, hotbar at the bottom
  const mx = 0.88, top = sx < -0.3 ? -0.36 : -0.62, bot = 0.6, out = behind || Math.abs(sx) > mx || sy < top || sy > bot;
  const edge = behind || Math.abs(sx) > mx;   // only squeezed up/down: still in front, keep the label
  if (out) {
    const k = Math.min(mx / Math.max(Math.abs(sx), 1e-3), sy < 0 ? top / sy : bot / Math.max(sy, 1e-3), 1);
    sx *= k; sy *= k;
  }
  wpEl.style.transform = `translate(${(W2 + sx * W2).toFixed(0)}px, ${(H2 + sy * H2).toFixed(0)}px)`;
  wpEl.classList.toggle("edge", edge);
  wpArrow.style.transform = `rotate(${Math.atan2(sy, sx).toFixed(3)}rad)`;
  wpIcon.textContent = tg.icon; wpDist.textContent = `${tg.name ? tg.name + " · " : ""}${d < 1000 ? Math.round(d) + "m" : (d / 1000).toFixed(1) + "km"}`;
}

/* journal (J): main story, side quests, offers from NPCs, today's chores, done */
function toggleJournal(force) {
  G.journal = force ?? !G.journal;
  $("jourOv").classList.toggle("hidden", !G.journal);
  if (G.journal) { keysClear(); renderJournal(); }
  SFX.play("click");
}
function renderJournal() {
  const tr = S.track ?? "obj", n = OBJECTIVES.length - 1, cur = Math.min(S.obj, n);
  const o = OBJECTIVES[cur], gd = OBJ_GUIDE[cur];
  const trackBtn = (id, on) => `<button class="jbtn${on ? " on" : ""}" data-track="${id}">${on ? "📍 Đang chỉ đường" : "📍 Chỉ đường"}</button>`;
  const step = (i) => `<li class="${i < S.obj ? "done" : i === S.obj ? "cur" : "next"}"><i>${i < S.obj ? "✓" : i + 1}</i><span>${OBJECTIVES[i].text}</span></li>`;
  const cc = STORY[chapIdx(cur)], from = cc ? cc.from : Math.max(0, cur - 2), to = cc ? cc.to - 1 : Math.min(n, cur + 2);
  const storyHTML = `<h4>📖 Câu chuyện</h4><ol class="jstory">${STORY.map((c, k) => { const st = cur >= c.to ? "done" : cur >= c.from ? "cur" : "lock";
    return `<li class="${st}"><b>${st === "lock" ? "🔒" : c.icon}</b><div><h5>Chương ${k + 1} · ${c.title}</h5><p>${st === "done" ? c.outro : st === "cur" ? c.intro : "Hoàn thành chương trước để mở."}</p>${st === "cur" ? `<button class="jbtn" data-story="${k}">📜 Đọc lại lời mở đầu</button>` : ""}</div></li>`; }).join("")}</ol>`;
  const aq = activeQuests();
  const offers = Object.keys(NPCINFO).map((id) => [id, availableQuest(id)]).filter(([, q]) => q);
  const done = Object.entries(QUESTS).filter(([id]) => S.quests[id]?.st === "done");
  $("jourBody").innerHTML = profileHTML() + `
    <section class="jmain${tr === "obj" ? " tracked" : ""}">
      <div class="jtag">${STORY[chapIdx(cur)] ? `Chương ${chapIdx(cur) + 1}/${STORY.length} · ${STORY[chapIdx(cur)].title}` : "Câu chuyện đã trọn"} · tổng ${cur}/${n}</div>
      <div class="jbar"><i style="width:${Math.round((cur / n) * 100)}%"></i></div>
      <h3>🎯 ${o.text}${o.prog ? ` <em>${o.prog()}</em>` : ""}</h3>
      <p class="jhow">💡 ${gd.how}</p>
      ${cur < n ? trackBtn("obj", tr === "obj") : ""}
      <ol class="jsteps">${from > 0 ? `<li class="done more"><i>✓</i><span>… ${from} mục tiêu đã xong</span></li>` : ""}${Array.from({ length: to - from + 1 }, (_, k) => step(from + k)).join("")}${to < n ? `<li class="next more"><i>🔒</i><span>còn ${n - to} mục tiêu nữa</span></li>` : ""}</ol>
    </section>
    ${storyHTML}
    <h4>📜 Nhiệm vụ phụ đang làm (${aq.length})</h4>
    ${aq.length ? aq.map(([id, q]) => { const rd = q.ready(), w = questTarget(id); return `<section class="jq${tr === id ? " tracked" : ""}${rd ? " ready" : ""}">
      <div class="jq-h"><b>${q.icon}</b><div><h5>${q.title}</h5><small>Người nhờ: ${NPCINFO[q.npc].short}</small></div>${q.prog ? `<em>${q.prog()}</em>` : ""}</div>
      <p>${q.desc}</p>
      <p class="jnext">${rd ? `✅ Xong rồi! Quay về gặp <b>${NPCINFO[q.to || q.npc].short}</b> để nhận thưởng.` : `➡️ Bước tiếp theo: <b>${w?.name || NPCINFO[q.npc].short}</b>`}</p>
      <div class="jq-f"><span class="jrew">${rewardText(q).replace("Thưởng: ", "🎁 ")}</span>${trackBtn(id, tr === id)}</div></section>`; }).join("") : `<p class="muted">Chưa nhận nhiệm vụ nào. Người có dấu ❗ trên đầu đang cần bạn giúp.</p>`}
    ${offers.length ? `<h4>❗ Có người đang cần giúp</h4><div class="joffers">${offers.map(([id, qid]) => `<div class="joff"><b>${NPCINFO[id].icon}</b><span><b>${NPCINFO[id].short}</b><small>${QUESTS[qid].icon} ${QUESTS[qid].title}</small></span>${trackBtn("npc:" + id, tr === "npc:" + id)}</div>`).join("")}</div>` : ""}
    <h4>📋 Việc vặt hôm nay <small class="muted">(bảng ở quảng trường)</small></h4>
    <ul class="jchores">${dailyList().list.map((c) => `<li class="${c.have >= c.n ? "done" : ""}">${c.have >= c.n ? "✅" : CHORE[c.id].icon} ${CHORE[c.id].text}<em>${Math.min(c.have, c.n)}/${c.n} · ${money(CHORE[c.id].pay)}</em></li>`).join("")}</ul>
    ${done.length ? `<h4>🏅 Đã hoàn thành (${done.length})</h4><div class="jdone">${done.map(([, q]) => `<span>${q.icon} ${q.title}</span>`).join("")}</div>` : ""}` + lifeHTML();
  $("jourBody").querySelectorAll("[data-track]").forEach((b) => (b.onclick = () => { setTrack(b.dataset.track); renderJournal(); }));
  $("jourBody").querySelectorAll("[data-story]").forEach((b) => (b.onclick = () => { toggleJournal(false); showStory(+b.dataset.story, false); }));
}
$("jourClose").onclick = () => toggleJournal(false);

/* first-time tips: shown once each, queued, with the keys to press */
const TIPS = {
  move: { icon: "🧭", title: "Di chuyển", text: "Đi bằng <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, giữ <kbd>Shift</kbd> để chạy, <kbd>Space</kbd> để nhảy. Kéo chuột để xoay camera, lăn chuột để phóng to." },
  goal: { icon: "🎯", title: "Làm gì tiếp theo?", text: "Khung <b>Mục tiêu</b> bên trái cho biết việc cần làm và cách làm. Cột sáng vàng 📍 và mũi tên ở mép màn hình chỉ đường tới đó. Bấm <kbd>J</kbd> để mở Sổ nhiệm vụ." },
  act: { icon: "✋", title: "Tương tác", text: "Khi tới gần người hoặc đồ vật, một nút hiện lên. Bấm <kbd>E</kbd> để nói chuyện, nhặt đồ, mua bán, ngồi, ăn…" },
  needs: { icon: "❤️", title: "Giữ sức khỏe", text: "5 vòng tròn góc trái là ❤️ Sức khỏe, 🍚 No bụng, 💧 Nước, ⚡ Năng lượng, 🙂 Tâm trạng. Khi một vòng tụt thấp: ăn, uống, ngủ hoặc đi chùa." },
  hungry: { icon: "🍚", title: "Bạn đang đói", text: "Mua 🥖 bánh mì ở Tạp hóa Cô Lan hoặc ăn bún ở quán Dì Năm. Đồ ăn trong túi: bấm phím số <kbd>1</kbd>–<kbd>6</kbd> để dùng nhanh." },
  thirsty: { icon: "💧", title: "Bạn đang khát", text: "Uống chai nước trong túi (phím số), mua nước ở tạp hóa, hoặc uống nước dừa. Trời nắng gắt làm khát nhanh hơn." },
  tired: { icon: "⚡", title: "Bạn đang mệt", text: "Ngủ ở Nhà trọ Hải Âu hoặc nằm ghế đá (bấm E). Chạy nhiều tốn năng lượng hơn đi bộ." },
  danger: { icon: "⚠️", title: "Vòng đỏ là nguy hiểm", text: "Sứa 🪼, nhím biển, rắn 🐍, tổ ong 🐝 và dừa rơi đều có <b>vòng đỏ</b> dưới đất. Đi vòng qua để không mất máu. Bị thương thì mép màn hình đỏ lên theo hướng bị tấn công." },
  night: { icon: "🌙", title: "Trời tối rồi", text: "Nhiều cửa hàng đóng cửa buổi tối. Về nhà trọ ngủ để qua đêm và hồi năng lượng." },
  money: { icon: "💰", title: "Kiếm tiền", text: "Bán ve chai ở vựa chú Tư, phụ quán Dì Năm, hoặc làm việc vặt trên bảng 📋 ở quảng trường." },
  quest: { icon: "📜", title: "Đã nhận nhiệm vụ", text: "Nhiệm vụ phụ nằm trong Sổ nhiệm vụ (<kbd>J</kbd>). Bấm <b>📍 Chỉ đường</b> để cột sáng dẫn bạn tới bước tiếp theo." },
  bag: { icon: "🎒", title: "Túi đồ", text: "Bấm <kbd>Tab</kbd> để xem túi đồ, kỹ năng, bộ sưu tập. Ô 1–6 dùng nhanh bằng phím số." },
  clean: { icon: "🧼", title: "Vệ sinh và ngoại hình", text: "Vòng 🧼 là độ sạch sẽ. Bẩn thì người ta ngại tiếp, giá dịch vụ đắt hơn và dễ đau bụng. Tắm ở <b>vòi tắm nước ngọt 🚿</b> cạnh cầu tàu, thuê trọ, hoặc mua áo mới ở <b>sạp quần áo 👕</b>." },
  work: { icon: "💼", title: "Tìm việc ổn định", text: "Ở <b>UBND phường 🏛️</b> (phố phía đông) có bảng tuyển dụng. Nhiều việc cần <b>CCCD</b> (làm lại 50.000đ, chờ 2 ngày) và ngoại hình tươm tất. Đi làm đúng giờ, nghỉ 3 ca là bị đuổi." },
  rain: { icon: "🌧️", title: "Trời mưa", text: "Mắc mưa làm giảm tâm trạng và dễ ốm. Trú dưới mái hiên hoặc mặc 🧥 áo mưa (bán ở tạp hóa)." },
};
const tipQ = [];
function tip(id) {
  S.tips ||= {};
  if (S.tips[id] || tipQ.includes(id) || SET.tips === false) return;
  tipQ.push(id); if (!G.tipOn) nextTip();
}
function nextTip() {
  const id = tipQ.shift(); if (!id) { G.tipOn = false; $("tipCard").classList.remove("show"); return; }
  const t = TIPS[id]; S.tips[id] = S.day; G.tipOn = true; G.tipT = 14;
  $("tipCard").innerHTML = `<b class="ti">${t.icon}</b><div><h5>${t.title}</h5><p>${t.text}</p><div class="tip-f"><span>${tipQ.length ? `còn ${tipQ.length} mẹo` : ""}</span><button id="tipOk">Đã hiểu</button></div></div>`;
  $("tipCard").classList.add("show"); SFX.play("click");
  $("tipOk").onclick = () => nextTip();
}
function checkTips(dt) {
  if (!G.started || G.cine || menuOpen() || G.act) return;
  if (G.tipOn) { G.tipT -= dt; if (G.tipT <= 0) nextTip(); }
  const h = S.min / 60;
  if (!S.tips?.move) { tip("move"); tip("goal"); tip("act"); tip("needs"); }
  if (S.food < 35) tip("hungry");
  if (S.water < 35) tip("thirsty");
  if (S.energy < 25) tip("tired");
  if (DANGER.some((d) => d.a > 0.4)) tip("danger");
  if (h >= 18.5 || h < 4.5) tip("night");
  if (S.stats.scrap >= 2) tip("money");
  if (activeQuests().length) tip("quest");
  if (S.inv.length >= 3) tip("bag");
  if (G.raining) tip("rain");
  if (S.clean < 45) tip("clean");
  if (S.money >= 60000 || S.day >= 3) tip("work");
}

/* big "done" card with rewards and what to do next */
function doneCard(title, sub, next) {
  $("doneCard").innerHTML = `<div class="dc-t">${title}</div><div class="dc-s">${sub}</div>${next ? `<div class="dc-n">Tiếp theo ➜ <b>${next}</b></div>` : ""}`;
  $("doneCard").classList.remove("show"); void $("doneCard").offsetWidth; $("doneCard").classList.add("show");
  clearTimeout(G.dcT); G.dcT = setTimeout(() => $("doneCard").classList.remove("show"), 5200);
}
$("doneCard").onclick = () => $("doneCard").classList.remove("show");

/* ============================================================
   MAKING A LIFE: hygiene & clothes, ID papers, jobs with shifts and promotion, street survival
   (theft, illness, begging, leftovers), Trí tuệ / Giao tiếp, daily events, friends who lend, a life log
   ============================================================ */
const OUTFITS = {
  cu: { name: "Áo cũ sờn vai", icon: "👕", look: 0, price: 0, hex: 0xb8ad94, desc: "Bộ đồ bạn mặc từ quê ra." },
  thun: { name: "Áo thun trắng mới", icon: "👕", look: 15, price: 60000, hex: 0xffffff, desc: "Sạch sẽ, gọn gàng. Đủ để đi xin việc chân tay." },
  polo: { name: "Áo polo xanh", icon: "👔", look: 30, price: 150000, hex: 0x2f6fd0, desc: "Trông tươm tất. Cửa hàng, nhà trọ chịu nhận." },
  somi: { name: "Sơ mi + quần tây", icon: "👔", look: 45, price: 320000, hex: 0xf4f6fb, desc: "Lịch sự. Cần cho việc văn phòng, hướng dẫn viên." },
};
/** appearance 0..100: half from how clean you are, the rest from your clothes */
const appear = () => Math.round(S.clean * 0.4 + OUTFITS[S.outfit || "cu"].look);
const lookName = (v = appear()) => (v >= 75 ? "Lịch sự" : v >= 55 ? "Tươm tất" : v >= 35 ? "Bình thường" : v >= 20 ? "Luộm thuộm" : "Bẩn thỉu");
const workday = (d = S.day) => d % 7 !== 0;   // every 7th day is a day off (Chủ nhật)
const WEEKDAY = (d = S.day) => ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"][d % 7];
function lifeLog(icon, text) { (S.life ||= []).push({ d: S.day, t: hhmm(S.min), icon, text }); if (S.life.length > 80) S.life.shift(); }

// recolour the player's shirt to the outfit (vertex colours that are a shade of the old shirt colour)
let curShirt = 0xf4efe2;
function wearShirt(hex) {
  const from = new THREE.Color(curShirt), to = new THREE.Color(hex);
  rig.root.traverse((m) => {
    const c = m.isMesh && !m.userData.skin && m.geometry.attributes.color; if (!c) return;
    for (let i = 0; i < c.count; i++) {
      const r = c.getX(i), g = c.getY(i), b = c.getZ(i), k = r / from.r;
      if (k > 0.45 && k < 1.05 && Math.abs(g / from.g - k) < 0.03 && Math.abs(b / from.b - k) < 0.03) c.setXYZ(i, to.r * k, to.g * k, to.b * k);
    }
    c.needsUpdate = true;
  });
  curShirt = hex;
}

/* ---------- jobs ---------- */
const JOBS = {
  boc: { name: "Bốc vác cầu cảng", icon: "📦", where: "Cầu tàu", from: 5, to: 8, pay: 70000, id: false, look: 0, req: {}, xp: { suc: 10 }, cost: { energy: 30, clean: 30 },
    titles: ["Phụ bốc vác", "Bốc vác", "Tổ trưởng bốc vác", "Cai bến"], at: () => ({ x: 2.4, z: 84.2 }) },
  taphoa: { name: "Phụ bán tạp hóa", icon: "🛒", where: "Tạp hóa Cô Lan", from: 7, to: 11, pay: 100000, id: true, look: 40, req: { giao: 1 }, xp: { giao: 8, buon: 6 }, cost: { energy: 15, clean: 8 },
    titles: ["Thử việc", "Nhân viên bán hàng", "Bán hàng chính", "Quản lý cửa hàng"], at: () => ({ x: NPC.lan.post.x + 1.6, z: NPC.lan.post.z + 0.6 }) },
  tro: { name: "Trực đêm nhà trọ", icon: "🔑", where: "Nhà trọ Hải Âu", from: 20, to: 24, pay: 110000, id: true, look: 35, req: { tri: 1 }, xp: { tri: 9 }, cost: { energy: 20, clean: 5 },
    titles: ["Trực đêm thử việc", "Trực đêm", "Lễ tân", "Quản lý nhà trọ"], at: () => ({ x: NPC.sau.post.x - 1.6, z: NPC.sau.post.z + 0.4 }) },
  hdv: { name: "Hướng dẫn viên du lịch", icon: "🚩", where: "Tháp Trầm Hương", from: 8, to: 12, pay: 280000, id: true, look: 70, req: { giao: 3, tri: 2 }, xp: { giao: 12, tri: 6 }, cost: { energy: 25, clean: 12 },
    titles: ["HDV tập sự", "Hướng dẫn viên", "HDV chính", "Trưởng nhóm HDV"], at: () => ({ x: P.plaza.x + 3.2, z: P.plaza.z + 4.2 }) },
  vanthu: { name: "Văn thư phường", icon: "🗂️", where: "UBND phường", from: 13.5, to: 17, pay: 220000, id: true, look: 60, req: { tri: 3 }, xp: { tri: 12, giao: 4 }, cost: { energy: 15, clean: 4 },
    titles: ["Văn thư tập sự", "Văn thư", "Chuyên viên", "Phó văn phòng"], at: () => ({ x: LIFE.office.x + 2.6, z: LIFE.office.z - 0.4 }) },
};
const SKNAME = { suc: "💪 Sức bền", tri: "📚 Trí tuệ", giao: "💬 Giao tiếp", buon: "🗣️ Buôn bán" };
function jobCheck(id) {
  const j = JOBS[id], why = [];
  if (j.id && S.idCard?.st !== 2) why.push("cần CCCD");
  if (appear() < j.look) why.push(`ngoại hình ≥ ${j.look} (bạn ${appear()})`);
  for (const [k, v] of Object.entries(j.req)) if (skillLv(k) < v) why.push(`${SKNAME[k]} cấp ${v}`);
  return why;
}
const jobPay = () => Math.round((JOBS[S.job.id].pay * (1 + 0.25 * S.job.rank)) / 1000) * 1000;
const shiftOpen = (j) => { const h = S.min / 60; return workday() && h >= j.from - 0.5 && h < j.from + 1; };
function jobBoardMenu() {
  openMenu({
    icon: "📋", who: "UBND phường · Tin tuyển dụng", title: S.job?.st === "hired" ? `Bạn đang làm: ${JOBS[S.job.id].name}` : "Việc làm đang tuyển",
    text: () => `Ngoại hình: ${appear()} (${lookName()}) · CCCD: ${["chưa có", "đang làm", "đã có"][S.idCard?.st || 0]}. Nộp hồ sơ rồi tới nơi làm việc để phỏng vấn.`,
    options: () => [...Object.entries(JOBS).map(([id, j]) => {
      const why = jobCheck(id), cur = S.job?.id === id;
      return { label: `${j.icon} ${j.name} — ${money(j.pay)}/ca`, keep: true,
        sub: `${j.where} · ${hhmm(j.from * 60)}–${hhmm(j.to * 60)} (nghỉ Chủ nhật)${why.length ? " · ❌ " + why.join(", ") : " · ✅ đủ điều kiện"}${cur ? ` · ${S.job.st === "hired" ? "đang làm" : "đã nộp hồ sơ"}` : ""}`,
        disabled: cur || S.job?.st === "hired",
        fn: () => { S.job = { id, st: "apply", day: S.day, rank: 0, shifts: 0, miss: 0, last: -1 }; S.track = "job"; G.guideT = 0; SFX.play("stamp"); banner(`📝 Đã nộp hồ sơ: ${j.name}. Tới ${j.where} để phỏng vấn (${hhmm(j.from * 60 - 30)}–${hhmm(j.to * 60)}).`, "good", 4200); save(); } };
    }), ...(S.job?.st === "hired" ? [{ label: "🚪 Xin nghỉ việc", sub: "Nghỉ việc hiện tại để tìm việc khác", fn: () => { lifeLog("🚪", `Nghỉ việc ${JOBS[S.job.id].name}`); S.job = null; save(); } }] : []), { label: "Xong" }],
  });
}
function interview() {
  const j = JOBS[S.job.id], why = jobCheck(S.job.id);
  if (S.job.fail === S.day) { openMenu({ icon: j.icon, who: j.where, title: "Hôm nay hết lượt", text: "Quản lý: Mai em quay lại nhé.", options: [{ label: "Dạ" }] }); return; }
  const chance = why.length ? 0 : Math.min(0.95, 0.55 + 0.08 * (skillLv("giao") - 1) + (appear() - j.look) * 0.006);
  const ok = Math.random() < chance;
  addXp("giao", 4);
  if (ok) {
    S.job.st = "hired"; S.job.since = S.day; tick("hired"); lifeLog(j.icon, `Được nhận vào làm: ${j.name}`); SFX.play("win");
    doneCard(`💼 Được nhận việc!`, `${j.name} · ${money(j.pay)}/ca · ${hhmm(j.from * 60)}–${hhmm(j.to * 60)}`, `Có mặt đúng giờ từ ${WEEKDAY(S.day + 1)}. Nghỉ 3 ca là bị cho thôi việc.`);
  } else {
    S.job.fail = S.day; SFX.play("wrong");
    openMenu({ icon: j.icon, who: `${j.where} · Phỏng vấn`, title: "Chưa đạt", text: why.length ? `Quản lý: Em chưa đủ điều kiện (${why.join(", ")}).` : "Quản lý: Hôm nay anh/chị chưa thấy phù hợp lắm. Ăn mặc chỉnh tề, nói năng tự tin hơn rồi mai thử lại nhé.", options: [{ label: "Dạ, em cảm ơn" }] });
  }
  save();
}
async function doShift() {
  const j = JOBS[S.job.id], h = S.min / 60;
  if (appear() < j.look - 15) {
    openMenu({ icon: j.icon, who: j.where, title: "Không cho vào ca", text: "Quản lý: Em về tắm rửa, thay đồ cho đàng hoàng rồi hãy vào làm. Khách nhìn vào kỳ lắm!", options: [{ label: "Dạ…" }] });
    SFX.play("wrong"); return;
  }
  if (S.energy < 15) { banner("🥱 Bạn kiệt sức rồi, ăn uống nghỉ ngơi đã.", "bad", 2600); return; }
  const late = h > j.from + 0.25, mins = Math.round((j.to - Math.max(h, j.from)) * 60);
  let pay = jobPay(); if (late) pay = Math.round((pay * 0.75) / 1000) * 1000;
  SFX.play("stamp");
  if (late) banner("⏰ Bạn đi trễ, bị trừ 25% lương ca này.", "bad", 2400);
  const sc = (await jobGame(S.job.id)) ?? 0;
  pay = Math.round((pay * (0.6 + 0.6 * sc)) / 1000) * 1000;
  if (sc >= 0.5) S.job.good = (S.job.good || 0) + 1;
  await fade(`${j.icon} ${JOBS[S.job.id].titles[S.job.rank]}`, 1600, sc >= 0.8 ? "Quản lý khen bạn làm tốt!" : sc >= 0.5 ? `Hết ca ${hhmm(j.to * 60)}` : "Quản lý nhắc: ca sau phải cẩn thận hơn.");
  advanceTime(mins, false);
  change("energy", -j.cost.energy); S.clean = Math.max(0, S.clean - j.cost.clean);
  for (const [k, v] of Object.entries(j.xp)) addXp(k, v);
  change("money", pay); S.stats.earned += pay; S.job.shifts++; S.job.last = S.day; S.job.miss = Math.max(0, S.job.miss - (S.job.shifts % 5 === 0 ? 1 : 0));
  tick("work");
  // promotion every 6 shifts × rank, if you still look the part
  const need = 5 * (S.job.rank + 1), good = S.job.good || 0;
  if (S.job.rank < 3 && good >= need && appear() >= j.look) {
    S.job.rank++; lifeLog("⭐", `Thăng chức: ${j.titles[S.job.rank]} (${j.name})`);
    doneCard("⭐ Được thăng chức!", `${j.titles[S.job.rank]} · lương ${money(jobPay())}/ca`, "Cứ chăm chỉ, đúng giờ là lên tiếp!");
  } else banner(`💵 Hết ca: +${money(pay)} (${Math.round(sc * 100)}% hiệu quả)${S.job.rank < 3 ? ` · thăng chức sau ${Math.max(0, need - good)} ca làm tốt nữa` : ""}`, sc >= 0.5 ? "good" : "", 3600);
  save();
}

/* ---------- places ---------- */
spot({ x: LIFE.office.x, z: LIFE.office.z, y: LIFE.office.y, r: 2.2, icon: "🪪",
  label: () => (S.idCard?.st === 1 ? (S.day >= S.idCard.ready ? "Nhận CCCD" : `CCCD đang làm (nhận ngày ${S.idCard.ready})`) : S.idCard?.st === 2 ? "Phường: đã có CCCD" : "Làm lại CCCD (50.000đ)"),
  act: officeMenu });
spot({ x: LIFE.office.board.x, z: LIFE.office.board.z, y: LIFE.office.y, r: 1.6, icon: "📋", label: "Xem tin tuyển dụng", act: jobBoardMenu });
spot({ x: LIFE.bank.x, z: LIFE.bank.z, y: LIFE.bank.y, r: 2, icon: "🏦", label: () => `Ngân hàng · sổ tiết kiệm ${money(S.bank || 0)}`, act: () => bankMenu() });
spot({ x: LIFE.dojo.gate.x, z: LIFE.dojo.gate.z, r: 2.4, icon: "🥋", label: () => `Võ đài: ${(S.fight?.beat || 0) >= 5 ? "nhà vô địch 🐉" : `thách đấu ${FOES[S.fight?.beat || 0].name}`}`, act: () => dojoMenu() });
spot({ x: LIFE.stall.x, z: LIFE.stall.z, y: LIFE.stall.y, r: 2, icon: "👕", label: "Sạp quần áo", act: stallMenu });
spot({ x: LIFE.shower.x, z: LIFE.shower.z, y: LIFE.shower.y, r: 1.8, icon: "🚿", label: () => `Tắm nước ngọt (5.000đ) · vệ sinh ${Math.round(S.clean)}`, act: doShower });
spot({ x: LIFE.bar.x, z: LIFE.bar.z, y: LIFE.bar.y, r: 1.8, icon: "🏋️", label: () => (S.train === S.day ? "Hôm nay tập rồi" : "Tập xà đơn (Sức bền)"), act: doTrain });
spot({ x: LIFE.books.x, z: LIFE.books.z, y: LIFE.books.y, r: 1.6, icon: "📚", label: () => (S.read?.day === S.day && S.read.n >= 2 ? "Hôm nay đọc đủ rồi" : "Đọc sách (Trí tuệ)"), act: doRead });
spot({ x: P.plaza.x - 3.4, z: P.plaza.z - 4.4, r: 1.8, icon: "🥣", label: () => (S.beg?.day === S.day && S.beg.n >= 3 ? "Hôm nay xin đủ rồi" : "Ngồi xin tiền khách qua đường"), off: () => !open(7, 21), act: doBeg });
for (const [id, j] of Object.entries(JOBS)) {
  spot({ get x() { return j.at().x; }, get z() { return j.at().z; }, r: 1.8, icon: j.icon,
    off: () => S.job?.id !== id || (S.job.st === "hired" && (!shiftOpen(j) || S.job.last === S.day)) || (S.job.st === "apply" && !(S.min / 60 >= j.from - 0.5 && S.min / 60 < j.to)),
    label: () => (S.job.st === "apply" ? `💼 Phỏng vấn: ${j.name}` : `💼 Vào ca: ${j.titles[S.job.rank]}${S.min / 60 > j.from + 0.25 ? " (trễ!)" : ""}`),
    act: () => (S.job.st === "apply" ? interview() : doShift()) });
}
function officeMenu() {
  const opened = workday() && (open(7.5, 11.5) || open(13.5, 17));
  if (!opened) { openMenu({ icon: "🏛️", who: "UBND phường", title: "Ngoài giờ làm việc", text: "Tiếp dân: 7:30–11:30 và 13:30–17:00, Thứ hai đến Thứ bảy.", options: [{ label: "Được rồi" }] }); return; }
  const st = S.idCard?.st || 0;
  if (st === 1 && S.day >= S.idCard.ready) {
    S.idCard.st = 2; lifeLog("🪪", "Nhận lại căn cước công dân"); SFX.play("badge");
    doneCard("🪪 Đã có CCCD!", "Giờ bạn có thể xin những việc cần giấy tờ.", "Xem tin tuyển dụng ở bảng cạnh cửa 📋"); save(); return;
  }
  openMenu({
    icon: "🏛️", who: "Cán bộ một cửa · UBND phường", title: st === 2 ? "Giấy tờ đầy đủ rồi" : st === 1 ? "Hồ sơ đang xử lý" : "Làm lại căn cước công dân",
    text: st === 2 ? "Anh/chị cần gì nữa không ạ?" : st === 1 ? `Hẹn ngày ${S.idCard.ready} (${WEEKDAY(S.idCard.ready)}) quay lại nhận nhé.` : `Lệ phí 50.000đ, 2 ngày có. Ngoại hình hiện tại: ${appear()} (${lookName()}).`,
    options: st ? [{ label: "Dạ" }] : [{ label: "📝 Nộp hồ sơ — 50.000đ", disabled: S.money < 50000, fn: () => {
      if (appear() < 25) { openMenu({ icon: "🏛️", who: "Cán bộ một cửa", title: "Chụp ảnh không được", text: "Anh/chị tắm rửa, mặc áo sạch rồi quay lại chụp ảnh thẻ giúp em nhé.", options: [{ label: "Dạ" }] }); return; }
      change("money", -50000); S.idCard = { st: 1, ready: S.day + 2 }; SFX.play("stamp"); lifeLog("📝", "Nộp hồ sơ làm lại CCCD"); save();
      banner(`📝 Hẹn ngày ${S.day + 2} nhận CCCD`, "good", 3000);
    } }, { label: "Thôi" }],
  });
}
function stallMenu() {
  if (!open(7, 21)) { openMenu({ icon: "👕", who: "Sạp quần áo", title: "Dọn hàng rồi", text: "Sạp bán từ 7:00 đến 21:00.", options: [{ label: "Được rồi" }] }); return; }
  openMenu({
    icon: "👕", who: "Sạp quần áo giá rẻ", title: "Đồ mới về nè, mặc thử đi!",
    text: () => `Đang mặc: ${OUTFITS[S.outfit].name} · Ngoại hình ${appear()} (${lookName()}) · ${money(S.money)}`,
    options: () => [...Object.entries(OUTFITS).map(([id, o]) => {
      const own = (S.clothes ||= ["cu"]).includes(id), p = svc("lan", o.price);
      return { label: `${o.icon} ${o.name} ${own ? (S.outfit === id ? "· đang mặc" : "· mặc vào") : "— " + money(p)}`, sub: `+${o.look} ngoại hình · ${o.desc}`, keep: true,
        disabled: S.outfit === id || (!own && S.money < p),
        fn: () => { if (!own) { change("money", -p); S.clothes.push(id); addXp("buon", 2); lifeLog(o.icon, `Mua ${o.name}`); } S.outfit = id; wearShirt(o.hex); SFX.play("pickup"); save(); } };
    }), { label: "Xong" }],
  });
}
async function doShower() {
  if (S.money < 5000) { banner("💸 Không đủ 5.000đ để tắm", "bad", 2200); return; }
  change("money", -5000); SFX.play("splash");
  await fade("🚿 Tắm nước ngọt…", 1600, "Sạch sẽ, mát mẻ cả người");
  tick("shower"); advanceTime(15, false); S.clean = 100; change("mood", 6); change("energy", 4); G.wet = 0; save();
}
async function doTrain() {
  if (S.train === S.day) return;
  if (S.energy < 25) { banner("🥱 Mệt quá, nghỉ đã rồi tập", "bad", 2200); return; }
  S.train = S.day; SFX.play("pant");
  await fade("🏋️ Hít xà, chống đẩy…", 1800, "Mồ hôi nhễ nhại!");
  advanceTime(40, false); change("energy", -18); S.clean = Math.max(0, S.clean - 15); addXp("suc", 14); change("mood", 4); save();
}
async function doRead() {
  S.read ||= { day: -1, n: 0 }; if (S.read.day !== S.day) S.read = { day: S.day, n: 0 };
  if (S.read.n >= 2) return;
  S.read.n++; SFX.play("click");
  const BOOKS = ["Đắc nhân tâm", "Tiếng Anh giao tiếp cho người đi làm", "Lịch sử xứ Trầm Hương", "Sổ tay kế toán gia đình", "Kỹ năng phỏng vấn xin việc", "Văn hóa Chăm Pa"];
  await fade(`📚 ${BOOKS[(S.day * 3 + S.read.n) % BOOKS.length]}`, 1800, "Bạn đọc say sưa một tiếng đồng hồ");
  advanceTime(60, false); addXp("tri", 12); if (S.read.n === 1) addXp("giao", 3); change("mood", 3); change("energy", -4); save();
}
async function doBeg() {
  S.beg ||= { day: -1, n: 0 }; if (S.beg.day !== S.day) S.beg = { day: S.day, n: 0 };
  if (S.beg.n >= 3) return;
  S.beg.n++;
  const a = appear(), base = 3000 + Math.random() * 12000, k = (a < 30 ? 1.3 : a < 55 ? 0.8 : 0.25) * (1 + 0.12 * (skillLv("giao") - 1)) * (G.raining ? 0.5 : 1);
  const got = Math.round((base * k) / 1000) * 1000;
  await fade("🥣 Ngồi xin tiền…", 1800, a >= 55 ? "Bạn ăn mặc tươm tất quá, ít ai tin bạn khó khăn." : "Người qua lại, thỉnh thoảng có ai đó bỏ vào vài đồng.");
  advanceTime(45, false); change("money", got); change("mood", -8); addXp("giao", 1);
  if (!S.cnt.beg) lifeLog("🥣", "Lần đầu ngồi xin tiền ở quảng trường"); tick("beg");
  banner(`🥣 Được ${money(got)} · tâm trạng giảm`, got ? "" : "bad", 2600); save();
}

/* ---------- every frame / every new day ---------- */
const ILL = { cam: { icon: "🤧", name: "Bị cảm" }, bung: { icon: "🤢", name: "Đau bụng" } };
let fliesS = null;
function updateLife(dt) {
  if (!G.started) return;
  const gm = dt * MIN_PER_SEC;
  S.clean = clamp((S.clean ?? 80) - gm * 0.012 * (G.sun ? 1.6 : 1) * (JOB.on ? 2 : 1), 0, 100);
  if (S.clean < 25) change("mood", -gm * 0.006, false);
  if (S.ill) { change("energy", -gm * 0.03, false); change("mood", -gm * 0.004, false); if (S.hp > 45) S.hp -= dt * 0.03; }
  // flies around a very dirty player
  if (!fliesS) { fliesS = emojiSprite("🪰", 0.5, false); scene.add(fliesS); }
  fliesS.visible = S.clean < 18 && !G.cine;
  if (fliesS.visible) { const t = performance.now() / 300; fliesS.position.set(player.position.x + Math.cos(t) * 0.6, player.position.y + 2.1 + Math.sin(t * 1.7) * 0.15, player.position.z + Math.sin(t) * 0.6); }
  if (G.lastDay === undefined) G.lastDay = S.day;
  if (S.day !== G.lastDay) { const prev = G.lastDay; G.lastDay = S.day; onNewDay(prev); }
  // one event a day, at a calm moment in the daytime
  const h = S.min / 60;
  if (S.ev?.day !== S.day && h > 9 && h < 17.5 && !menuOpen() && !G.act && !G.cine && !G.journal && !G.bag && !JOB.on && !SH.on && !G.swim && Math.random() < dt / 90) dailyEvent();
}
function onNewDay(prev) {
  weekly(prev);
  // missed shifts
  if (S.job?.st === "hired") {
    for (let d = prev; d < S.day; d++) if (workday(d) && d > S.job.since && S.job.last !== d) {
      S.job.miss++;
      if (S.job.miss >= 3) { lifeLog("❌", `Bị cho thôi việc (${JOBS[S.job.id].name}) vì nghỉ không phép`); toast("❌ Bị đuổi việc", `Bạn nghỉ ${S.job.miss} ca không báo. ${JOBS[S.job.id].where} cho bạn thôi việc.`, "#c0392b"); S.job = null; break; }
      toast("⚠️ Nghỉ làm không phép", `Hôm qua bạn không đi làm (${S.job.miss}/3). Nghỉ 3 ca là bị đuổi.`, "#e67e22");
    }
  }
  // illness: sleeping rough in the rain, being filthy, going hungry
  if (!S.ill) {
    const risk = (G.sleptOut && G.raining ? 0.3 : G.sleptOut ? 0.1 : 0) + (S.clean < 20 ? 0.2 : 0) + (S.food < 20 ? 0.1 : 0);
    if (Math.random() < risk) { S.ill = { kind: S.clean < 20 && Math.random() < 0.5 ? "bung" : "cam", day: S.day }; lifeLog(ILL[S.ill.kind].icon, `${ILL[S.ill.kind].name}`); toast(`${ILL[S.ill.kind].icon} ${ILL[S.ill.kind].name}`, "Mệt nhanh hơn, tâm trạng đi xuống. Mua 💊 thuốc cảm ở tạp hóa hoặc khám ở trạm y tế.", "#c0392b"); }
  } else if (S.day - S.ill.day >= 4) { S.ill = null; toast("🙂 Khỏi bệnh", "Bạn tự khỏi sau mấy ngày, nhưng lần sau nhớ uống thuốc sớm.", "#2fa36b"); }
  G.sleptOut = false;
  // debts
  for (const [id, dbt] of Object.entries(S.debt || {})) if (dbt && S.day > dbt.due && !dbt.warned) { dbt.warned = true; addAff(id, -10); toast(`😠 ${NPCINFO[id].short} giận`, `Bạn quá hạn trả ${money(dbt.amt)}. Nhớ trả sớm!`, "#c0392b"); }
  if (S.room >= S.day && S.room === S.day) toast("🗝️ Hết hạn thuê phòng", "Hôm nay là đêm cuối phòng tuần của bạn ở Nhà trọ Hải Âu.", "#e67e22");
}

/* ---------- daily events ---------- */
const friendsAt = (a) => Object.keys(NPCINFO).filter((id) => rel(id).aff >= a);
const EVENTS = [
  { id: "vi", w: () => 1, run: () => openMenu({ icon: "👛", who: "Sự kiện", title: "Chiếc ví rơi bên đường", text: "Bạn nhặt được một chiếc ví: trong có 200.000đ và căn cước của một người khách.",
    options: [{ label: "🏛️ Mang lên phường trả", sub: "+ Giao tiếp · tâm trạng tốt", fn: () => { addXp("giao", 10); change("mood", 10); S.reward = S.day + 1; lifeLog("👛", "Nhặt được ví, mang lên phường trả"); banner("🙏 Người mất sẽ hậu tạ bạn vào ngày mai", "good", 3000); } },
      { label: "💰 Giữ lại", sub: "+200.000đ · lương tâm cắn rứt", fn: () => { change("money", 200000); change("mood", -15); lifeLog("💰", "Giữ lại chiếc ví nhặt được"); } }] }) },
  { id: "lua", w: () => (S.money >= 100000 ? 1 : 0), run: () => openMenu({ icon: "🕴️", who: "Sự kiện", title: "Một người lạ rủ làm ăn", text: skillLv("tri") >= 2 ? "\"Đưa anh 100 nghìn, tuần sau anh trả gấp đôi!\" (📚 Bạn đọc nhiều nên nhận ra ngay đây là chiêu lừa.)" : "\"Đưa anh 100 nghìn, tuần sau anh trả gấp đôi! Cơ hội có một không hai!\"",
    options: [{ label: "💸 Đưa 100.000đ", fn: () => { change("money", -100000); change("mood", -6); lifeLog("🕴️", "Bị lừa mất 100.000đ"); setTimeout(() => toast("😞 Bị lừa rồi", "Người kia biến mất, số điện thoại không liên lạc được.", "#c0392b"), 1500); } },
      { label: "🙅 Từ chối", sub: "+ Trí tuệ", fn: () => { addXp("tri", 4); change("mood", 2); } }] }) },
  { id: "ba", w: () => 1, run: () => openMenu({ icon: "🧓", who: "Sự kiện", title: "Bà cụ xách đồ nặng", text: "Một bà cụ đang lom khom xách hai túi đồ chợ, đi từng bước một.",
    options: [{ label: "🤲 Xách giúp bà", sub: "Mất 20 phút · + Giao tiếp", fn: () => { advanceTime(20, false); addXp("giao", 6); change("mood", 8); if (Math.random() < 0.5) { inv.add("banhmi"); banner("🥖 Bà cụ cảm ơn, dúi cho bạn ổ bánh mì", "good", 2600); } } },
      { label: "Đi tiếp" }] }) },
  { id: "khach", w: () => 1, run: () => openMenu({ icon: "🗺️", who: "Sự kiện", title: "Du khách hỏi đường", text: "\"Excuse me… Tháp Bà Po Nagar đi hướng nào ạ?\"",
    options: [{ label: "👉 Chỉ đường tận tình", sub: "+ Giao tiếp, có khi được bo", fn: () => { addXp("giao", 5); const tip = appear() >= 30 ? Math.round((20000 + Math.random() * 30000) / 1000) * 1000 : 0; if (tip) change("money", tip); banner(tip ? `💵 Du khách bo ${money(tip)}` : "🙂 Du khách cảm ơn rối rít", "good", 2600); } },
      { label: "Lắc đầu" }] }) },
  { id: "com", w: () => (S.food < 55 ? 1.5 : 0), run: () => openMenu({ icon: "🍱", who: "Sự kiện", title: "Quán cơm dư suất", text: "Chủ quán cơm bình dân gọi: \"Còn dư mấy hộp cơm nè, ăn không con?\"",
    options: [{ label: "🙏 Xin một hộp", fn: () => { change("food", 32); change("mood", 4); SFX.play("eat"); } }, { label: "Dạ thôi" }] }) },
  { id: "thug", w: () => (S.day >= 3 ? 0.8 : 0), run: () => thugEvent() },
  { id: "rang", w: () => 0.6, run: () => openMenu({ icon: "🦷", who: "Sự kiện", title: "Nhức răng", text: "Cái răng sâu lại hành, nhức tới tận đầu.",
    options: [{ label: "💊 Mua thuốc giảm đau — 20.000đ", disabled: S.money < 20000, fn: () => change("money", -20000) }, { label: "😖 Ráng chịu", fn: () => { change("mood", -14); change("energy", -8); } }] }) },
  { id: "moi", w: () => (friendsAt(40).length ? 1.2 : 0), run: () => { const id = pick(friendsAt(40)); openMenu({ icon: NPCINFO[id].icon, who: "Sự kiện", title: `${NPCINFO[id].short} rủ đi ăn`, text: `"Tối nay đi ăn ốc với ${NPCINFO[id].short} không? Mình chia tiền nghen!"`,
    options: [{ label: "🍲 Đi — 30.000đ", disabled: S.money < 30000, fn: () => { change("money", -30000); advanceTime(60, false); change("food", 25); change("mood", 16); addAff(id, 6); addXp("giao", 4); lifeLog("🍲", `Đi ăn ốc với ${NPCINFO[id].short}`); } }, { label: "Bận rồi", fn: () => addAff(id, -1) }] }); } },
  { id: "muon", w: () => (friendsAt(15).length && S.money >= 120000 ? 0.8 : 0), run: () => { const id = pick(friendsAt(15)); openMenu({ icon: NPCINFO[id].icon, who: "Sự kiện", title: `${NPCINFO[id].short} hỏi mượn tiền`, text: `"Tuần này kẹt quá, cho ${NPCINFO[id].short} mượn 50 nghìn, 3 bữa trả nghen?"`,
    options: [{ label: "🤝 Cho mượn 50.000đ", fn: () => { change("money", -50000); (S.lent ||= {})[id] = S.day + 3; addAff(id, 4); } }, { label: "Từ chối khéo", fn: () => addAff(id, -3) }] }); } },
];
function dailyEvent() {
  S.ev = { day: S.day };
  const pool = EVENTS.filter((e) => e.w() > 0), sum = pool.reduce((a, e) => a + e.w(), 0);
  let r = Math.random() * sum; const e = pool.find((x) => (r -= x.w()) <= 0) || pool[0];
  SFX.play("bubble"); e.run(); save();
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
// friends paying back / thanks arriving
setInterval(() => {
  if (!G.started || menuOpen()) return;
  if (S.reward && S.day >= S.reward) { S.reward = 0; change("money", 100000); toast("💌 Thư cảm ơn", "Người mất ví gửi lên phường 100.000đ cảm ơn bạn.", "#2fa36b"); save(); }
  for (const [id, d] of Object.entries(S.lent || {})) if (d && S.day >= d) { S.lent[id] = 0; change("money", 60000); addAff(id, 8); toast(`🤝 ${NPCINFO[id].short} trả nợ`, "Trả bạn 60.000đ (thêm 10 nghìn cảm ơn).", "#2fa36b"); save(); }
}, 4000);

/* ---------- friends: borrow and repay ---------- */
function friendOptions(id) {
  const r = rel(id), d = (S.debt ||= {})[id], out = [];
  if (d) out.push({ label: `💵 Trả nợ ${money(d.amt)}`, sub: S.day > d.due ? "Quá hạn rồi!" : `Hạn ngày ${d.due}`, disabled: S.money < d.amt, fn: () => { change("money", -d.amt); S.debt[id] = null; addAff(id, d.warned ? 4 : 6); lifeLog("💵", `Trả nợ ${NPCINFO[id].short}`); save(); talkTo(id); } });
  else if (r.aff >= 40) out.push({ label: "🙏 Hỏi mượn 100.000đ", sub: "Trả trong 5 ngày", fn: () => { change("money", 100000); S.debt[id] = { amt: 100000, due: S.day + 5 }; addAff(id, -2); lifeLog("🙏", `Mượn ${NPCINFO[id].short} 100.000đ`); save(); talkTo(id); } });
  if (id === "nam" && S.min / 60 >= 19 && S.food < 40 && S.leftover !== S.day) out.push({ label: "🍚 Xin cơm thừa cuối ngày", sub: "Miễn phí · hơi ngại", fn: () => { S.leftover = S.day; change("food", 30); change("mood", -4); addAff(id, 1); SFX.play("eat"); } });
  return out;
}

/* ---------- profile card + life log for the journal ---------- */
function profileHTML() {
  const j = S.job && JOBS[S.job.id], a = appear();
  const bar = (v, c) => `<span class="pbar"><i style="width:${Math.round(v)}%;background:${c}"></i></span>`;
  return `<section class="jprof">
    <div class="jtag">🪪 Hồ sơ của bạn · ${WEEKDAY()}${workday() ? "" : " (ngày nghỉ)"}</div>
    <div class="prow"><span>🧼 Vệ sinh</span>${bar(S.clean, "#7fd6ff")}<b>${Math.round(S.clean)}</b></div>
    <div class="prow"><span>✨ Ngoại hình</span>${bar(a, "#ffd23f")}<b>${a} · ${lookName(a)}</b></div>
    <div class="pgrid">
      <span>👕 ${OUTFITS[S.outfit].name}</span>
      <span>🪪 CCCD: ${["chưa có", `đang làm (ngày ${S.idCard?.ready})`, "đã có ✅"][S.idCard?.st || 0]}</span>
      <span>💼 ${j ? (S.job.st === "hired" ? `${j.titles[S.job.rank]} · ${j.name} · ${S.job.shifts} ca · nghỉ ${S.job.miss}/3` : `Chờ phỏng vấn: ${j.name}`) : "Chưa có việc ổn định"}</span>
      ${j && S.job.st === "hired" ? `<span>🕘 Ca ${hhmm(j.from * 60)}–${hhmm(j.to * 60)} · ${money(jobPay())}/ca</span>` : ""}
      <span>📚 Trí tuệ cấp ${skillLv("tri")} · 💬 Giao tiếp cấp ${skillLv("giao")} · 💪 Sức bền cấp ${skillLv("suc")}</span>
      <span>🥋 Võ đài: thắng ${S.fight?.beat || 0}/5 võ sĩ</span>
      <span>🏦 Sổ tiết kiệm: ${money(S.bank || 0)}${S.billDue ? ` · nợ điện nước ${money(S.billDue)}` : ""}</span>
      ${S.house.own ? "<span>🏠 Nhà riêng</span>" : liveIn() ? `<span>🔑 Thuê nguyên căn tới ngày ${S.house.rent}</span>` : ""}
      ${S.bike.motor ? `<span>🛵 Xe máy · xăng ${Math.round(S.bike.fuel)}%</span>` : S.bike.own ? "<span>🚲 Xe đạp cũ</span>" : ""}
      ${S.room >= S.day ? `<span>🗝️ Phòng trọ tuần tới hết ngày ${S.room}</span>` : liveIn() ? "" : `<span>🛏️ Chưa có chỗ ở cố định</span>`}
      ${S.ill ? `<span>${ILL[S.ill.kind].icon} ${ILL[S.ill.kind].name}</span>` : ""}
      ${Object.entries(S.debt || {}).filter(([, d]) => d).map(([id, d]) => `<span>💸 Nợ ${NPCINFO[id].short} ${money(d.amt)} (hạn ngày ${d.due})</span>`).join("")}
    </div>
    ${!j ? `<button class="jbtn" data-track="job">📍 Chỉ đường tới bảng tuyển dụng</button>` : S.job.st === "apply" || shiftOpen(j) ? `<button class="jbtn" data-track="job">📍 Chỉ đường tới chỗ làm</button>` : ""}
  </section>`;
}
function lifeHTML() {
  const L = (S.life || []).slice(-10).reverse();
  return L.length ? `<h4>📜 Hành trình cuộc đời</h4><ul class="jlife">${L.map((e) => `<li><i>${e.icon}</i><span>${e.text}</span><em>Ngày ${e.d} · ${e.t}</em></li>`).join("")}</ul>` : "";
}

/* ============================================================
   PHASE 10: savings at the bank, renting the house, weekly bills, an old motorbike,
   and a short hands-on mini-game for each job shift
   ============================================================ */
const liveIn = () => S.house.own || (S.house.rent ?? -1) >= S.day;
const BANK_RATE = 0.03;   // interest each Monday on what is in the bank
function bankMenu() {
  if (!open(7.5, 17) || !workday()) { openMenu({ icon: "🏦", who: "Ngân hàng", title: "Ngoài giờ giao dịch", text: "Giao dịch 7:30–17:00, Thứ hai đến Thứ bảy. Cây ATM bên cạnh rút tiền được cả ngày.", options: [{ label: "🏧 Rút 100.000đ ở ATM", disabled: (S.bank || 0) < 100000, fn: () => { S.bank -= 100000; change("money", 100000); SFX.play("coin"); save(); } }, { label: "Được rồi" }] }); return; }
  openMenu({
    icon: "🏦", who: "Giao dịch viên · Ngân hàng", title: S.idCard?.st === 2 ? "Sổ tiết kiệm của bạn" : "Mở sổ tiết kiệm",
    text: () => S.idCard?.st !== 2 ? "Dạ, mở sổ tiết kiệm thì anh/chị cần mang căn cước công dân ạ (làm lại ở UBND phường)."
      : `Trong sổ: ${money(S.bank || 0)} · Trong túi: ${money(S.money)}. Lãi ${Math.round(BANK_RATE * 100)}% mỗi Thứ hai. Tiền gửi ngân hàng không sợ bị móc túi.`,
    options: () => S.idCard?.st !== 2 ? [{ label: "Dạ, em biết rồi" }] : [
      ...[100000, 500000].map((v) => ({ label: `📥 Gửi ${money(v)}`, keep: true, disabled: S.money < v, fn: () => { change("money", -v); S.bank = (S.bank || 0) + v; tick("bank"); SFX.play("coin"); if (!S.cnt.bankOpen) { S.cnt.bankOpen = 1; lifeLog("🏦", "Mở sổ tiết kiệm đầu tiên"); } save(); } })),
      { label: "📥 Gửi hết tiền trong túi", keep: true, disabled: S.money < 10000, fn: () => { const v = Math.floor(S.money / 1000) * 1000; change("money", -v); S.bank = (S.bank || 0) + v; tick("bank"); SFX.play("coin"); save(); } },
      ...[100000, 500000].map((v) => ({ label: `📤 Rút ${money(v)}`, keep: true, disabled: (S.bank || 0) < v, fn: () => { S.bank -= v; change("money", v); SFX.play("coin"); save(); } })),
      { label: "📤 Rút hết", keep: true, disabled: !(S.bank > 0), fn: () => { change("money", S.bank); S.bank = 0; SFX.play("coin"); save(); } },
      { label: "Xong" },
    ],
  });
}
function rentHouse() {
  const p = svc("sau", 450000);
  change("money", -p); S.house.rent = Math.max(S.house.rent ?? -1, S.day - 1) + 7; syncHouse(); SFX.play("bell");
  if (!S.cnt.rented) { S.cnt.rented = 1; lifeLog("🔑", "Thuê nguyên căn nhà nhỏ gần biển"); }
  toast("🔑 Đã thuê nhà!", `Ở tới hết ngày ${S.house.rent}. Ngủ ở nhà hồi sức tốt hơn, sắm nội thất được. Mỗi Chủ nhật có hóa đơn điện nước.`, "#2fa36b");
  save();
}
// weekly bills (Sunday night), paid from the bank first
function payBills() {
  if (!liveIn()) return;
  const n = DECOR.filter((d) => S.house.decor[d.id]).length, bill = 60000 + n * 8000;
  let left = bill;
  const fromBank = Math.min(S.bank || 0, left); S.bank = (S.bank || 0) - fromBank; left -= fromBank;
  const fromCash = Math.min(S.money, left); S.money -= fromCash; left -= fromCash;
  if (left > 0) { S.billDue = (S.billDue || 0) + left; change("mood", -10); toast("💡 Chưa đóng đủ tiền điện nước", `Còn nợ ${money(left)}. Nợ lâu sẽ bị cắt điện (mất tác dụng nội thất).`, "#c0392b"); }
  else toast("💡 Hóa đơn điện nước", `Đã trả ${money(bill)}${fromBank ? " (trừ vào sổ tiết kiệm)" : ""}.`, "#5c8fb8");
}
function weekly(prev) {
  for (let d = prev + 1; d <= S.day; d++) {
    if (d % 7 === 1 && S.bank > 0) { const i = Math.round((S.bank * BANK_RATE) / 1000) * 1000; S.bank += i; if (i) toast("🏦 Tiền lãi", `Sổ tiết kiệm được cộng ${money(i)}. Trong sổ: ${money(S.bank)}`, "#2fa36b"); }
    if (d % 7 === 0) payBills();
  }
  if (S.house.rent === S.day) toast("🔑 Hết hạn thuê nhà", "Hôm nay là ngày cuối thuê căn nhà. Gia hạn ở cửa nhà.", "#e67e22");
  if (S.billDue > 0 && S.money + (S.bank || 0) >= S.billDue) { const v = S.billDue; const b = Math.min(S.bank || 0, v); S.bank -= b; S.money -= v - b; S.billDue = 0; toast("💡 Đã trả nợ điện nước", money(v), "#2fa36b"); }
}

/* ---------- old motorbike ---------- */
const MOTOR_PRICE = 2500000;
let motor = null;
const buildMotor = () => {
  const g = new THREE.Group(), red = mat(0xc22f2f, { metalness: 0.3, roughness: 0.35 }), dark = mat(0x26292d), chrome = mat(0xd7dde2, { metalness: 0.9, roughness: 0.2 });
  add(g, new THREE.BoxGeometry(0.34, 0.3, 0.5), dark, 0, 0.36, -0.08);                 // engine
  add(g, new THREE.BoxGeometry(0.36, 0.22, 0.86), red, 0, 0.74, -0.2);                 // body panels under the seat
  add(g, new THREE.BoxGeometry(0.3, 0.1, 0.62), dark, 0, 0.9, -0.24);                  // long seat
  add(g, new THREE.BoxGeometry(0.42, 0.5, 0.12), red, 0, 0.74, 0.42);                  // leg shield
  add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), mat(0xfff3c4, { emissive: 0xffe9a0, emissiveIntensity: 0.6 }), 0, 1.06, 0.5).rotation.x = Math.PI / 2;
  add(g, beamGeo(new THREE.Vector3(0.16, 0.3, -0.3), new THREE.Vector3(0.18, 0.34, -0.85), 0.045, 8), chrome, 0, 0, 0);   // exhaust
  add(g, new THREE.BoxGeometry(0.2, 0.08, 0.16), mat(0xf4f4f4), 0, 0.52, -0.9);         // number plate
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.visible = false; bike.g.add(g);
  return g;
};
function syncMotor() { motor ||= buildMotor(); const m = !!S.bike.motor; motor.visible = m; bike.crank.visible = !m; }
function motorMenu() {
  const p = svc("tu", MOTOR_PRICE);
  openMenu({
    icon: "🛵", who: NPC.tu.name, title: "Xe máy cũ, máy êm, giấy tờ đủ",
    text: "Chú mới thu một chiếc xe số cũ. Đi nhanh gần gấp đôi xe đạp mà không tốn sức, chỉ tốn xăng. Muốn đứng tên xe thì phải có CCCD.",
    options: [{ label: `🛵 Đổi xe đạp lấy xe máy — ${money(p)}`, sub: S.idCard?.st !== 2 ? "❌ Cần CCCD" : S.money < p ? `Còn thiếu ${money(p - S.money)}` : "Bình xăng đầy", disabled: S.idCard?.st !== 2 || S.money < p,
      fn: () => { change("money", -p); S.bike.motor = true; S.bike.fuel = 100; syncMotor(); SFX.play("win"); lifeLog("🛵", "Mua chiếc xe máy cũ đầu tiên"); toast("🛵 Có xe máy rồi!", "Nhấn B để lên xe như xe đạp. Hết xăng thì phải đạp bộ như xe đạp; đổ xăng ở tạp hóa Cô Lan.", "#2fa36b"); save(); } },
      { label: "Để dành thêm đã" }],
  });
}
function fuelOption() {
  if (!S.bike.motor) return [];
  const p = svc("lan", 30000);
  return [{ label: `⛽ Đổ xăng — ${money(p)}`, sub: `Bình xăng ${Math.round(S.bike.fuel)}%`, disabled: S.bike.fuel > 95 || S.money < p, fn: () => { change("money", -p); S.bike.fuel = Math.min(100, S.bike.fuel + 60); SFX.play("drink"); save(); } }];
}

/* ---------- a mini-game for every job ---------- */
function choiceGame(cfg) {
  // cfg: { icon, title, hint, rounds: [{ q, opts: [..], ok: index }], time }
  return miniGame({
    icon: cfg.icon, title: cfg.title, noBtn: true, hint: `${cfg.hint} · phím 1–3 hoặc bấm vào đáp án · Esc để bỏ dở`,
    setup(stage, st, finish, msg) {
      const head = document.createElement("div"); head.className = "mg-steps"; stage.appendChild(head);
      head.innerHTML = cfg.rounds.map((_, k) => `<span>${k + 1}</span>`).join("");
      const q = document.createElement("div"); q.className = "mg-lbl"; q.style.cssText = "font-size:1rem;margin:.6rem 0 .5rem;min-height:2.6em"; stage.appendChild(q);
      const pick = document.createElement("div"); pick.className = "mg-pick"; stage.appendChild(pick);
      const tb = barEl(stage, "⏱️ Thời gian"); tb.hideNeedle();
      let i = -1, good = 0, t = 0, wait = 0, cur = null;
      const next = () => {
        i++; [...head.children].forEach((e, k) => (e.className = k < i ? "done" : k === i ? "cur" : ""));
        if (i >= cfg.rounds.length) { const s = good / cfg.rounds.length; msg(`${s >= 0.8 ? "🌟 Xuất sắc!" : s >= 0.5 ? "👍 Ổn đó" : "😓 Chưa tốt lắm"} · đúng ${good}/${cfg.rounds.length}`, s >= 0.5 ? "good" : "bad"); finish(s, 1200); return; }
        cur = cfg.rounds[i]; t = cfg.time; q.textContent = cur.q;
        pick.style.gridTemplateColumns = `repeat(${cur.opts.length}, 1fr)`;
        pick.innerHTML = cur.opts.map((o, k) => `<button><span>${k + 1}</span>${o}</button>`).join("");
        [...pick.children].forEach((b, k) => b.addEventListener("pointerdown", (e) => { e.stopPropagation(); answer(k); }));
      };
      const answer = (k) => {
        if (!cur || wait > 0) return;
        const ok = k === cur.ok; if (ok) good++;
        SFX.play(ok ? "correct" : "wrong");
        const bs = [...pick.children]; if (bs[cur.ok]) bs[cur.ok].classList.add("ok"); if (!ok && bs[k]) bs[k].classList.add("bad");
        msg(ok ? "✅ Đúng" : k < 0 ? "⏱️ Hết giờ" : `❌ ${cur.why || "Chưa đúng"}`, ok ? "good" : "bad"); wait = ok ? 0.5 : 1.1;
      };
      next();
      return {
        tick(dt) {
          if (wait > 0) { wait -= dt; if (wait <= 0) { msg(""); next(); } return; }
          if (!cur) return;
          if (st.key && st.key <= cur.opts.length) { answer(st.key - 1); return; }
          t -= dt; tb.fill(t / cfg.time, t / cfg.time < 0.3 ? "#d9534f" : "#4aa3c9");
          if (t <= 0) answer(-1);
        },
        quit: () => 0,
      };
    },
  });
}
function liftGame() {
  // dock work: hold to lift a crate, let go inside the green zone; six crates
  return miniGame({
    icon: "📦", title: "Bốc hàng lên xe", btn: "💪 Giữ để nâng (Space / E)", hint: "Giữ phím để nâng thùng, buông tay đúng lúc kim nằm trong vùng xanh. Esc để bỏ dở",
    setup(stage, st, finish, msg) {
      const head = document.createElement("div"); head.className = "mg-steps"; stage.appendChild(head);
      const N = 6; head.innerHTML = Array.from({ length: N }, (_, k) => `<span>📦${k + 1}</span>`).join("");
      const b = barEl(stage, "Sức nâng"); b.icon("📦");
      const strong = 1 + 0.08 * (skillLv("suc") - 1);
      let i = 0, x = 0, held = false, good = 0, wait = 0, za = 0, zb = 0;
      const setup = () => { [...head.children].forEach((e, k) => (e.className = k < i ? "done" : k === i ? "cur" : "")); za = 0.5 + Math.random() * 0.28; zb = za + 0.14 * strong; b.zone(za, zb); x = 0; held = false; };
      setup();
      return {
        tick(dt) {
          if (wait > 0) { wait -= dt; if (wait <= 0) { i++; if (i >= N) { const s = good / N; msg(`Bốc xong ${good}/${N} thùng gọn gàng`, s >= 0.5 ? "good" : "bad"); finish(s, 1100); return; } msg(""); setup(); } return; }
          if (st.down) { held = true; x += dt * (0.55 + i * 0.07); b.fill(x, "#f6b34b"); b.needle(x); if (x >= 1) { SFX.play("thud"); msg("💥 Nâng quá đà, thùng rơi!", "bad"); wait = 0.8; } }
          else if (held) { const ok = x >= za && x <= zb; if (ok) good++; SFX.play(ok ? "correct" : "thud"); msg(ok ? "✅ Đặt gọn!" : "😣 Chưa chuẩn", ok ? "good" : "bad"); wait = 0.6; held = false; }
        },
        quit: () => 0,
      };
    },
  });
}
const TILL = [["🍜 Mì gói", 4000], ["💧 Nước suối", 6000], ["🥖 Bánh mì", 15000], ["🍌 Nải chuối", 20000], ["🧼 Xà bông", 12000], ["🥫 Sữa hộp", 9000], ["🍬 Bịch kẹo", 8000], ["🥚 Chục trứng", 35000]];
function jobGame(id) {
  if (id === "boc") return liftGame();
  if (id === "taphoa") return choiceGame({ icon: "🛒", title: "Tính tiền cho khách", hint: "Cộng nhẩm rồi chọn đúng tổng tiền", time: 9 + 1.5 * (skillLv("buon") - 1),
    rounds: Array.from({ length: 5 }, () => { const items = shuffle([...TILL]).slice(0, 2 + Math.floor(Math.random() * 2)).map(([n, p]) => [n, p, 1 + Math.floor(Math.random() * 2)]);
      const tot = items.reduce((a, [, p, k]) => a + p * k, 0), wrong = shuffle([tot + 5000, tot - 3000, tot + 10000, tot - 1000].filter((v) => v > 0)).slice(0, 2), opts = shuffle([tot, ...wrong]);
      return { q: `Khách lấy: ${items.map(([n, p, k]) => `${k} × ${n} (${p / 1000}k)`).join(" + ")}`, opts: opts.map((v) => money(v)), ok: opts.indexOf(tot), why: `Đúng ra là ${money(tot)}` }; }) });
  if (id === "tro") { const R = [["Khách đi một mình, muốn rẻ", 0], ["Gia đình 4 người", 2], ["Cặp đôi muốn nhìn ra biển", 1], ["Khách hỏi giờ trả phòng", 3], ["Khách than máy lạnh không mát", 4]];
    const A = ["🛏️ Phòng đơn quạt", "🌊 Phòng đôi view biển", "👨‍👩‍👧 Phòng gia đình", "🕛 Trả phòng 12:00 trưa", "🔧 Báo kỹ thuật, đổi phòng"];
    return choiceGame({ icon: "🔑", title: "Trực quầy lễ tân ban đêm", hint: "Chọn cách xử lý đúng cho từng khách", time: 8 + 1.5 * (skillLv("tri") - 1),
      rounds: shuffle([...R]).slice(0, 4).map(([q, ok]) => { const o = shuffle([ok, ...shuffle([0, 1, 2, 3, 4].filter((k) => k !== ok)).slice(0, 2)]); return { q, opts: o.map((k) => A[k]), ok: o.indexOf(ok), why: A[ok] }; }) }); }
  if (id === "hdv") return choiceGame({ icon: "🚩", title: "Dẫn đoàn khách tham quan", hint: "Khách hỏi gì, trả lời đúng để đoàn hài lòng", time: 10 + 1.5 * (skillLv("tri") - 1),
    rounds: shuffle([...QUIZ]).slice(0, 4).map((qq) => { const o = shuffle([0, 1, 2]); return { q: qq.q, opts: o.map((k) => qq.a[k]), ok: o.indexOf(0), why: qq.a[0] }; }) });
  if (id === "vanthu") { const D = [["Giấy khai sinh cho em bé", 0], ["Đăng ký kết hôn", 0], ["Xin giấy phép kinh doanh quán ăn", 2], ["Xác nhận tạm trú", 0], ["Tranh chấp ranh giới đất", 1], ["Xin cấp sổ đỏ", 1], ["Đăng ký hộ kinh doanh", 2], ["Xin phép sửa nhà", 1]];
    const F = ["📁 Hộ tịch", "📁 Đất đai, xây dựng", "📁 Kinh doanh"];
    return choiceGame({ icon: "🗂️", title: "Phân loại hồ sơ", hint: "Mỗi hồ sơ cho vào đúng ngăn", time: 6 + 1.2 * (skillLv("tri") - 1), rounds: shuffle([...D]).slice(0, 6).map(([q, ok]) => ({ q, opts: F, ok, why: F[ok] })) }); }
  return Promise.resolve(1);
}

/* ============================================================
   FIGHTS: the open-air ring above the west beach (a ladder of five opponents) and street fights
   (a pickpocket caught in the act, a thug blocking the way). The match itself lives in fight.js.
   ============================================================ */
const FOES = [
  { id: "teo", name: "Anh Tèo xe ôm", icon: "🛵", desc: "Đánh bừa, nhiều sức mà ít kỹ thuật.", look: { shirt: 0x3d6fa8, pants: 0x4a4a4a, hat: "cap", capColor: 0x2b2b2b, feet: "sandal" },
    hp: 80, dmg: 0.8, spd: 0.9, ai: { aggr: 0.45, block: 0.15, parry: 0, react: 0.7, sup: 0.2, moves: { jab: 3, kick: 2 } }, prize: 100000 },
  { id: "thu", name: "Võ sinh Thu", icon: "🥋", desc: "Nhanh nhẹn, chân đá rất lợi hại, thích Song phi cước.", look: { shirt: 0xffffff, pants: 0x1f1f1f, outfit: "shirt", long: true, hairStyle: "ponytail", feet: "sandal" },
    hp: 90, dmg: 0.95, spd: 1.25, ai: { aggr: 0.6, block: 0.3, parry: 0.05, react: 1.1, sup: 0.4, moves: { jab: 1, kick: 4, song: 2, tao: 1 } }, prize: 150000 },
  { id: "hung", name: "Gã bốc vác Hùng", icon: "💪", desc: "To khỏe, đòn chậm nhưng Thiết quyền rất đau. Đừng đứng yên chịu đòn.", look: { shirt: 0x7a8f5a, sleeves: false, pants: 0x3a3a3a, wide: 1.3, height: 1.08, skin: 0xc98f5a, hat: "bald" },
    hp: 150, dmg: 1.35, spd: 0.75, ai: { aggr: 0.55, block: 0.2, parry: 0, react: 0.7, sup: 0.5, moves: { jab: 2, kick: 1, thiet: 3 } }, prize: 250000 },
  { id: "bao", name: "Võ sĩ Bảo", icon: "🛡️", desc: "Thủ thế chắc chắn, hay gạt đòn rồi phản công. Dùng Song phi cước để phá thế đỡ.", look: { shirt: 0x1f2a36, pants: 0x1f2a36, outfit: "baba", scarf: true },
    hp: 120, dmg: 1.1, spd: 1, ai: { aggr: 0.4, block: 0.65, parry: 0.25, react: 1.3, sup: 0.5, moves: { jab: 3, kick: 2, tao: 2, thiet: 1 } }, prize: 350000 },
  { id: "su", name: "Võ sư Hải Đăng", icon: "🐉", desc: "Trùm võ đài: dùng đủ mọi chiêu, tích nộ là tung tuyệt chiêu ngay.", look: { shirt: 0xf4f1ea, pants: 0xf4f1ea, outfit: "baba", age: "old", hair: 0xd8d4cc, scarf: true },
    hp: 160, dmg: 1.25, spd: 1.15, ai: { aggr: 0.6, block: 0.55, parry: 0.3, react: 1.5, sup: 0.9, moves: { jab: 2, kick: 3, song: 2, thiet: 2, tao: 2 } }, prize: 600000 },
];
const STREET = {
  thief: { id: "thief", name: "Kẻ móc túi", look: { shirt: 0x2b2b2b, pants: 0x2b2b2b, hat: "cap", capColor: 0x111111, feet: "sandal" }, hp: 70, dmg: 0.8, spd: 1.2, ai: { aggr: 0.4, block: 0.1, parry: 0, react: 0.8, sup: 0.2, moves: { jab: 3, kick: 1 } } },
  thug: { id: "thug", name: "Gã côn đồ", look: { shirt: 0xb03a2e, sleeves: false, pants: 0x3a3a3a, wide: 1.15, skin: 0xc98f5a }, hp: 100, dmg: 1.05, spd: 1, ai: { aggr: 0.6, block: 0.2, parry: 0.02, react: 0.9, sup: 0.35, moves: { jab: 2, kick: 2, thiet: 1 } } },
};
const crowdRigs = [];
function fightYou() {
  const lv = skillLv("suc");
  return { name: "Bạn", hp: 100 + 8 * (lv - 1), hpFrac: clamp(S.hp / 100, 0.35, 1), dmg: (1 + 0.06 * (lv - 1)) * (S.food < 20 || S.energy < 25 ? 0.85 : 1) };
}
/** a free lane around (x, z) for a street fight: the direction with the most room both ways */
function streetLane(x, z) {
  let best = null;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 8, dx = Math.sin(ang), dz = Math.cos(ang);
    let room = 0;
    for (let s = 0.5; s <= 6; s += 0.5) {
      const ok = [1, -1].every((k) => { const px = x + dx * s * k, pz = z + dz * s * k; return !nearSolids(px, pz, 0.6).some((b) => { const ex = px - b.x, ez = pz - b.z; return Math.abs(ex * b.c - ez * b.s) < b.hw + 0.4 && Math.abs(ex * b.s + ez * b.c) < b.hd + 0.4; }) && Math.abs(H(px, pz) - H(x, z)) < 0.8 && H(px, pz) > 0.2; });
      if (!ok) break; room = s;
    }
    if (!best || room > best.room) best = { ang, room };
  }
  // put the camera on the clearer side of the lane (fight.js looks from (-dz, dx) of the lane direction)
  const blocked = (k) => { let n = 0; const dx = Math.sin(best.ang), dz = Math.cos(best.ang); for (let s = 2; s <= 9; s += 1) { const px = x - dz * s * k, pz = z + dx * s * k; if (nearSolids(px, pz, 0.5).some((b) => b.top > H(x, z) + 1.2 && Math.abs((px - b.x) * b.c - (pz - b.z) * b.s) < b.hw + 0.3 && Math.abs((px - b.x) * b.s + (pz - b.z) * b.c) < b.hd + 0.3) || colliders.some((c) => Math.hypot(c.x - px, c.z - pz) < c.r + 0.3)) n++; } return n; };
  if (blocked(1) > blocked(-1)) best.ang += Math.PI;
  return best;
}
async function runFight(foe, where, rounds, intro, extra = {}) {
  if (G.riding) dismountBike(true);
  G.fight = true; G.mini = true; keysClear();
  const beat = S.fight?.beat || 0;
  const youTag = beat >= FOES.length ? "🐉 Nhà vô địch Võ đài Trầm Hương" : beat ? `Đã thắng ${beat}/${FOES.length} võ sĩ trên võ đài` : "Tay trắng lập nghiệp, võ tự học";
  const res = await startFight({ player: rig, center: where, ang: where.ang, you: fightYou(), foe, rounds, crowd: where.crowd ? crowdRigs : [], intro, touch: isTouch, youTag, ...extra });
  G.fight = false; G.mini = false; keysClear();
  // a fight is tiring either way
  change("energy", -18); change("food", -6); change("water", -10); S.clean = Math.max(0, S.clean - 15);
  addXp("suc", res.win ? 18 : 8);
  if (!res.quit) tick("fight");
  return res;
}
function placeCrowd(on) {
  const D = LIFE.dojo;
  if (on && !crowdRigs.length) {
    const C = [[0xe2463a, 0x2b3a55], [0x2ab3b1, 0x333333], [0xf2b52e, 0x2b2b2b], [0xffffff, 0x1f6fb5], [0x7a8f5a, 0x4a3a2a], [0xff8fb1, 0x2b2b2b], [0x3d6fa8, 0x2b2b2b]];
    C.forEach(([sh, pa], i) => { const r = person({ shirt: sh, pants: pa, hat: i % 3 === 0 ? "nonla" : i % 3 === 1 ? "cap" : null, feet: "sandal", kid: i === 5, long: i === 2 || i === 5 }); crowdRigs.push(r); });
  }
  crowdRigs.forEach((r, i) => {
    if (!on) { scene.remove(r.root); return; }
    const x = D.x - 5.2 + i * 1.7 + (i % 2) * 0.3, z = D.z - 3.7 - (i % 2) * 0.6;
    r.root.position.set(x, ground(x, z), z); r.root.rotation.y = 0; scene.add(r.root);
  });
}
function dojoMenu() {
  const beat = S.fight?.beat || 0, next = FOES[Math.min(beat, FOES.length - 1)];
  const ready = S.energy >= 30 && S.hp >= 40;
  if (!open(7, 21)) { openMenu({ icon: "🥋", who: "Võ đài Trầm Hương", title: "Võ đài nghỉ", text: "Các trận giao lưu diễn ra từ 7:00 đến 21:00.", options: [{ label: "Được rồi" }] }); return; }
  openMenu({
    icon: "🥋", who: `Võ đài Trầm Hương · đã thắng ${beat}/${FOES.length}`, title: beat >= FOES.length ? "Nhà vô địch võ đài!" : `Thách đấu: ${next.icon} ${next.name}`,
    text: `${beat >= FOES.length ? "Bạn đã thắng cả 5 võ sĩ. Có thể đấu lại bất kỳ ai để rèn luyện." : next.desc} Thể lực của bạn: ❤ ${Math.round(S.hp)} · ⚡ ${Math.round(S.energy)}. Đấu 3 hiệp, thắng 2.`,
    options: [
      ...(beat < FOES.length ? [{ label: `🥊 Lên đài với ${next.name}`, sub: ready ? `Thưởng ${money(next.prize)} · thua thì mất ít máu và tâm trạng` : "Cần ❤ ≥ 40 và ⚡ ≥ 30 mới lên đài được", disabled: !ready, fn: () => dojoFight(beat, true) }] : []),
      { label: "🔁 Đấu lại một võ sĩ đã thắng", sub: "Không có thưởng, chỉ để luyện tập", disabled: !beat || !ready, fn: () => openMenu({ icon: "🥋", who: "Võ đài", title: "Chọn đối thủ", text: "", options: [...FOES.slice(0, beat).map((f, i) => ({ label: `${f.icon} ${f.name}`, fn: () => dojoFight(i, false) })), { label: "Thôi" }] }) },
      { label: "📖 Cách đánh", sub: "A/D đi · W nhảy · S cúi · J đấm · K đá · L đỡ · U/I/O chiêu · Space tuyệt chiêu", fn: () => openMenu({ icon: "📖", who: "Võ sư Hải Đăng", title: "Bí kíp nhập môn", text: "Đỡ (L) đúng lúc đòn của đối thủ sắp trúng thì gạt được đòn, đối thủ chới với. 🦶 Song phi cước (U) phá được thế đỡ. ✊ Thiết quyền (I) gồng lâu nhưng đẩy văng đối thủ. 🌀 Tảo địa (O) quét ngã, nhưng nhảy lên là né được. Đánh trúng và bị đánh đều tăng 🔥 nộ; đầy nộ bấm Space tung Sóng Nha Trang.", options: [{ label: "Dạ, con hiểu rồi", fn: dojoMenu }] }) },
      { label: "Thôi" },
    ],
  });
}
async function dojoFight(i, ranked) {
  const foe = FOES[i], D = LIFE.dojo;
  placeCrowd(true);
  const res = await runFight(foe, { x: D.x, y: D.y, z: D.z, ang: D.ang, crowd: true }, 3, `${foe.icon} ${foe.name.toUpperCase()}`, { prize: ranked ? foe.prize : 0 });
  placeCrowd(false);
  if (res.quit) { change("mood", -5); return; }
  if (res.win) {
    change("mood", 12);
    if (ranked) {
      S.fight = S.fight || { beat: 0 }; S.fight.beat = Math.max(S.fight.beat, i + 1);
      change("money", foe.prize); S.stats.earned += foe.prize;
      lifeLog("🥋", `Thắng ${foe.name} trên võ đài${res.perfect ? " (không mất giọt máu nào!)" : ""}`);
      doneCard(`🏆 Thắng ${foe.name}!`, `Thưởng ${money(foe.prize)} · tỉ số ${res.rounds[0]}–${res.rounds[1]}${res.perfect ? " · HOÀN HẢO" : ""}`, i + 1 < FOES.length ? `Đối thủ tiếp theo: ${FOES[i + 1].icon} ${FOES[i + 1].name}` : "🐉 Bạn là nhà vô địch Võ đài Trầm Hương!");
    } else banner("🥋 Thắng trận giao hữu! Sức bền tăng thêm.", "good", 2600);
  } else { change("hp", -15); change("mood", -8); banner(`😵 Thua ${foe.name} ${res.rounds[0]}–${res.rounds[1]}. Ăn uống, nghỉ ngơi rồi phục thù!`, "bad", 3600); }
  save();
}
async function streetFight(kind, intro) {
  const p = player.position, lane = streetLane(p.x, p.z);
  const where = { x: p.x, y: ground(p.x, p.z), z: p.z, ang: lane ? lane.ang : G.facing };
  return runFight(STREET[kind], where, 1, intro);
}
async function thiefChase(stolen) {
  openMenu({
    icon: "🏃", who: "Bạn giật mình tỉnh giấc", title: "Kẻ trộm đang lẻn đi!", text: `Hắn cầm theo ${stolen.money ? money(stolen.money) : ""}${stolen.money && stolen.item ? " và " : ""}${stolen.item ? `${ITEMS[stolen.item].icon} ${ITEMS[stolen.item].name}` : ""} của bạn.`,
    options: [
      { label: "🥊 Đuổi theo, giành lại đồ", sub: "Đánh một hiệp, thắng thì lấy lại hết", fn: async () => {
        const r = await streetFight("thief", "🏃 BẮT TRỘM!");
        if (r.win) { if (stolen.money) change("money", stolen.money); if (stolen.item) inv.add(stolen.item); change("mood", 15); lifeLog("🥊", "Đánh đuổi kẻ móc túi, lấy lại đồ"); banner("💪 Kẻ trộm bỏ chạy, bạn lấy lại được đồ!", "good", 3000); }
        else { change("hp", -10); change("mood", -6); banner("😣 Hắn chạy mất rồi…", "bad", 2600); }
        save();
      } },
      { label: "Thôi, của đi thay người", fn: () => change("mood", -4) },
    ],
  });
}
function thugEvent() {
  openMenu({ icon: "😠", who: "Sự kiện", title: "Gã côn đồ chặn đường", text: "\"Đi đâu đó? Muốn qua thì đưa đây 50 nghìn tiền 'lộ phí'!\"",
    options: [
      { label: "💸 Đưa 50.000đ cho yên chuyện", disabled: S.money < 50000, fn: () => { change("money", -50000); change("mood", -10); } },
      { label: "🥊 Không đưa, tự vệ", sub: "Đánh một hiệp", fn: async () => {
        const r = await streetFight("thug", "😠 TỰ VỆ!");
        if (r.win) { change("mood", 14); addXp("giao", 2); lifeLog("🥊", "Tự vệ trước gã côn đồ chặn đường"); banner("💪 Gã côn đồ bỏ đi, người đi đường vỗ tay!", "good", 3000); }
        else { const lost = Math.min(S.money, 50000); change("money", -lost); change("hp", -12); change("mood", -10); banner(`😣 Thua rồi, bị lấy mất ${money(lost)}.`, "bad", 2800); }
        save();
      } },
      { label: "🏃 Chạy đi chỗ khác", fn: () => { change("energy", -6); change("mood", -3); } },
    ] });
}

/* ---------------- monkey companion "Mít" ---------------- */
const MONKEY_HOME = { x: -6, z: -36 };
function petMenu() {
  const p = S.pet, food = ["chuoi", "dua", "banhmi"].find((i) => inv.count(i));
  if (!p.tamed) {
    if (!inv.count("chuoi")) { banner("🐒 Khỉ hoang nhìn bạn dè chừng… Thử mua 🍌 chuối ở tạp hóa để làm quen.", "warn", 3000); return; }
    feedMonkey("chuoi"); return;
  }
  openMenu({
    icon: "🐒", who: `Khỉ Mít · ${p.sulk ? "đang dỗi" : p.stay ? "đang ở yên" : "đi theo bạn"}`, title: p.hunger < 25 ? "Mít đói bụng rồi!" : "Mít nhảy tưng tưng",
    text: `No bụng: ${Math.round(p.hunger)}/100. Mít tự nhặt ve chai, dừa ở gần và kêu báo khi có rắn, tổ ong.`,
    options: [
      { label: food ? `🍌 Cho Mít ăn (${ITEMS[food].icon})` : "🍌 Cho Mít ăn (cần chuối/dừa/bánh mì)", disabled: !food, fn: () => feedMonkey(food) },
      { label: "🤗 Vuốt ve", sub: p.petDay === S.day ? "Hôm nay vuốt rồi" : "+ tâm trạng", disabled: p.petDay === S.day || p.sulk, fn: () => { p.petDay = S.day; change("mood", 8); SFX.play("monkey"); MK.bubble.userData.set("❤️"); MK.bubbleT = 2; } },
      p.stay ? { label: "🐾 Đi theo tui nào", disabled: p.sulk, fn: () => { p.stay = false; } } : { label: "🪑 Ở yên đây nha", disabled: p.sulk, fn: () => { p.stay = true; MK.stayAt = { x: MK.x, z: MK.z }; } },
      { label: "Thôi" },
    ],
  });
}
function feedMonkey(item) {
  inv.take(item);
  startAction({
    name: "feed", dur: 1.8, snap: 10,
    onStart() { hold(rig, "R", PROPS.bread()); },
    pose: (t) => mix(STAND, { ...POSES.crouch, rax: -1.4, re: -0.2 }, Math.sin(Math.min(1, t / 1.8) * Math.PI)),
    events: [{ at: 0.9, fn: () => { hold(rig, "R", null); SFX.play("munch"); MK.bubble.userData.set("😋"); MK.bubbleT = 2; } }],
    onEnd() {
      const p = S.pet;
      p.hunger = Math.min(100, p.hunger + (item === "chuoi" ? 40 : 30));
      if (!p.tamed) {
        p.tame++;
        if (p.tame >= 3) { p.tamed = true; p.stay = false; SFX.play("win"); toast("🐒 Mít đã theo bạn!", "Chú khỉ tên Mít giờ là bạn đồng hành: tự nhặt ve chai, dừa gần đó và kêu báo khi có rắn hay tổ ong. Nhớ cho Mít ăn, bỏ đói là nó dỗi bỏ về rừng.", "#7b4a2a"); }
        else banner(`🐒 Khỉ có vẻ thích bạn hơn rồi (${p.tame}/3)`, "good", 2200);
      } else if (p.sulk) { p.sulk = false; p.stay = false; banner("🐒 Mít hết dỗi, lại lon ton theo bạn!", "good"); }
      save();
    },
  });
}
function updateMonkey(dt, t, frozen, pp) {
  const m = monkey.root, p = S.pet;
  let sp = 0;
  MK.bubbleT = Math.max(0, (MK.bubbleT || 0) - dt);
  if (!frozen) {
    if (p.tamed && !p.sulk) {
      p.hunger = Math.max(0, p.hunger - dt * MIN_PER_SEC * 0.045);
      if (p.hunger <= 0) { p.sulk = true; banner("😤 Mít đói quá nên dỗi, chạy về bìa rừng rồi! Đem đồ ăn ra dỗ nó.", "bad", 3500); SFX.play("monkey"); }
    }
    const follow = p.tamed && !p.sulk && !p.stay;
    let tx, tz, speed = 2.6;
    MK.inBasket = follow && G.riding;
    if (MK.inBasket) {
      // ride in the bicycle basket
      const f = G.facing; MK.x = pp.x + Math.sin(f) * 0.62; MK.z = pp.z + Math.cos(f) * 0.62;
      m.position.set(MK.x, pp.y + 0.82, MK.z); m.rotation.y = f; m.scale.setScalar(0.32);
      animateMonkey(monkey, t, 0);
    } else {
      m.scale.setScalar(0.55);
      if (follow) {
        const d = Math.hypot(pp.x - MK.x, pp.z - MK.z);
        if (d > 50 && !G.swim && H(pp.x, pp.z) > 0) { MK.x = pp.x - Math.sin(G.facing) * 3; MK.z = pp.z - Math.cos(G.facing) * 3; MK.fetch = null; }
        // fetch scrap / coconuts near the player
        MK.scan = (MK.scan || 0) - dt;
        if (!MK.fetch && MK.scan <= 0 && p.hunger > 10) {
          MK.scan = 0.8;
          const cand = [...trash.map((o) => ({ o, kind: "trash" })), ...coconuts.map((o) => ({ o, kind: "nut" }))]
            .filter(({ o }) => Math.hypot(o.x - pp.x, o.z - pp.z) < 12 && Math.hypot(o.x - MK.x, o.z - MK.z) < 10)
            .sort((a, b) => Math.hypot(a.o.x - MK.x, a.o.z - MK.z) - Math.hypot(b.o.x - MK.x, b.o.z - MK.z))[0];
          if (cand) MK.fetch = cand;
        }
        if (MK.fetch) {
          const o = MK.fetch.o, list = MK.fetch.kind === "trash" ? trash : coconuts;
          if (!list.includes(o)) MK.fetch = null;
          else {
            tx = o.x; tz = o.z; speed = 7;
            if (Math.hypot(o.x - MK.x, o.z - MK.z) < 0.7) {
              const id = MK.fetch.kind === "trash" ? o.id : "dua";
              if (inv.full(id)) { MK.bubble.userData.set("🎒"); MK.bubbleT = 1.5; }
              else {
                scene.remove(o.m); list.splice(list.indexOf(o), 1); inv.add(id);
                if (MK.fetch.kind === "trash") S.stats.scrap++;
                floatText(`🐒 +1 ${ITEMS[id].icon}`, "#ffd27a"); SFX.play("monkey");
                MK.bubble.userData.set(ITEMS[id].icon); MK.bubbleT = 1.2;
              }
              MK.fetch = null; MK.scan = 2.5;
            }
          }
        }
        if (!MK.fetch) {
          const bx = pp.x - Math.sin(G.facing) * 2.2 + Math.cos(G.facing) * 1.2, bz = pp.z - Math.cos(G.facing) * 2.2 - Math.sin(G.facing) * 1.2;
          if (H(bx, bz) > -0.25) { tx = bx; tz = bz; } else { tx = MK.x; tz = MK.z; }   // waits on the shore while you swim
          speed = Math.min(10, 2 + Math.hypot(tx - MK.x, tz - MK.z) * 1.6);
        }
        // warn about hidden snakes / wasp nests
        MK.warnT = (MK.warnT || 0) - dt;
        if (MK.warnT <= 0) {
          MK.warnT = 0.5;
          const sn = snakes.find((s) => s.state === "hide" && Math.hypot(s.x - pp.x, s.z - pp.z) < 9 && (s.warned || 0) < performance.now());
          const ne = nests.find((n) => !n.active && Math.hypot(n.x - pp.x, n.z - pp.z) < 13 && (n.warned || 0) < performance.now());
          const hz = sn || ne;
          if (hz) {
            hz.warned = performance.now() + 25000;
            if (sn) sn.reveal = 5;
            MK.bubble.userData.set("⚠️"); MK.bubbleT = 2.5; SFX.play("monkey");
            banner(sn ? "🐒 Mít kêu inh ỏi — có rắn núp gần đây!" : "🐒 Mít chỉ lên cây — tổ ong vò vẽ đó, đi vòng nha!", "warn", 2600);
          }
        }
        if (Math.hypot(pp.x - MK.x, pp.z - MK.z) < 6) change("mood", dt * 0.04, false);
      } else if (p.tamed && p.stay && !p.sulk) { tx = MK.stayAt?.x ?? MK.x; tz = MK.stayAt?.z ?? MK.z; }
      else {
        // wild / sulking: wander around the forest edge
        if (MK.tx === undefined || (Math.hypot(MK.tx - MK.x, MK.tz - MK.z) < 0.3 && (MK.wait -= dt) <= 0)) {
          MK.wait = 2 + Math.random() * 4; const a = Math.random() * 6.28, r = Math.random() * 10;
          MK.tx = MONKEY_HOME.x + Math.cos(a) * r; MK.tz = MONKEY_HOME.z + Math.sin(a) * r * 0.6;
          if (H(MK.tx, MK.tz) < 0.5) { MK.tx = MK.x; MK.tz = MK.z; }
        }
        tx = MK.tx; tz = MK.tz;
        if (Math.hypot(MONKEY_HOME.x - MK.x, MONKEY_HOME.z - MK.z) > 25) { tx = MONKEY_HOME.x; tz = MONKEY_HOME.z; speed = 6; }
      }
      const dx = tx - MK.x, dz = tz - MK.z, d = Math.hypot(dx, dz);
      if (d > 0.4) { sp = Math.min(speed, d * 4); MK.x += (dx / d) * sp * dt; MK.z += (dz / d) * sp * dt; m.rotation.y = angleLerp(m.rotation.y, Math.atan2(dx, dz), dt * 8); }
      else if (follow) m.rotation.y = angleLerp(m.rotation.y, Math.atan2(pp.x - MK.x, pp.z - MK.z), dt * 4);
      m.position.set(MK.x, ground(MK.x, MK.z), MK.z);
      animateMonkey(monkey, t, sp);
    }
  }
  if (MK.bubbleT <= 0) MK.bubble.userData.set(p.sulk ? "😤" : !p.tamed && Math.hypot(pp.x - MK.x, pp.z - MK.z) < 6 ? "🍌" : p.tamed && p.hunger < 25 ? "🍽️" : "");
  MK.bubble.position.set(MK.x, m.position.y + (MK.inBasket ? 0.8 : 1.5), MK.z);
}

/* ---------------- bicycle ---------------- */
function buildBike() {
  const g = new THREE.Group(), frameM = mat(0x1f7a5a, { metalness: 0.4, roughness: 0.4 }), dark = mat(0x222222), steel = mat(0xb9c0c6, { metalness: 0.8, roughness: 0.3 });
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const RH = V3(0, 0.36, -0.58), FH = V3(0, 0.36, 0.58), BB = V3(0, 0.32, -0.02), ST = V3(0, 0.86, -0.22), HD = V3(0, 0.9, 0.42);
  for (const [a, b] of [[RH, ST], [RH, BB], [BB, ST], [BB, HD], [ST, HD], [HD, FH]]) add(g, beamGeo(a, b, 0.028, 6), frameM, 0, 0, 0);
  add(g, beamGeo(V3(-0.32, 1.02, 0.38), V3(0.32, 1.02, 0.38), 0.022, 6), steel, 0, 0, 0);
  add(g, beamGeo(HD, V3(0, 1.02, 0.38), 0.025, 6), steel, 0, 0, 0);
  add(g, new THREE.BoxGeometry(0.16, 0.06, 0.3), dark, 0, 0.93, -0.24);
  const wheels = [RH, FH].map((p) => {
    const w = new THREE.Group(); w.position.copy(p); g.add(w);
    add(w, new THREE.TorusGeometry(0.34, 0.035, 6, 22), dark, 0, 0, 0).rotation.y = Math.PI / 2;
    for (let i = 0; i < 4; i++) add(w, new THREE.BoxGeometry(0.01, 0.66, 0.012), steel, 0, 0, 0).rotation.x = (i * Math.PI) / 4;
    return w;
  });
  const crank = new THREE.Group(); crank.position.copy(BB); g.add(crank);
  for (const s of [-1, 1]) { add(crank, new THREE.BoxGeometry(0.03, 0.03, 0.17), steel, s * 0.1, 0, s * 0.08); add(crank, new THREE.BoxGeometry(0.1, 0.03, 0.06), dark, s * 0.15, 0, s * 0.16); }
  // rattan basket
  const bk = new THREE.Group(); bk.position.set(0, 0.98, 0.66); g.add(bk);
  const rat = mat(0xc9a465, { roughness: 1 });
  add(bk, new THREE.BoxGeometry(0.4, 0.02, 0.3), rat, 0, -0.12, 0);
  for (const [x, z, w, d] of [[0, 0.15, 0.4, 0.02], [0, -0.15, 0.4, 0.02], [0.2, 0, 0.02, 0.3], [-0.2, 0, 0.02, 0.3]]) add(bk, new THREE.BoxGeometry(w, 0.24, d), rat, x, 0, z);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { g, wheels, crank };
}
const bike = buildBike();
function placeParkedBike() {
  if (!S.bike.own || G.riding) { if (!G.riding) scene.remove(bike.g); return; }
  bike.g.position.set(S.bike.x, ground(S.bike.x, S.bike.z), S.bike.z); bike.g.rotation.set(0, S.bike.rot, 0.12);
  scene.add(bike.g);
}
function buyBike() {
  change("money", -svc("tu", 300000));
  S.bike = { own: true, x: P.vua.x + 3.5, z: P.vua.z + 6, rot: 0 };
  placeParkedBike(); SFX.play("bell");
  toast("🚲 Có xe đạp rồi!", "Chiếc xe cũ chú Tư sửa lại đang dựng trước vựa. Lại gần nhấn B để lên xe, nhấn B lần nữa để xuống. Đạp xe nhanh gần gấp đôi đi bộ mà đỡ mệt.", "#1f7a5a");
  save();
}
function mountBike() {
  if (!S.bike.own || G.riding) return;
  const p = player.position;
  if (Math.hypot(S.bike.x - p.x, S.bike.z - p.z) > 3) { banner("🚲 Xe đang dựng ở chỗ khác (xem bản đồ).", "warn", 1800); return; }
  if (G.yoke || G.carry || G.wading) { banner("Không lên xe được lúc này.", "warn", 1500); return; }
  G.riding = true;
  p.set(S.bike.x, ground(S.bike.x, S.bike.z), S.bike.z); G.facing = S.bike.rot; player.rotation.y = G.facing;
  bike.g.position.set(0, 0, 0); bike.g.rotation.set(0, 0, 0); player.add(bike.g);
  SFX.play("bell");
}
function dismountBike(quiet) {
  if (!G.riding) return;
  G.riding = false;
  player.remove(bike.g);
  const p = player.position;
  S.bike.x = p.x; S.bike.z = p.z; S.bike.rot = G.facing;
  p.x += Math.cos(G.facing) * 0.8; p.z -= Math.sin(G.facing) * 0.8;
  placeParkedBike();
  if (!quiet) SFX.play("click");
}
function toggleBike() { if (G.riding) dismountBike(); else mountBike(); }

/* ---------------- extra hotspots for phase 2 ---------------- */
function phase2Spots(consider) {
  const pp = player.position;
  qPick.forEach((p) => consider({ x: p.x, z: p.z, y: p.y, r: 1.6, label: QUESTS[p.qid].action === "sweep" ? "Quét đống lá 🍂" : QUESTS[p.qid].action === "cat" ? "Bế mèo Mướp 🐈" : `Hái ${ITEMS[QUESTS[p.qid].item].icon} ${ITEMS[QUESTS[p.qid].item].name}`, act: () => collectQuestPick(p) }));
  if (S.quests.su2?.st === "active") {
    if (!G.yoke && S.quests.su2.trips < 2) consider({ x: WELL.x, z: WELL.z, r: 2, label: "Gánh nước (đôi thùng) 🪣", act: () => { setYoke(true); SFX.play("splash"); banner("🪣 Gánh lên lu sau chánh điện. Đi chậm, đừng chạy nhảy!", "", 2600); } });
    if (G.yoke) consider({ x: JAR.x, z: JAR.z, y: 14, r: 2.2, label: "Đổ nước vào lu", act: () => { setYoke(false); S.quests.su2.trips++; SFX.play("splash"); addXp("suc", 6); banner(S.quests.su2.trips >= 2 ? "💧 Đầy lu rồi! Báo Sư thầy." : "💧 Xong một chuyến! Xuống giếng gánh chuyến nữa.", "good"); save(); } });
  }
  OC_SPOTS.forEach((s, i) => { if (!S.oc.got.includes(i)) consider({ x: s.x, z: s.z, r: 1.5, label: "Bắt 🐌 ốc hương", act: () => pickOc(i) }); });
  consider({ x: SHRINE.x, z: SHRINE.z + 2.2, r: 2.2, label: () => (inv.count("nhang") ? "Thắp nhang ở Lăng Ông 🐋" : "Lăng Ông (cần 🪔 nhang)"), act: doShrine });
  if (!MK.inBasket && Math.hypot(MK.x - pp.x, MK.z - pp.z) < 3) consider({ x: MK.x, z: MK.z, r: 2.6, label: S.pet.tamed ? "Chơi với khỉ Mít 🐒" : inv.count("chuoi") ? `Cho khỉ ăn chuối 🍌 (${S.pet.tame}/3)` : "Khỉ hoang (cần 🍌 để làm quen)", act: petMenu });
  if (S.bike.own && !G.riding) consider({ x: S.bike.x, z: S.bike.z, r: 2.2, label: "Lên xe đạp 🚲 (B)", act: mountBike });
}

/* ---------------- swimming + riding helpers for updatePlayer ---------------- */
const SWIM_Y = -0.35;
function swimPose(ph, moving) {
  const s = Math.sin(ph), c = Math.cos(ph), k = moving ? 1 : 0.35;
  return pose({
    bodyRX: 1.28, headX: -1.05, torsoX: 0,
    lax: -2.5 + s * 0.6 * k, rax: -2.5 + s * 0.6 * k, laz: -0.35 - Math.max(0, c) * 0.9 * k, raz: 0.35 + Math.max(0, c) * 0.9 * k, le: -0.3 - Math.max(0, -c) * 1.2 * k, re: -0.3 - Math.max(0, -c) * 1.2 * k,
    lhx: Math.sin(ph * 2) * 0.35 * k, rhx: -Math.sin(ph * 2) * 0.35 * k, lk: 0.25, rk: 0.25,
  });
}
function ridePose(ph) {
  const s = Math.sin(ph), c = Math.cos(ph);
  return pose({ torsoX: 0.3, lhx: -1.15 + s * 0.45, rhx: -1.15 - s * 0.45, lk: 1.05 + c * 0.45, rk: 1.05 - c * 0.45, lax: -1.0, rax: -1.0, laz: 0.18, raz: -0.18, le: -0.35, re: -0.35, headX: -0.15 });
}

/* ======================================================================
   PHASE 2b — new jobs (net pulling, palm climbing + coconut cart, fishing,
   bike delivery), your own eatery (cook → serve → upgrade → hire), chapter end
   ====================================================================== */
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const FISH = ["canuc", "muc", "cathu", "camu"];
const fishCount = () => FISH.reduce((a, id) => a + inv.count(id), 0);
const fishValue = () => FISH.reduce((a, id) => a + inv.count(id) * sellPrice(id), 0);
function takeFish(n) { for (const id of FISH) while (n > 0 && inv.count(id)) { inv.take(id); n--; } }
function sellFish() {
  const v = fishValue(); FISH.forEach((id) => inv.take(id, inv.count(id)));
  change("money", v); S.stats.earned += v; addXp("buon", v / 5000); addAff("ba", 2); SFX.play("coin"); save();
}
const jobDone = () => (S.stats.jobs2 = (S.stats.jobs2 || 0) + 1);

/* ---------------- mini-game overlay ---------------- */
// Runs its own rAF loop; the world keeps animating behind it but the player can't move (an action is running).
function miniGame(cfg) {
  return new Promise((res) => {
    G.mini = true; keysClear();
    const ov = $("mgOv"), btn = $("mgBtn"), stage = $("mgStage");
    $("mgIcon").textContent = cfg.icon; $("mgTitle").textContent = cfg.title; $("mgHint").textContent = cfg.hint || "";
    btn.textContent = cfg.btn || "Nhấn!"; btn.style.display = cfg.noBtn ? "none" : ""; stage.innerHTML = "";
    const msg = (t, cls = "") => { const m = $("mgMsg"); m.textContent = t; m.className = cls; };
    msg("");
    ov.classList.remove("hidden");
    const st = { down: false, hit: false, key: null, t: 0, done: false };
    const isAct = (c) => c === "Space" || c === "KeyE" || c === "Enter";
    let api = null, raf = 0, last = performance.now();
    const kd = (e) => {
      e.stopImmediatePropagation();
      if (isAct(e.code)) { e.preventDefault(); if (!e.repeat) { st.down = true; st.hit = true; } }
      else if (/^Digit[1-9]$/.test(e.code)) st.key = +e.code.slice(5);
      else if (e.code === "Escape") finish(api && api.quit ? api.quit() : null, 0);
    };
    const ku = (e) => { e.stopImmediatePropagation(); if (isAct(e.code)) st.down = false; };
    const pd = (e) => { e.preventDefault(); st.down = true; st.hit = true; }, pu = () => (st.down = false);
    window.addEventListener("keydown", kd, true); window.addEventListener("keyup", ku, true);
    btn.addEventListener("pointerdown", pd); window.addEventListener("pointerup", pu);
    function finish(r, linger = 900) {
      if (st.done) return; st.done = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", kd, true); window.removeEventListener("keyup", ku, true);
      btn.removeEventListener("pointerdown", pd); window.removeEventListener("pointerup", pu);
      setTimeout(() => { ov.classList.add("hidden"); G.mini = false; keysClear(); res(r); }, linger);
    }
    api = cfg.setup(stage, st, finish, msg);
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (st.done) return;
      st.t += dt; api.tick(dt);
      st.hit = false; st.key = null;
      if (!st.done) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  });
}
function barEl(stage, label) {
  const w = document.createElement("div"); w.className = "mg-row";
  w.innerHTML = `<div class="mg-lbl"></div><div class="mg-bar"><i class="zone"></i><i class="fill"></i><b class="needle"></b></div>`;
  stage.appendChild(w);
  const L = w.querySelector(".mg-lbl"), Z = w.querySelector(".zone"), F = w.querySelector(".fill"), N = w.querySelector(".needle");
  L.textContent = label;
  return {
    label: (t) => (L.textContent = t),
    zone: (a, b) => { Z.style.left = `${a * 100}%`; Z.style.width = `${Math.max(0, b - a) * 100}%`; },
    fill: (x, col) => { F.style.width = `${clamp(x, 0, 1) * 100}%`; if (col) F.style.background = col; },
    needle: (x) => (N.style.left = `${clamp(x, 0, 1) * 100}%`),
    icon: (t) => { N.textContent = t; N.classList.toggle("ic", !!t); },
    hideNeedle: () => (N.style.display = "none"),
  };
}

/* ---------------- job: kéo lưới rùng with Chú Ba (early morning) ---------------- */
async function netJob() {
  if (stormBlock("chú Ba không ra biển kéo lưới")) return;
  if (S.jobs.netDay === S.day) { banner("Hôm nay kéo lưới xong rồi, mai ra sớm nha!", "warn"); return; }
  if (S.energy < 20) { banner("⚡ Mệt quá, kéo lưới không nổi đâu!", "warn"); return; }
  const n = NPC.ba, f = n.rot, sx = Math.sin(f), sz = Math.cos(f);
  const spot = { x: n.x + Math.cos(f) * 1.4, z: n.z - Math.sin(f) * 1.4, rot: f };
  spot.y = ground(spot.x, spot.z);
  const sea = new THREE.Vector3(n.x + sx * 22, 0.05, n.z + sz * 22), shore = new THREE.Vector3(spot.x + sx * 3, 0.05, spot.z + sz * 3);
  let pullK = 0, prog = 0;
  const rope = add(scene, new THREE.BufferGeometry(), mat(0xd9c79a), 0, 0, 0, { cast: false });
  const floats = Array.from({ length: 6 }, () => add(scene, new THREE.SphereGeometry(0.17, 8, 6), mat(0xff7a2a), 0, -50, 0, { cast: false }));
  const place = () => {
    const end = new THREE.Vector3().lerpVectors(sea, shore, prog);
    const hand = new THREE.Vector3(spot.x + sx * 0.55, spot.y + 1.0, spot.z + sz * 0.55);
    rope.geometry.dispose(); rope.geometry = beamGeo(hand, end, 0.03, 5);
    floats.forEach((fl, i) => fl.position.set(end.x + Math.cos(f) * (i - 2.5) * 1.3 + sx * Math.abs(i - 2.5) * 0.6, 0.06, end.z - Math.sin(f) * (i - 2.5) * 1.3 + sz * Math.abs(i - 2.5) * 0.6));
  };
  n.idle = "pull";
  startAction({
    name: "net", dur: Infinity, spot, cam: { yaw: 2.5, dist: 9, h: 1.3 }, snap: 8,
    onStart: place,
    pose: () => pose({ hipsDrop: 0.12, lhx: -0.55, lk: 0.7, rhx: 0.35, rk: 0.25, torsoX: -0.12 - pullK * 0.35, lax: -1.35 + pullK * 0.5, rax: -1.3 + pullK * 0.5, le: -0.25, re: -0.25, headX: -0.1 }),
    update(t, dt) { pullK = Math.max(0, pullK - dt * 2.5); },
  });
  const res = await miniGame({
    icon: "🌅", title: "Kéo lưới rùng cùng chú Ba", btn: "Hò dô ta! 💪",
    hint: "Nhấn Space / E (hoặc nút) đúng lúc kim vào vùng xanh để kéo. Hụt nhịp 4 lần là lưới tuột!",
    setup(stage, st, finish, msg) {
      const need = 8, lvl = skillLv("suc"); let good = 0, miss = 0, x = 0, dir = 1, cd = 0, w = 0, c = 0;
      const b = barEl(stage, ""), pb = barEl(stage, "Lưới vào bờ");
      pb.hideNeedle(); pb.fill(0, "#2fa36b");
      const newZone = () => { w = Math.max(0.1, 0.24 - good * 0.015 + 0.015 * (lvl - 1)); c = 0.15 + Math.random() * 0.7; b.zone(c - w / 2, c + w / 2); };
      newZone(); b.label(`Nhịp kéo 0/${need}`);
      msg("Chú Ba: \"Nghe chú hô nè — Hò dô!\"");
      return {
        tick(dt) {
          x += dir * (0.9 + good * 0.1) * dt; if (x > 1) { x = 1; dir = -1; } else if (x < 0) { x = 0; dir = 1; }
          b.needle(x); cd -= dt;
          if (!st.hit || cd > 0) return;
          cd = 0.25; change("energy", -1.8, false);
          if (Math.abs(x - c) <= w / 2) { good++; pullK = 1; prog = good / need; place(); SFX.play("splash"); msg(["Hò dô!", "Kéo nữa!", "Mạnh lên nào!", "Sắp vào bờ rồi!"][good % 4], "good"); newZone(); }
          else { miss++; SFX.play("error"); msg(`Hụt nhịp! (${miss}/4)`, "bad"); }
          b.label(`Nhịp kéo ${good}/${need}`); pb.fill(good / need);
          if (good >= need) finish({ good });
          else if (miss >= 4) finish({ good, fail: true });
        },
        quit: () => ({ good, fail: true }),
      };
    },
  });
  endAction(); n.idle = "stand";
  scene.remove(rope); rope.geometry.dispose(); floats.forEach((fl) => scene.remove(fl));
  S.jobs.netDay = S.day; jobDone(); if (!res.fail) tick("net");
  const g = res.good, pay = Math.round(((20000 + g * 10000) * (1 + 0.05 * (skillLv("suc") - 1))) / 1000) * 1000;
  change("money", pay); S.stats.earned += pay;
  const fish = {};
  if (g >= 4) fish.canuc = 2 + Math.floor(Math.random() * 2);
  if (g >= 6 && Math.random() < 0.7) fish.muc = 1;
  if (g >= 8) fish.cathu = 1;
  for (const [k, v] of Object.entries(fish)) inv.add(k, v);
  addXp("suc", 3 + g * 2); addXp("song", 4); addAff("ba", 4); change("mood", res.fail ? -2 : 6);
  SFX.play(res.fail ? "error" : "win");
  toast(res.fail ? "🌅 Lưới tuột mất một nửa…" : "🌅 Mẻ lưới đầy cá!", `Chú Ba chia cho bạn ${money(pay)}${Object.keys(fish).length ? " và " + Object.entries(fish).map(([k, v]) => `${ITEMS[k].icon}×${v}`).join(" ") : ""}. Kéo lưới rùng là nghề xưa của ngư dân Nha Trang: cả xóm cùng kéo lưới từ biển vào bờ lúc rạng sáng.`, "#0b6e8a");
  save();
}

/* ---------------- job: trèo hái dừa ---------------- */
function climbPalm(pl) {
  if (S.jobs.duaDay !== S.day) { S.jobs.duaDay = S.day; S.jobs.duaN = 0; }
  if (S.jobs.duaN >= 8) { banner("🌴 Hôm nay hái đủ rồi, để dừa non lớn tiếp nha.", "warn"); return; }
  if (S.energy < 15) { banner("⚡ Mệt quá, không trèo nổi.", "warn"); return; }
  const pp = player.position, dx = pp.x - pl.x, dz = pp.z - pl.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  const bx = pl.x + ux * 0.45, bz = pl.z + uz * 0.45, by = ground(bx, bz), topY = pl.cy - 1.6;
  const slip = S.energy < 30 && Math.random() < 0.3 - 0.05 * skillLv("suc");
  let dropped = false;
  startAction({
    name: "climb", dur: slip ? 3 : 6, spot: { x: bx, z: bz, y: by, rot: Math.atan2(-ux, -uz) }, cam: { yaw: 2.2, dist: 11, h: 2.5 }, snap: 10,
    pose: (t) => { const c = Math.sin(t * 7) * (t > 2.6 && t < 3.6 ? 0 : 1); return pose({ lax: -2.7 + c * 0.3, rax: -2.7 - c * 0.3, laz: 0.2, raz: -0.2, le: -0.5, re: -0.5, lhx: -1.1 + c * 0.4, rhx: -1.1 - c * 0.4, lk: 1.4, rk: 1.4, torsoX: 0.15 }); },
    update(t) {
      const k = slip ? smooth(0.2, 2.2, t) * 0.6 * (t < 2.4 ? 1 : 0) : smooth(0.2, 2.6, t) * (1 - smooth(3.6, 5.8, t));
      player.position.set(lerp(bx, pl.cx + ux * 0.45, k * 0.9), lerp(by, topY, k), lerp(bz, pl.cz + uz * 0.45, k * 0.9));
      if (!slip && !dropped && t > 2.9) {
        dropped = true;
        const n = 2 + (Math.random() < 0.4 ? 1 : 0);
        for (let i = 0; i < n; i++) dropCoconut(pl.x + (Math.random() - 0.5) * 2.6, pl.z + (Math.random() - 0.5) * 2.6, 300);
        S.jobs.duaN += n; tick("palm", n); SFX.play("thud"); banner(`🥥 Hái được ${n} trái! Xuống nhặt nha.`, "good", 1800);
      }
    },
    onEnd() {
      player.position.set(bx, by, bz);
      if (slip) hurt(14, "Tuột tay té từ cây dừa xuống! Lúc mệt đừng trèo cao.", "🌴", "fall");
      change("energy", -7); addXp("suc", 4); jobDone(); save();
    },
  });
}

/* ---------------- job: xe dừa — bargain with tourists ---------------- */
const CART = { x: 7.5, z: 65 };
{
  const y = H(CART.x, CART.z), g = new THREE.Group();
  add(g, new THREE.BoxGeometry(1.8, 0.5, 0.9), mat(0x2f8fb5), 0, 0.8, 0);
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), mat(0x333333), s * 0.7, 0.32, 0.47).rotation.x = Math.PI / 2;
  for (let i = 0; i < 7; i++) add(g, nutGeo, nutMat, -0.6 + (i % 4) * 0.4, 1.25 + Math.floor(i / 4) * 0.22, i % 2 ? 0.15 : -0.15);
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5), mat(0x888888), 0.75, 1.9, -0.35);
  add(g, new THREE.ConeGeometry(1.5, 0.6, 10, 1, true), mat(0xe2463a, { side: THREE.DoubleSide }), 0.75, 3.1, -0.35, { cast: false });
  g.position.set(CART.x, y, CART.z); scene.add(g);
  colliders.push({ x: CART.x, z: CART.z, r: 0.9 });
  shadeSpots.push([CART.x, CART.z - 0.5, 1.6]);
  const tag = labelSprite("🥥 Dừa tươi", { size: 0.8, bg: "rgba(47,163,107,.85)" }); tag.position.set(CART.x, y + 2.25, CART.z + 0.5); scene.add(tag);
}
const TOURISTS = [
  { who: "Du khách Tây ba lô", icon: "🎒", lo: 25000, hi: 40000, ask: "Hello! Coconut… bao nhiêu… tiền?", look: { shirt: 0xffffff, pants: 0x3d6fa8, hat: "cap", capColor: 0x2f6fd0, hair: 0xd9b26a } },
  { who: "Du khách Hàn Quốc", icon: "📸", lo: 22000, hi: 35000, ask: "Dừa này bao nhiêu một trái vậy bạn?", look: { shirt: 0xff9ad5, pants: 0xf4efe2, hat: "cap", capColor: 0xffffff, long: true } },
  { who: "Khách miền Bắc", icon: "🧳", lo: 18000, hi: 28000, ask: "Dừa bao nhiêu một quả thế em?", look: { shirt: 0x6fb6d9, pants: 0x2b2b2b, hat: "nonla" } },
  { who: "Cô bán vé số", icon: "🎫", lo: 12000, hi: 18000, ask: "Trời nóng quá, dừa nhiêu vậy con?", look: { shirt: 0xf6a84b, pants: 0x2b2b2b, hat: "nonla", outfit: "aodai", long: true } },
];
TOURISTS.forEach((ty) => { ty.rig = person(ty.look); ty.rig.root.visible = false; scene.add(ty.rig.root); });
const tBubble = emojiSprite("", 0.9); scene.add(tBubble);
function sellCoconuts() {
  if (stormBlock("du khách trốn hết vào khách sạn")) return;
  if (!inv.count("dua")) { banner("Cần 🥥 trái dừa để bán. Nhặt dưới gốc dừa hoặc trèo lên hái.", "warn"); return; }
  if (!open(7, 19)) { banner("Bán dừa từ 7:00 đến 19:00 thôi.", "warn"); return; }
  let cur = null, wait = 1.2, sold = 0, earned = 0;
  const front = { x: CART.x + 0.2, z: CART.z + 1.35 };
  const hide = () => { if (cur) { cur.rig.root.visible = false; hold(cur.rig, "R", null); cur = null; } tBubble.userData.set(""); };
  const away = (c) => { c.gx = c.x + (Math.random() < 0.5 ? -11 : 11); c.gz = CART.z + 6; c.st = "go"; c.t = 0; };
  function bargain(c) {
    const ty = c.ty, lv = skillLv("buon");
    const hint = lv >= 3 ? (c.max >= 30000 ? "Khách này có vẻ rộng rãi 💸" : c.max <= 18000 ? "Khách này có vẻ kỹ tính 🤏" : "Khách này trả giá vừa phải.")
      : lv >= 2 && c.max >= 25000 ? "Nhìn khách có vẻ dễ tính." : "";
    const deal = (p) => { inv.take("dua"); change("money", p); S.stats.earned += p; sold++; earned += p; tick("dua"); addXp("buon", 2 + p / 10000); change("mood", 1, false); SFX.play("coin"); tBubble.userData.set("😋"); hold(c.rig, "R", PROPS.coconut()); c.st = "drink"; c.t = 0; };
    const leave = (ic, line) => { tBubble.userData.set(ic); if (line) banner(`${ty.icon} ${ty.who}: "${line}"`, "warn", 1800); away(c); };
    const guard = () => setTimeout(() => { if (cur === c && c.st === "deal" && !menuOpen()) leave("🤷"); }, 0);
    const offer = (p) => {
      if (p <= c.max) { deal(p); return; }
      if (p - c.max <= 6000) {
        const cp = Math.max(10000, Math.floor(c.max / 1000) * 1000);
        openMenu({ icon: ty.icon, who: ty.who, title: `Bớt còn ${money(cp)} được không?`, text: "Khách cầm trái dừa lên ngắm nghía, có vẻ vẫn muốn mua.", onClose: guard,
          options: [{ label: `🤝 Ừ, bán ${money(cp)}`, fn: () => deal(cp) }, { label: "Không bớt được", sub: "Khách có thể bỏ đi", fn: () => (Math.random() < 0.35 ? deal(p) : leave("😒", "Thôi để chỗ khác vậy.")) }] });
        return;
      }
      leave("😤", "Đắt quá trời!");
    };
    tBubble.userData.set("❓");
    openMenu({
      icon: ty.icon, who: `${ty.who} · Xe dừa`, title: ty.ask, text: `Còn ${inv.count("dua")} trái trên xe.${hint ? " " + hint : ""}`, onClose: guard,
      options: [...[15000, 20000, 25000, 35000].map((p) => ({ label: `${money(p)} một trái`, fn: () => offer(p) })), { label: "🧺 Dọn sạp nghỉ", fn: () => { leave(""); endAction(); } }],
    });
  }
  startAction({
    name: "sellDua", dur: Infinity, cancel: true, cancelLabel: "Dọn sạp nghỉ", spot: { x: CART.x, z: CART.z - 1.2, y: ground(CART.x, CART.z - 1.2), rot: 0 }, cam: { yaw: 2.7, dist: 8, h: 1.4 },
    pose: (t) => pose({ torsoX: Math.sin(t * 1.5) * 0.02, rax: cur?.st === "deal" ? -0.9 : 0, re: cur?.st === "deal" ? -0.9 : -0.15 }),
    update(t, dt) {
      if (!cur) {
        if (!inv.count("dua") || !open(7, 19)) { endAction(); return; }
        if ((wait -= dt) > 0) return;
        const ty = TOURISTS[Math.floor(Math.random() * TOURISTS.length)];
        cur = { ty, rig: ty.rig, st: "come", t: 0, x: CART.x + (Math.random() < 0.5 ? -10 : 10), z: CART.z + 5.5, max: Math.round((ty.lo + Math.random() * (ty.hi - ty.lo)) / 1000) * 1000 };
        cur.rig.root.visible = true;
        return;
      }
      const c = cur, r = c.rig; c.t += dt;
      if (c.st === "come" || c.st === "go") {
        const tx = c.st === "come" ? front.x : c.gx, tz = c.st === "come" ? front.z : c.gz;
        const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
        if (d > 0.1) { c.x += (dx / d) * Math.min(d, 2.4 * dt); c.z += (dz / d) * Math.min(d, 2.4 * dt); r.root.rotation.y = Math.atan2(dx, dz); applyPose(r, walkPose(c.t * 7, 1, false), Math.min(1, dt * 10)); }
        r.root.position.set(c.x, ground(c.x, c.z), c.z);
        if (c.st === "go" && c.t > 1.5) tBubble.userData.set("");
        if (d <= 0.1) {
          if (c.st === "come") { c.st = "deal"; r.root.rotation.y = Math.PI; applyPose(r, STAND, 1); bargain(c); }
          else { hide(); wait = 2 + Math.random() * 3; return; }
        }
      } else if (c.st === "drink") {
        applyPose(r, pose({ rax: -1.75, raz: -0.45, re: -1.5, headX: -0.35 }), Math.min(1, dt * 8));
        if (c.t > 2.4) { hold(r, "R", null); away(c); }
      }
      tBubble.position.set(r.root.position.x, r.root.position.y + 2.6, r.root.position.z);
    },
    onEnd() {
      hide();
      if (sold) { toast("🥥 Dọn sạp", `Bán được ${sold} trái dừa, thu ${money(earned)}. Nước dừa tươi là thức uống quen thuộc trên bãi biển Trần Phú.`, "#2fa36b"); jobDone(); save(); }
    },
  });
}

/* ---------------- job: câu cá ở cầu tàu ---------------- */
const FISH_SPOTS = [{ x: -1.05, z: 95, rot: -Math.PI / 2 }, { x: 1.05, z: 90, rot: Math.PI / 2 }, { x: 0, z: 107.3, rot: 0 }];
const FISHDIFF = { canuc: 0.6, muc: 0.85, cathu: 1.05, camu: 1.35 };
const fishLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
fishLine.visible = false; fishLine.frustumCulled = false; scene.add(fishLine);
const bobber = add(scene, new THREE.SphereGeometry(0.09, 8, 6), mat(0xff3b2f), 0, -50, 0, { cast: false });
function rodProp() {
  const g = new THREE.Group(), rod = add(g, new THREE.CylinderGeometry(0.012, 0.026, 2.4, 5), mat(0x9a7a3a), 0, 0.9, 0.4);
  rod.rotation.x = 0.55;
  const tip = new THREE.Object3D(); tip.position.set(0, 1.2, 0); rod.add(tip); g.userData.tip = tip;
  return g;
}
const goldenHour = () => { const h = S.min / 60; return (h >= 5 && h < 7.5) || (h >= 16.5 && h < 19); };
function rollFish() {
  const lv = skillLv("song"), w = { canuc: 55, muc: 22, cathu: 16 + lv * 2, camu: (goldenHour() ? 9 : 4) + lv };
  let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(w)) if ((r -= v) < 0) return k;
  return "canuc";
}
async function goFish(sp) {
  if (stormBlock("ra cầu tàu câu cá nguy hiểm lắm")) return;
  if (!inv.count("cancau")) { banner("Cần 🎣 cần câu. Mua ở Tạp hóa Cô Lan.", "warn"); return; }
  if (S.energy < 6) { banner("⚡ Mệt quá, nghỉ chút rồi câu.", "warn"); return; }
  const y = ground(sp.x, sp.z, 2), bob = new THREE.Vector3(sp.x + Math.sin(sp.rot) * 7, 0.02, sp.z + Math.cos(sp.rot) * 7);
  const rod = rodProp(), tip = new THREE.Vector3();
  let dip = 0, tug = 0;
  startAction({
    name: "fish", dur: Infinity, spot: { x: sp.x, z: sp.z, y, rot: sp.rot }, cam: { yaw: 2.6, dist: 8, h: 1.6 }, snap: 8,
    onStart() { hold(rig, "R", rod); fishLine.visible = true; },
    pose: () => pose({ rax: -0.9 - tug * 0.5, raz: -0.1, re: -0.6, lax: -0.7, laz: 0.3, le: -0.9, torsoX: -0.05 - tug * 0.15 }),
    update(t) {
      bobber.position.set(bob.x, 0.02 + Math.sin(t * 2.4) * 0.03 - dip * 0.15, bob.z);
      rod.userData.tip.getWorldPosition(tip);
      const a = fishLine.geometry.attributes.position; a.setXYZ(0, tip.x, tip.y, tip.z); a.setXYZ(1, bobber.position.x, bobber.position.y, bobber.position.z); a.needsUpdate = true;
    },
  });
  const res = await miniGame({
    icon: "🎣", title: "Câu cá ở cầu tàu", btn: "Giật / Giữ cần",
    hint: "Chờ phao chìm rồi nhấn ngay. Khi cá kéo: GIỮ Space/E để đẩy vùng xanh lên, thả ra cho nó trôi về — giữ con cá nằm trong vùng xanh!",
    setup(stage, st, finish, msg) {
      let ph = "wait", wt = (2 + Math.random() * 4.5) * (goldenHour() ? 0.6 : 1), win = 0, kind = null;
      const zw = 0.26 + 0.02 * (skillLv("song") - 1);
      let zx = 0.3, zv = 0, fx = 0.5, fv = 0, prog = 0.3;
      const b = barEl(stage, "Chờ cá cắn câu… 🌊"), pb = barEl(stage, "Kéo cá lên");
      b.zone(0, 0); b.hideNeedle(); pb.hideNeedle(); pb.fill(0.3, "#2fa36b");
      msg(goldenHour() ? "Giờ này cá ăn mạnh lắm!" : "Ngồi yên… chờ phao chìm.");
      return {
        tick(dt) {
          if (ph === "wait") {
            wt -= dt;
            if (st.hit) { wt += 1.5; msg("Giật sớm quá, cá giật mình! Chờ thêm chút…", "bad"); SFX.play("error"); }
            if (wt <= 0) { ph = "bite"; win = 0.9 + 0.08 * (skillLv("song") - 1); kind = rollFish(); SFX.play("splash"); msg("❗ CÁ CẮN! NHẤN NGAY!", "good"); b.label("❗❗❗"); }
          } else if (ph === "bite") {
            win -= dt; dip = 0.6 + Math.sin(st.t * 30) * 0.4;
            if (st.hit) { ph = "reel"; b.label(`Có cá! Giữ để kéo vùng xanh theo con cá`); b.icon("🐟"); b.needle(fx); msg(""); }
            else if (win <= 0) { dip = 0; msg("Cá ăn mồi rồi chạy mất… 😅", "bad"); finish({ kind: null }); }
          } else {
            const diff = FISHDIFF[kind];
            fv += (Math.random() - 0.5) * 7 * diff * dt; fv *= 0.985; fx += fv * dt * 2 * diff;
            if (fx < 0.04 || fx > 0.96) { fv = -fv * 0.8; fx = clamp(fx, 0.04, 0.96); }
            zv += (st.down ? 2.6 : -2.2) * dt; zv *= 0.94; zx += zv * dt;
            if (zx < 0) { zx = 0; zv = 0; } if (zx > 1 - zw) { zx = 1 - zw; zv = 0; }
            const inZone = fx > zx && fx < zx + zw;
            b.zone(zx, zx + zw); b.needle(fx); tug = inZone ? 1 : 0.4; dip = 1;
            prog += (inZone ? 0.3 : -0.2) * dt; pb.fill(prog);
            if (prog >= 1) { msg(`Dính rồi! ${ITEMS[kind].icon} ${ITEMS[kind].name}`, "good"); SFX.play("pickup"); finish({ kind }); }
            else if (prog <= 0) { msg("Cá giãy tuột lưỡi rồi! 😩", "bad"); finish({ kind: null }); }
          }
        },
        quit: () => ({ kind: null }),
      };
    },
  });
  endAction(); hold(rig, "R", null); fishLine.visible = false; bobber.position.y = -50;
  change("energy", -3, false);
  if (res && res.kind) {
    const k = res.kind;
    if (inv.full(k)) banner("🎒 Túi đầy, đành thả cá về biển.", "warn");
    else {
      inv.add(k); S.jobs.fish = (S.jobs.fish || 0) + 1; jobDone(); tick("fish"); addXp("song", 3); change("mood", k === "camu" ? 10 : 3);
      if (!S.found["fish_" + k]) { S.found["fish_" + k] = 1; toast(`${ITEMS[k].icon} Lần đầu câu được ${ITEMS[k].name}!`, ITEMS[k].desc, "#0b6e8a"); }
      else floatText(`+1 ${ITEMS[k].icon}`);
    }
  }
  save();
}

/* ---------------- job: giao hàng bằng xe đạp (Cô Lan) ---------------- */
const DROPS = [
  { name: "Nhà trọ Hải Âu", x: P.tro.x + 2.6, z: P.tro.z + 5.6 },
  { name: "Trạm y tế", x: P.yte.x - 2.5, z: P.yte.z + 5 },
  { name: "Vựa ve chai chú Tư", x: P.vua.x + 1, z: P.vua.z + 5 },
  { name: "Bãi thuyền thúng", x: P.fishing.x + 4, z: P.fishing.z - 4 },
  { name: "Chân bậc thang chùa Long Sơn", x: WELL.x + 3, z: WELL.z + 2.5 },
  { name: "Tháp Bà Po Nagar", x: P.altar.x, z: P.altar.z + 6 },
  { name: "Quán bún Dì Năm", x: P.quan.x, z: P.quan.z + 6.5 },
  { name: "Đầu cầu tàu", x: 0, z: 84 },
];
const GOODS = [["📦", "Thùng mì gói"], ["🧃", "Lốc nước suối"], ["🍚", "Bao gạo 10kg"], ["🥚", "Khay trứng gà"], ["🧴", "Thùng nước mắm"], ["🍞", "Bịch bánh mì"]];
const dropMark = new THREE.Group();
{
  const beam = add(dropMark, new THREE.CylinderGeometry(0.5, 0.9, 16, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x6fd3ff, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 8, 0, { cast: false, receive: false });
  void beam;
  const s = emojiSprite("📦", 1.2, false); s.position.y = 2.2; dropMark.add(s); dropMark.userData.s = s;
  dropMark.visible = false; scene.add(dropMark);
}
const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.4), mat(0xc49a6c));
parcel.position.set(0, 0.55, -0.42); parcel.castShadow = true;
function syncDeliver() {
  const d = S.deliver;
  dropMark.visible = !!d.on;
  if (d.on) dropMark.position.set(d.x, ground(d.x, d.z), d.z);
  if (d.on) rig.torso.add(parcel); else rig.torso.remove(parcel);
}
function deliverOffer() {
  const d = S.deliver;
  if (d.day !== S.day) { d.day = S.day; d.n = 0; }
  if (d.n >= 6) { banner("Cô Lan: \"Hôm nay hết đơn rồi con, mai ghé nghen!\"", "warn"); return; }
  const from = { x: NPC.lan.x, z: NPC.lan.z };
  const cands = DROPS.filter((x) => Math.hypot(x.x - from.x, x.z - from.z) > 20);
  const dst = cands[Math.floor(Math.random() * cands.length)], gd = GOODS[Math.floor(Math.random() * GOODS.length)];
  const dist = Math.hypot(dst.x - from.x, dst.z - from.z), limit = Math.round(dist / 6.5 + 14), pay = Math.round(((10000 + dist * 420) * (G.raining ? 1.3 : 1)) / 1000) * 1000;
  openMenu({
    icon: gd[0], who: `Đơn giao hàng · Cô Lan · hôm nay ${d.n}/6`, title: `Giao ${gd[1]} tới ${dst.name}`,
    text: `Đường chim bay ~${Math.round(dist)}m. Giao trong ${limit} giây để được trọn ${money(pay)}, giao sớm có thưởng thêm. Trễ hạn chỉ được nửa tiền. Điểm giao có cột sáng xanh và 📦 trên bản đồ.`,
    options: [
      { label: "🚲 Nhận đơn", disabled: inv.full("kienhang"), fn: () => {
        Object.assign(d, { on: true, x: dst.x, z: dst.z, name: dst.name, goods: gd[1], icon: gd[0], limit, t: 0, pay, late: false });
        inv.add("kienhang"); syncDeliver(); SFX.play("bell");
        banner(`📦 Giao ${gd[1]} tới ${dst.name} trong ${limit} giây! (B để lên xe)`, "good", 3500); save();
      } },
      { label: "Để sau" },
    ],
  });
}
function deliverDrop() {
  const d = S.deliver, left = d.limit - d.t;
  const pay = Math.round((left >= 0 ? d.pay * (1 + Math.min(0.5, left / d.limit)) : d.pay * 0.5) / 1000) * 1000;
  inv.take("kienhang"); d.on = false; d.n++; syncDeliver(); tick("deliver");
  change("money", pay); S.stats.earned += pay; addXp("buon", 4); addXp("suc", 2); addAff("lan", 2); jobDone();
  SFX.play("coin");
  toast(left >= 0 ? "📦 Giao hàng đúng hẹn!" : "📦 Giao trễ…", `${d.goods} đã tới ${d.name}. Nhận ${money(pay)}${left >= 0 ? ` (dư ${Math.ceil(left)} giây)` : ""}. ${d.n < 6 ? "Quay lại Cô Lan nhận đơn mới." : "Hôm nay hết đơn rồi."}`, "#2f8fb5");
  save();
}
function updateDeliver(dt, t) {
  const d = S.deliver;
  if (!d.on) return;
  d.t += dt;
  if (!d.late && d.t > d.limit) { d.late = true; banner("⏰ Trễ hạn rồi! Giao nhanh vẫn được nửa tiền.", "warn", 2400); }
  dropMark.userData.s.position.y = 2.2 + Math.sin(t * 3) * 0.2;
}

/* ---------------- your own eatery ---------------- */
const DISHES = {
  bun: { id: "bun", name: "Bún chả cá", icon: "🍜", prop: "🍜", price: 30000, steps: [
    { k: "time", short: "Trụng bún", label: "Trụng bún — nhấn khi kim vào vùng xanh", speed: 1.15, w: 0.2 },
    { k: "pick", short: "Xếp chả", label: "Xếp topping", need: ["chachien", "chahap", "hanh"] },
    { k: "hold", short: "Chan nước dùng", label: "Giữ để chan nước dùng, thả tay đúng vạch xanh", rate: 0.5, target: 0.74, w: 0.12 }] },
  banhcanh: { id: "banhcanh", name: "Bánh canh chả cá", icon: "🥣", prop: "🍜", price: 35000, steps: [
    { k: "time", short: "Trụng bánh canh", label: "Trụng sợi bánh canh — nhấn đúng lúc", speed: 1.35, w: 0.18 },
    { k: "pick", short: "Xếp topping", label: "Xếp topping", need: ["chachien", "trung", "hanh"] },
    { k: "hold", short: "Chan nước dùng", label: "Nước dùng sệt — giữ rồi thả đúng vạch", rate: 0.42, target: 0.82, w: 0.11 }] },
  nem: { id: "nem", name: "Nem nướng Ninh Hòa", icon: "🍢", prop: "🍢", price: 30000, steps: [
    { k: "time", short: "Nướng mặt 1", label: "Nướng nem trên than — lật đúng lúc vàng đều", speed: 1.3, w: 0.2 },
    { k: "time", short: "Nướng mặt 2", label: "Lật mặt còn lại — than đang hồng, nhanh tay!", speed: 1.75, w: 0.17 },
    { k: "pick", short: "Dọn kèm", label: "Dọn kèm", need: ["rau", "banhtrang", "nuocsot"] }] },
};
const TOPS = { chachien: "🟤 Chả chiên", chahap: "⚪ Chả hấp", hanh: "🌱 Hành lá", trung: "🥚 Trứng cút", rau: "🥬 Rau sống", banhtrang: "🫓 Bánh tráng", nuocsot: "🥣 Nước chấm nem", ot: "🌶️ Ớt", tom: "🦐 Tôm khô", sua: "🪼 Sứa", chanh: "🍋 Chanh", dauphong: "🥜 Đậu phộng" };
const shopDishes = () => ["bun", ...(S.shop.up.banhcanh ? ["banhcanh"] : []), ...(S.shop.up.nem ? ["nem"] : [])];
const RENT = 1500000, WAGE = 60000, HIRE = 100000;
function cookStep(box, s, easy, msg) {
  if (s.k === "time") {
    const b = barEl(box, s.label), w = Math.min(0.45, s.w * easy), c = 0.2 + Math.random() * 0.6;
    b.zone(c - w / 2, c + w / 2);
    let x = 0, dir = 1;
    return { tick(dt, st) {
      x += dir * s.speed * dt; if (x > 1) { x = 1; dir = -1; } else if (x < 0) { x = 0; dir = 1; }
      b.needle(x);
      if (!st.hit) return null;
      const d = Math.abs(x - c), r = d <= w / 2 ? 1 - 0.35 * (d / (w / 2)) : Math.max(0, 0.4 - (d - w / 2) * 2.5);
      msg(r > 0.8 ? "Chuẩn!" : r > 0.5 ? "Được!" : "Lệch rồi…", r > 0.5 ? "good" : "bad");
      return r;
    } };
  }
  if (s.k === "hold") {
    const b = barEl(box, s.label), w = Math.min(0.26, s.w * easy);
    b.zone(s.target - w / 2, s.target + w / 2); b.hideNeedle();
    let f = 0, on = false;
    return { tick(dt, st) {
      if (st.down) {
        on = true; f += s.rate * dt; b.fill(f, f > s.target + w / 2 ? "#d9534f" : "#e8b07a");
        if (f >= 1) { msg("Tràn tô rồi!", "bad"); return 0.1; }
        return null;
      }
      if (!on) return null;
      const d = Math.abs(f - s.target), r = d <= w / 2 ? 1 - 0.35 * (d / (w / 2)) : Math.max(0.1, 0.5 - (d - w / 2) * 2.5);
      msg(r > 0.8 ? "Vừa khéo!" : r > 0.5 ? "Ổn!" : f < s.target ? "Ít nước quá…" : "Nhiều quá…", r > 0.5 ? "good" : "bad");
      return r;
    } };
  }
  const opts = shuffle([...s.need, ...shuffle(Object.keys(TOPS).filter((k) => !s.need.includes(k))).slice(0, 6 - s.need.length)]);
  const wrap = document.createElement("div"); wrap.className = "mg-row";
  wrap.innerHTML = `<div class="mg-lbl">${s.label} (công thức: ${s.need.map((k) => TOPS[k].split(" ")[0]).join(" + ")})</div><div class="mg-pick">${opts.map((k, j) => `<button><span>${j + 1}</span>${TOPS[k]}</button>`).join("")}</div>`;
  box.appendChild(wrap);
  const btns = [...wrap.querySelectorAll("button")], chosen = new Set();
  let wrong = 0, res = null, tt = 0;
  const choose = (j) => {
    const k = opts[j]; if (!k || chosen.has(k) || res != null) return;
    chosen.add(k); const ok = s.need.includes(k);
    btns[j].classList.add(ok ? "ok" : "bad"); SFX.play(ok ? "click" : "error"); if (!ok) wrong++;
    if (s.need.every((n) => chosen.has(n))) res = Math.max(0.15, (1 - wrong * 0.3) * clamp(1.15 - tt * 0.07, 0.6, 1));
    else if (wrong >= 3) res = 0.15;
  };
  btns.forEach((b, j) => (b.onclick = () => choose(j)));
  return { tick(dt, st) {
    tt += dt; if (st.key) choose(st.key - 1);
    if (res == null) return null;
    msg(res > 0.8 ? "Đẹp mắt!" : res > 0.5 ? "Được!" : "Lộn xộn quá…", res > 0.5 ? "good" : "bad");
    return res;
  } };
}
function cookGame(d) {
  const easy = (S.shop.up.noi ? 1.3 : 1) * (1 + 0.08 * (skillLv("nau") - 1));
  return miniGame({
    icon: d.icon, title: `Nấu ${d.name}`, btn: "🍳 Thao tác (Space / E)",
    hint: "Space / E / nút bấm để thao tác · phím số để chọn topping · Esc để bỏ dở",
    setup(stage, st, finish, msg) {
      const bar = document.createElement("div"); bar.className = "mg-steps"; stage.appendChild(bar);
      bar.innerHTML = d.steps.map((s, k) => `<span>${k + 1}. ${s.short}</span>`).join("");
      const box = document.createElement("div"); stage.appendChild(box);
      const scores = []; let i = -1, cur = null, wait = 0;
      const next = () => {
        i++; [...bar.children].forEach((e, k) => (e.className = k < i ? "done" : k === i ? "cur" : ""));
        box.innerHTML = ""; cur = null;
        if (i >= d.steps.length) {
          const q = scores.reduce((a, b) => a + b, 0) / scores.length;
          msg(`${q > 0.8 ? "🌟 Tuyệt hảo!" : q > 0.55 ? "👍 Ngon!" : q > 0.35 ? "🙂 Tạm được" : "😖 Hỏng rồi…"} (${Math.round(q * 100)}%)`, q > 0.55 ? "good" : "bad");
          finish(q, 1100); return;
        }
        cur = cookStep(box, d.steps[i], easy, msg);
      };
      next();
      return {
        tick(dt) {
          if (wait > 0) { wait -= dt; if (wait <= 0) next(); return; }
          if (!cur) return;
          const r = cur.tick(dt, st);
          if (r != null) { scores.push(r); SFX.play(r > 0.5 ? "correct" : "wrong"); cur = null; wait = 0.55; }
        },
        quit: () => null,
      };
    },
  });
}

// the lot between Dì Năm's eatery and the inn
const LOT = { x: 30, z: 64 }, LOTY = H(LOT.x, LOT.z);
function boardTex(text, bg, fg = "#fff") {
  return canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg; g.font = "800 40px Manrope, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 3);
  });
}
const lotSign = new THREE.Group();
{
  add(lotSign, new THREE.CylinderGeometry(0.07, 0.07, 2.2, 6), mat(0x6b4a2a), 0, 1.1, 3);
  add(lotSign, new THREE.PlaneGeometry(2.6, 0.55), new THREE.MeshStandardMaterial({ map: boardTex("CHO THUÊ MẶT BẰNG", "#f2b52e", "#3a2a10"), side: THREE.DoubleSide }), 0, 1.9, 3.06, { cast: false });
  for (const [x, z] of [[-3.8, -2.8], [3.8, -2.8], [-3.8, 2.8], [3.8, 2.8]]) add(lotSign, new THREE.CylinderGeometry(0.05, 0.05, 0.7, 5), mat(0xd9c79a), x, 0.35, z);
  lotSign.position.set(LOT.x, LOTY, LOT.z); scene.add(lotSign);
  colliders.push({ x: LOT.x, z: LOT.z + 3, r: 0.15 });
}
const STALL = { tables: [], col: [], bulbs: [], built: false, stove: { x: LOT.x - 1.6, z: LOT.z - 1.15 }, counter: { x: LOT.x + 1.6, z: LOT.z - 1.15 }, plat: { cx: LOT.x, cz: LOT.z, hw: 4, hd: 3, y: LOTY + 0.2 } };
const stall = new THREE.Group();
stall.position.set(LOT.x, LOTY, LOT.z); stall.visible = false; scene.add(stall);
{
  const g = stall;
  add(g, new THREE.BoxGeometry(8, 0.8, 6), mat(0xcdbfa6), 0, -0.2, 0);
  for (const [px, pz] of [[-3.8, -2.8], [3.8, -2.8], [-3.8, 2.8], [3.8, 2.8]]) { add(g, new THREE.CylinderGeometry(0.1, 0.1, 3, 6), mat(0x6b4a2a), px, 1.7, pz); STALL.col.push({ x: LOT.x + px, z: LOT.z + pz, r: 0.2 }); }
  const stripes = canvasTex(64, 64, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#fff6d6" : "#e2463a"; c.fillRect(i * 8, 0, 8, 64); } });
  STALL.roof = add(g, new THREE.BoxGeometry(8.6, 0.1, 6.6), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.8, transparent: true }), 0, 3.25, 0);
  STALL.roof.rotation.x = -0.05;
  STALL.signMat = new THREE.MeshStandardMaterial({ map: boardTex("BÚN CHẢ CÁ HAI BÀN TAY", "#0b6e8a", "#fff6d6"), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
  STALL.signMat.emissiveMap = STALL.signMat.map;
  add(g, new THREE.PlaneGeometry(5, 0.8), STALL.signMat, 0, 2.75, 3.08, { cast: false });
  // counter with the stock pot, bowls and herbs
  add(g, new THREE.BoxGeometry(6, 1, 0.9), mat(0xe2463a), 0, 0.7, -2.25);
  add(g, new THREE.BoxGeometry(6.2, 0.08, 1), mat(0xd9dde0, { metalness: 0.6, roughness: 0.3 }), 0, 1.24, -2.25);
  add(g, new THREE.CylinderGeometry(0.5, 0.45, 0.6, 14), mat(0xb9c0c6, { metalness: 0.8, roughness: 0.3 }), -1.6, 1.58, -2.3);
  for (let i = 0; i < 4; i++) add(g, new THREE.CylinderGeometry(0.2, 0.13, 0.1, 12), mat(0xf6f4ee), 0.2, 1.33 + i * 0.1, -2.3);
  add(g, new THREE.BoxGeometry(0.8, 0.25, 0.5), mat(0x5cae4a), 1.6, 1.4, -2.3);
  for (let x = -2.5; x <= 2.5; x += 1) STALL.col.push({ x: LOT.x + x, z: LOT.z - 2.25, r: 0.55 });
  // string of bulbs (lit by the "den" upgrade)
  STALL.bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffc56b, emissiveIntensity: 0 });
  for (let i = 0; i < 9; i++) add(g, new THREE.SphereGeometry(0.08, 6, 5), STALL.bulbMat, -3.6 + i * 0.9, 3.0 - Math.sin((i / 8) * Math.PI) * 0.25, 3.0, { cast: false });
  // low plastic tables + stools (tables 3 & 4 come with upgrades)
  const stoolG = new THREE.CylinderGeometry(0.2, 0.25, 0.45, 10).translate(0, 0.22, 0), stoolM = [mat(0xd8342c, { roughness: 0.5 }), mat(0x2f6fd0, { roughness: 0.5 })];
  [[-2, 0.1], [2, 0.1], [-2, 1.85], [2, 1.85]].forEach(([tx, tz], ti) => {
    const tg = new THREE.Group(); g.add(tg);
    add(tg, new THREE.BoxGeometry(1.5, 0.06, 0.85), mat(0xd9dde0, { metalness: 0.6, roughness: 0.3 }), tx, 0.67, tz);
    add(tg, new THREE.CylinderGeometry(0.05, 0.08, 0.45, 6), mat(0x888888), tx, 0.43, tz);
    const seats = [];
    for (const [sz, rot] of [[-0.8, 0], [0.8, Math.PI]]) { add(tg, stoolG, stoolM[(ti + seats.length) % 2], tx, 0.07, tz + sz); seats.push({ x: LOT.x + tx, z: LOT.z + tz + sz, y: LOTY + 0.2, rot, taken: false }); }
    STALL.tables.push({ g: tg, seats, collider: { x: LOT.x + tx, z: LOT.z + tz, r: 0.62 }, col: false });
  });
}
const stallSteam = W.emitter(new THREE.Vector3(LOT.x - 1.6, LOTY + 2, LOT.z - 2.3), { count: 8, rise: 1, size: 0.35 });
stallSteam.on = false;
const helper = person({ shirt: 0xffd166, pants: 0x2b3a55, hat: "cap", capColor: 0xe2463a });
nameTag(helper, "Bé Tí · Phụ quán", "rgba(226,70,58,.85)");
helper.root.position.set(LOT.x + 3.2, LOTY + 0.2, LOT.z - 1.4); helper.root.visible = false; scene.add(helper.root);
function syncStall() {
  const own = !!S.shop.own;
  stall.visible = own; lotSign.visible = !own;
  if (own && !STALL.built) { STALL.built = true; colliders.push(...STALL.col); PLATFORMS.push(STALL.plat); }
  STALL.tables.forEach((t, i) => { const on = own && i < S.shop.tables; t.g.visible = on; if (on && !t.col) { t.col = true; colliders.push(t.collider); } });
}
// customers of your eatery
const SH = { on: false, spawn: 2, served: 0, earned: 0, missed: 0, pending: [], customers: [] };
for (let i = 0; i < 4; i++) {
  const r = person({ shirt: [0x9b5de5, 0x00a8a8, 0xf15bb5, 0x5c8a3a][i], pants: [0x2b2b2b, 0x24384a, 0x3d6fa8, 0x4a3a2a][i], hat: [null, "cap", "nonla", "bun"][i], long: i === 2, capColor: 0xffd166 });
  r.root.visible = false; scene.add(r.root);
  const b = emojiSprite("", 0.9); scene.add(b);
  const barC = document.createElement("canvas"); barC.width = 64; barC.height = 10;
  const barT = new THREE.CanvasTexture(barC), bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: barT, depthTest: false, transparent: true }));
  bar.scale.set(0.8, 0.12, 1); bar.renderOrder = 16; bar.visible = false; scene.add(bar);
  SH.customers.push({ rig: r, bubble: b, bar, barC, barT, state: "off", seat: null, order: null, patience: 0, pat0: 55, t: 0, x: 0, z: 0, bowl: null, claimed: false });
}
function rentMenu() {
  const has = inv.count("congthuc") > 0;
  openMenu({
    icon: "🏪", who: "Mặt bằng cho thuê · Bà Sáu", title: "Mở quán của riêng bạn?",
    text: `Mặt bằng nhỏ giữa quán Dì Năm và nhà trọ. Bà Sáu cho thuê kèm bàn ghế, quầy, nồi niêu: ${money(RENT)} (trả một lần). Cần có công thức nước dùng của Dì Năm.`,
    options: [
      { label: `🔑 Thuê và mở quán — ${money(RENT)}`, sub: !has ? "Thiếu 📜 Công thức nước dùng (nhiệm vụ \"Phụ Dì Năm ba ca\")" : S.money < RENT ? `Còn thiếu ${money(RENT - S.money)}` : "Bắt đầu sự nghiệp chủ quán!", disabled: !has || S.money < RENT, fn: rentShop },
      { label: "Để sau" },
    ],
  });
}
async function rentShop() {
  change("money", -RENT);
  Object.assign(S.shop, { own: true, stock: 10, payDay: S.day });
  SFX.play("win");
  await fade("🏪 Quán của bạn!", 2200, "Bà Sáu trao chìa khóa, Dì Năm qua phụ dọn bàn ghế, chú Tư treo giùm tấm bảng hiệu…");
  syncStall(); addAff("sau", 8); addAff("nam", 8);
  toast("🏪 Bún chả cá Hai Bàn Tay", "Ra quầy (E) để mở bán. Khách ngồi xuống thì vào bếp nấu đúng món rồi bưng ra. Tặng kèm 10 phần nguyên liệu để bắt đầu!", "#e2463a");
  save();
}
function myShopMenu() {
  const sh = S.shop;
  openMenu({
    icon: "🏪", who: `Quán của bạn · ⭐ Danh tiếng ${Math.round(sh.rep)}/100`, title: SH.on ? "Quán đang bán" : "Bún chả cá Hai Bàn Tay",
    text: () => `🥡 Nguyên liệu: ${sh.stock} phần · 🐟 Nước dùng cá tươi: ${sh.fresh} tô · 🍜 Đã bán: ${sh.served} tô · 💰 ${money(S.money)} · Thực đơn: ${shopDishes().map((k) => DISHES[k].icon).join(" ")}`,
    options: () => [
      SH.on ? { label: "🔒 Đóng quán nghỉ", fn: () => endShop(true) }
        : { label: "🔓 Mở bán (6:00–21:00)", sub: !open(6, 21) ? "Ngoài giờ bán" : !sh.stock ? "Cần nhập nguyên liệu trước" : JOB.on ? "Đang làm ca ở quán Dì Năm" : S.energy < 10 ? "Mệt quá" : "Khách tới gọi món, bạn nấu ở bếp rồi bưng ra", disabled: !open(6, 21) || !sh.stock || JOB.on || S.energy < 10, fn: startShop },
      { label: `🛒 Nhập 10 phần nguyên liệu — ${money(svc("lan", 80000))}`, sub: "Bún, chả cá, xương hầm, rau… (Cô Lan mang tới)", keep: true, disabled: S.money < svc("lan", 80000) || sh.stock >= 60, fn: () => { change("money", -svc("lan", 80000)); sh.stock += 10; addXp("buon", 2); SFX.play("coin"); save(); } },
      { label: "🐟 Hầm nước dùng bằng cá tự câu (2 con → 10 tô)", sub: fishCount() < 2 ? "Cần 2 con cá (câu ở cầu tàu hoặc kéo lưới)" : "Khách trả thêm 20%, tăng danh tiếng", keep: true, disabled: fishCount() < 2, fn: () => { takeFish(2); sh.fresh += 10; addXp("nau", 4); SFX.play("splash"); save(); } },
      { label: "🔧 Nâng cấp quán", fn: upgradeMenu },
      sh.helper ? { label: "👦 Bé Tí đang phụ quán", sub: `Lương ${money(WAGE)}/ngày · bưng món giúp bạn, tự bán khi bạn vắng`, fn: helperMenu }
        : { label: `👦 Thuê Bé Tí phụ quán — ${money(HIRE)} + ${money(WAGE)}/ngày`, sub: sh.rep < 15 ? `Cần danh tiếng 15 (hiện ${Math.round(sh.rep)})` : "Bưng món giúp bạn và tự bán khi bạn đi vắng", disabled: sh.rep < 15 || S.money < HIRE, fn: hireHelper },
      { label: "Thôi" },
    ],
  });
}
const UPG = [
  { id: "ban3", icon: "🪑", name: "Thêm bàn thứ 3", desc: "Thêm chỗ cho khách", cost: 200000, has: () => S.shop.tables >= 3, can: () => true, apply: () => (S.shop.tables = 3) },
  { id: "ban4", icon: "🪑", name: "Thêm bàn thứ 4", desc: "Quán rộng rãi hơn", cost: 250000, has: () => S.shop.tables >= 4, can: () => S.shop.tables >= 3, apply: () => (S.shop.tables = 4) },
  { id: "noi", icon: "🍲", name: "Nồi hầm lớn", desc: "Vùng nấu rộng hơn 30%, dễ ra món ngon" , cost: 250000 },
  { id: "den", icon: "💡", name: "Bảng hiệu đèn + dây bóng", desc: "Khách tới nhanh hơn, quán sáng rực ban đêm", cost: 150000 },
  { id: "banhcanh", icon: "🥣", name: "Món mới: Bánh canh chả cá", desc: "35.000đ một tô", cost: 180000 },
  { id: "nem", icon: "🍢", name: "Món mới: Nem nướng Ninh Hòa", desc: "30.000đ một phần — đặc sản Khánh Hòa", cost: 220000 },
];
function upgradeMenu() {
  openMenu({
    icon: "🔧", who: "Quán của bạn", title: "Nâng cấp quán", text: () => `Trong túi: ${money(S.money)}`,
    options: () => [...UPG.map((u) => {
      const has = u.has ? u.has() : !!S.shop.up[u.id], can = !u.can || u.can();
      return { label: `${u.icon} ${u.name} — ${money(u.cost)}`, sub: has ? "✅ Đã có" : !can ? "Cần nâng cấp trước đó" : u.desc, keep: true, disabled: has || !can || S.money < u.cost,
        fn: () => { change("money", -u.cost); if (u.apply) u.apply(); else S.shop.up[u.id] = true; syncStall(); SFX.play("stamp"); banner(`🔧 Đã nâng cấp: ${u.icon} ${u.name}`, "good"); save(); } };
    }), { label: "Xong", fn: myShopMenu }],
  });
}
function hireHelper() {
  change("money", -HIRE); S.shop.helper = true; S.shop.payDay = S.day;
  SFX.play("win");
  toast("👦 Bé Tí về phụ quán!", `Bé Tí (cháu Dì Năm) sẽ bưng món giúp bạn. Khi bạn đi vắng, Bé Tí tự bán và báo sổ mỗi sáng (trừ lương ${money(WAGE)}/ngày). Nhớ nhập đủ nguyên liệu!`, "#e2463a");
  save();
}
function helperMenu() {
  openMenu({ icon: "👦", who: "Bé Tí · Phụ quán", title: "Dạ, anh/chị chủ gọi em?", text: "Em bưng món nhanh lắm! Khi anh/chị đi vắng em tự bán, sáng nào cũng báo sổ.",
    options: [{ label: "Làm tốt lắm, cố lên nha!", fn: () => change("mood", 2) }, { label: "😢 Cho Bé Tí nghỉ việc", sub: "Không tự bán khi vắng nữa", fn: () => { S.shop.helper = false; save(); } }, { label: "Thôi", fn: myShopMenu }] });
}
function startShop() {
  Object.assign(SH, { on: true, spawn: 2, served: 0, earned: 0, missed: 0 });
  SH.pending.length = 0;
  stallSteam.on = true;
  banner("🏪 Quán mở cửa! Khách ngồi rồi thì vào bếp (E) nấu đúng món và bưng ra.", "good", 3800);
  SFX.play("coin");
}
function endShop(early) {
  SH.on = false; stallSteam.on = false;
  if (G.carry?.own) { G.carry = null; hold(rig, "R", null); }
  SH.customers.forEach((c) => { if (c.state !== "off" && c.state !== "leave") { c.state = "leave"; c.t = 0; c.bar.visible = false; } c.claimed = false; });
  SH.pending.length = 0;
  if (SH.served) { change("mood", 4); jobDone(); }
  toast(early ? "🏪 Đóng quán sớm" : "🏪 Hết giờ bán", `Bán ${SH.served} món · ${SH.missed} khách bỏ về · thu ${money(SH.earned)}. Danh tiếng: ${Math.round(S.shop.rep)}/100.`, "#e2463a");
  save();
}
async function cookAtStove() {
  if (G.carry) { banner("Đang bưng món — đem cho khách trước đã!", "warn"); return; }
  if (S.shop.stock <= 0) { banner("Hết nguyên liệu! Nhập thêm ở quầy.", "warn"); return; }
  const c = SH.customers.filter((x) => x.state === "sit" && !x.claimed).sort((a, b) => a.patience - b.patience)[0];
  if (!c) { banner("Chưa có khách mới gọi món.", "", 1500); return; }
  const d = DISHES[c.order];
  c.claimed = true;
  startAction({
    name: "cook", dur: Infinity, spot: { x: STALL.stove.x, z: STALL.stove.z, y: STALL.plat.y, rot: Math.PI }, cam: { yaw: 2.4, dist: 6.5, h: 1.3 }, snap: 9,
    pose: (t) => pose({ rax: -0.9 - Math.max(0, Math.sin(t * 5)) * 0.3, raz: -0.2, re: -1.0 + Math.sin(t * 5) * 0.3, lax: -0.6, le: -0.9, torsoX: 0.2 }),
  });
  const q = await cookGame(d);
  endAction();
  if (q == null) { c.claimed = false; return; }
  S.shop.stock--; addXp("nau", 2 + q * 4);
  if (S.shop.helper) { SH.pending.push({ c, d, q, t: 1.6 }); banner(`👦 Bé Tí: "Để em bưng ${d.icon} ra cho!"`, "", 1500); }
  else { G.carry = { id: d.id, icon: d.icon, name: d.name, q, own: true }; hold(rig, "R", PROPS.tray(d.prop)); }
}
function serveShop(c, d, q, byHelper) {
  const fresh = S.shop.fresh > 0; if (fresh) S.shop.fresh--;
  const tip = Math.round((Math.max(0, c.patience) / c.pat0) * 8) * 1000;
  const pay = Math.round((d.price * (0.55 + 0.6 * q) * (fresh ? 1.2 : 1) * (1 + S.shop.rep / 400) + tip) / 1000) * 1000;
  change("money", pay); SH.earned += pay; SH.served++; S.shop.served++; tick("serve"); S.shop.earned = (S.shop.earned || 0) + pay; S.stats.earned += pay;
  S.shop.rep = clamp(S.shop.rep + (q > 0.8 ? 3 : q > 0.55 ? 2 : q > 0.35 ? 0 : -2) + (fresh ? 1 : 0), 0, 100);
  addXp("buon", 1); SFX.play("coin");
  floatText(`${q > 0.8 ? "🌟 Ngon tuyệt!" : q > 0.55 ? "😋 Ngon!" : q > 0.35 ? "🙂 Được" : "😖 Dở quá"} +${money(pay)}`, "#ffd23f");
  c.state = "eat"; c.t = 0; c.bubble.userData.set(q > 0.35 ? "😋" : "😖"); c.bar.visible = false; c.claimed = false;
  c.bowl = PROPS.tray(d.prop); c.bowl.position.set(c.seat.x + Math.sin(c.seat.rot) * 0.5, c.seat.y + 0.5, c.seat.z + Math.cos(c.seat.rot) * 0.5); c.bowl.rotation.y = c.seat.rot; c.bowl.children.forEach((m) => (m.position.z -= 0.25)); scene.add(c.bowl);
  if (!byHelper) { G.carry = null; hold(rig, "R", null); }
}
function updateShop(dt) {
  if (!SH.on && SH.customers.every((c) => c.state === "off")) return;
  const seats = STALL.tables.slice(0, S.shop.tables).flatMap((t) => t.seats);
  if (SH.on) {
    change("energy", -dt * 0.1, false);
    if (S.min >= 21 * 60 || S.min < 6 * 60) endShop(false);
    else if (S.shop.stock <= 0 && !SH.customers.some((c) => c.state === "sit") && !G.carry?.own && !SH.pending.length) { banner("🥡 Hết nguyên liệu rồi, đóng quán thôi!", "warn"); endShop(false); }
  }
  if (SH.on) {
    SH.spawn -= dt;
    const active = SH.customers.filter((c) => c.state !== "off").length;
    if (SH.spawn <= 0 && active < Math.min(4, seats.length) && S.shop.stock > SH.customers.filter((c) => c.state === "sit" || c.state === "walk").length) {
      SH.spawn = Math.max(4, 10 - (S.shop.up.den ? 2.5 : 0) - S.shop.rep / 25) + Math.random() * 4;
      const free = seats.filter((s) => !s.taken), c = SH.customers.find((x) => x.state === "off"), menu = shopDishes();
      if (c && free.length) {
        const seat = free[Math.floor(Math.random() * free.length)]; seat.taken = true;
        Object.assign(c, { seat, state: "walk", t: 0, order: menu[Math.floor(Math.random() * menu.length)], patience: 55, pat0: 55, claimed: false, x: LOT.x + (Math.random() < 0.5 ? -6 : 6), z: LOT.z + 6.5 });
        c.rig.root.visible = true;
      }
    }
    for (let i = SH.pending.length - 1; i >= 0; i--) {
      const p = SH.pending[i];
      if ((p.t -= dt) > 0) continue;
      SH.pending.splice(i, 1);
      const tgt = p.c.state === "sit" && p.c.order === p.d.id ? p.c : SH.customers.find((c) => c.state === "sit" && c.order === p.d.id && !c.claimed);
      if (tgt) serveShop(tgt, p.d, p.q, true); else banner("🍜 Khách đi mất rồi, tô bún nguội ngắt…", "warn");
    }
  }
  for (const c of SH.customers) {
    if (c.state === "off") continue;
    const r = c.rig, s = c.seat;
    c.t += dt;
    if (c.state === "walk" || c.state === "leave") {
      const tx = c.state === "walk" ? s.x + Math.sin(s.rot) * -0.65 : LOT.x + (s.x > LOT.x ? 7 : -7), tz = c.state === "walk" ? s.z + Math.cos(s.rot) * -0.65 : LOT.z + 7;
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d > 0.1) { c.x += (dx / d) * Math.min(d, 2.2 * dt); c.z += (dz / d) * Math.min(d, 2.2 * dt); r.root.rotation.y = angleLerp(r.root.rotation.y, Math.atan2(dx, dz), dt * 8); }
      applyPose(r, walkPose(c.t * 7, 1, false), Math.min(1, dt * 10));
      r.root.position.set(c.x, ground(c.x, c.z), c.z);
      if (d <= 0.1) {
        if (c.state === "walk") { c.state = "sit"; c.t = 0; c.x = s.x; c.z = s.z; r.root.rotation.y = s.rot; c.bubble.userData.set(DISHES[c.order].icon); c.bar.visible = true; }
        else { c.state = "off"; r.root.visible = false; c.bubble.userData.set(""); c.bar.visible = false; s.taken = false; if (c.bowl) { scene.remove(c.bowl); c.bowl = null; } }
      }
    } else {
      r.root.position.set(s.x, s.y, s.z); r.root.rotation.y = s.rot;
      if (c.state === "sit") {
        c.patience -= dt;
        applyPose(r, { ...POSES.sitStool, headY: Math.sin(c.t * 0.8) * 0.4 }, Math.min(1, dt * 8));
        if (Math.floor(c.t * 4) !== Math.floor((c.t - dt) * 4)) {
          const g = c.barC.getContext("2d"), k = Math.max(0, c.patience / c.pat0);
          g.clearRect(0, 0, 64, 10); g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(0, 0, 64, 10);
          g.fillStyle = k > 0.5 ? "#2fa36b" : k > 0.25 ? "#f2b52e" : "#d9534f"; g.fillRect(1, 1, 62 * k, 8); c.barT.needsUpdate = true;
        }
        if (c.patience <= 0) { c.state = "leave"; c.t = 0; c.claimed = false; c.bubble.userData.set("😠"); c.bar.visible = false; SH.missed++; S.shop.rep = Math.max(0, S.shop.rep - 2); banner("😠 Khách chờ lâu quá nên bỏ về! (−2 ⭐)", "bad", 1800); }
      } else if (c.state === "eat") {
        const k = Math.max(0, Math.sin(c.t * 4.2));
        applyPose(r, { ...POSES.sitStool, rax: -0.75 - k * 0.7, re: -1.2 - k * 0.6, torsoX: 0.18 }, Math.min(1, dt * 8));
        if (c.t > 6) { c.state = "leave"; c.t = 0; c.bubble.userData.set("👍"); if (c.bowl) { scene.remove(c.bowl); c.bowl = null; } }
      }
    }
    const hy = r.root.position.y + (c.state === "sit" || c.state === "eat" ? 2.2 : 2.6);
    c.bubble.position.set(r.root.position.x, hy, r.root.position.z);
    c.bar.position.set(r.root.position.x, hy - 0.55, r.root.position.z);
    if (c.state === "leave" && c.t > 1.5 && c.bubble.userData.icon) c.bubble.userData.set("");
  }
}
function updateStall(dt, t) {
  if (!S.shop.own) return;
  const night = 1 - dayLight, lit = S.shop.up.den ? night : 0;
  STALL.signMat.emissiveIntensity = lit * 0.9;
  STALL.bulbMat.emissiveIntensity = lit * 2.2;
  stallSteam.update(dt);
  const pp = player.position, inside = Math.abs(pp.x - LOT.x) < 4.6 && Math.abs(pp.z - LOT.z) < 3.6;
  STALL.roof.material.opacity = lerp(STALL.roof.material.opacity, inside ? 0.25 : 1, Math.min(1, dt * 6));
  STALL.roof.castShadow = !inside;
  const here = S.shop.helper && open(6, 21);
  helper.root.visible = here;
  if (here) {
    const busy = SH.pending.length > 0;
    applyPose(helper, busy ? pose({ ...POSES.hold }) : pose({ torsoX: Math.sin(t * 1.7) * 0.03, headY: Math.sin(t * 0.5) * 0.6 }), Math.min(1, dt * 6));
  }
}
/** helper sells while you're away; report every morning */
function shopDaily() {
  const sh = S.shop;
  if (!sh.own || sh.payDay >= S.day) return;
  const days = Math.min(3, S.day - sh.payDay); sh.payDay = S.day;
  if (!sh.helper) return;
  const menu = shopDishes(), avg = menu.reduce((a, k) => a + DISHES[k].price, 0) / menu.length;
  let sold = 0, inc = 0;
  for (let i = 0; i < days; i++) {
    const n = Math.min(sh.stock, 4 + sh.tables * 2 + (sh.up.den ? 3 : 0) + Math.floor(sh.rep / 20));
    sh.stock -= n; sold += n; inc += n * avg * 0.8;
  }
  const net = Math.round((inc - WAGE * days) / 1000) * 1000;
  change("money", net); if (net > 0) S.stats.earned += net;
  sh.served += sold;
  toast("📒 Bé Tí báo sổ", `Hôm qua Bé Tí bán được ${sold} món${sold ? "" : " (hết nguyên liệu!)"}. Thu ${money(inc)} − lương ${money(WAGE * days)} = ${net >= 0 ? "+" : ""}${money(net)}. Còn ${sh.stock} phần nguyên liệu.`, net >= 0 ? "#2fa36b" : "#d9534f");
  save();
}

/* ---------------- story cards: chapter opening (with the previous chapter's ending) ---------------- */
function storyCheck() {
  const ci = chapIdx(S.obj), want = ci < 0 ? STORY.length : ci;
  if ((S.storySeen ?? -1) >= want || G.story) return;
  if (!G.started || G.cine || G.paused || G.chap || G.act || G.mini || G.fight || G.photo || G.journal || G.bag || G.fainting || menuOpen()) return;
  S.storySeen = want; save();
  showStory(want, want > 0 && S.obj > 0);
}
function showStory(k, withEnd) {
  const prev = STORY[k - 1], ch = STORY[k];
  $("stEnd").innerHTML = withEnd && prev ? `<div class="st-end"><small>✅ Kết thúc Chương ${k} · ${prev.title}</small><p>${prev.outro}</p></div>` : "";
  if (ch) {
    $("stTag").textContent = `Chương ${k + 1} / ${STORY.length}`;
    $("stTitle").textContent = `${ch.icon} ${ch.title}`;
    $("stIntro").textContent = ch.intro;
    $("stSay").innerHTML = `<b>${ch.who}</b><q>${ch.say}</q>`;
    $("stGoals").innerHTML = OBJECTIVES.slice(ch.from, ch.to).map((o, i) => `<li class="${ch.from + i < S.obj ? "done" : ""}"><i>${ch.from + i < S.obj ? "✓" : i + 1}</i>${o.text}</li>`).join("");
    $("stGo").textContent = "▶ Bắt đầu chương";
  } else {
    $("stTag").textContent = "Hồi kết";
    $("stTitle").textContent = "🎉 Một đời người ở Nha Trang";
    $("stIntro").textContent = "Câu chuyện chính đã trọn vẹn. Thành phố vẫn còn đó: nhiệm vụ phụ của hàng xóm, nghề mới, võ đài, bộ sưu tập và những đêm hội đèn lồng đang chờ bạn.";
    $("stSay").innerHTML = ""; $("stGoals").innerHTML = "";
    $("stGo").textContent = "▶ Tiếp tục cuộc sống";
  }
  $("storyOv").classList.remove("hidden"); G.story = true; keysClear();
  SFX.play(withEnd ? "win" : "click");
}
$("stGo").onclick = () => { $("storyOv").classList.add("hidden"); G.story = false; G.guideT = 0; clock.getDelta(); };

/* ---------------- chapter end ---------------- */
function checkChapter() {
  if (S.chapter1 || !S.shop.own || S.shop.served < 30 || !S.shop.helper) return;
  S.chapter1 = true; save();
  setTimeout(showChapter, 1500);
}
function showChapter() {
  const best = Object.keys(NPCINFO).sort((a, b) => rel(b).aff - rel(a).aff)[0];
  const rows = [
    ["📅", "Số ngày ở Nha Trang", S.day], ["💰", "Tổng thu nhập", money(S.stats.earned)],
    ["🍜", "Món đã bán ở quán", S.shop.served], ["⭐", "Danh tiếng quán", `${Math.round(S.shop.rep)}/100`],
    ["📮", "Dấu hộ chiếu", `${STAMPS.filter((s) => S.stamps[s.id]).length}/${STAMPS.length}`], ["🏺", "Bộ sưu tập", `${COLLECT.filter((c) => S.found[c.id]).length}/${COLLECT.length}`],
    ["🤝", "Người thân nhất", `${NPCINFO[best].short} · ${tierName(rel(best).aff)}`], ["🐒", "Bạn đồng hành", S.pet.tamed ? "Khỉ Mít" : "Chưa có"],
  ];
  $("chapStats").innerHTML = rows.map(([i, l, v]) => `<div class="cs"><b>${i}</b><span>${l}</span><em>${v}</em></div>`).join("");
  $("chapSkills").textContent = SKILLS.map((k) => `${k.icon} ${k.name} cấp ${skillLv(k.id)}`).join(" · ");
  $("chapOv").classList.remove("hidden"); G.chap = true;
  SFX.play("win");
}
$("chapCont").onclick = () => { $("chapOv").classList.add("hidden"); G.chap = false; };
$("chapHome").onclick = () => { save(); location.href = "../index.html#games"; };

/* ---------------- extra hotspots for phase 2b ---------------- */
function phase2bSpots(consider) {
  const pp = player.position;
  for (const pl of W.palms) if (Math.abs(pl.x - pp.x) < 2.5 && Math.abs(pl.z - pp.z) < 2.5) consider({ x: pl.x, z: pl.z, r: 1.6, label: "Trèo hái dừa 🌴", act: () => climbPalm(pl) });
  consider({ x: CART.x, z: CART.z - 1.2, r: 2, label: () => (inv.count("dua") ? `Bán dừa ở xe đẩy 🥥 (${inv.count("dua")} trái)` : "Xe dừa (cần 🥥 để bán)"), act: sellCoconuts });
  FISH_SPOTS.forEach((s) => consider({ x: s.x, z: s.z, y: 1.1, r: 1.6, label: () => (inv.count("cancau") ? "Thả câu 🎣" : "Chỗ câu cá (cần 🎣 cần câu)"), act: () => goFish(s) }));
  if (S.deliver.on) consider({ x: S.deliver.x, z: S.deliver.z, r: 3, ride: true, label: `Giao ${S.deliver.icon} ${S.deliver.goods}`, act: deliverDrop });
  if (!S.shop.own) consider({ x: LOT.x, z: LOT.z + 3.6, r: 2.4, label: "Mặt bằng cho thuê 🏪", act: rentMenu });
  else {
    consider({ x: STALL.counter.x, z: STALL.counter.z, r: 1.5, label: SH.on ? "Quầy: nhập hàng · đóng quán 🏪" : "Quầy quán của bạn 🏪", act: myShopMenu });
    if (SH.on) {
      const wait = SH.customers.filter((c) => c.state === "sit" && !c.claimed).length;
      consider({ x: STALL.stove.x, z: STALL.stove.z, r: 1.4, label: `Nấu món 🍳 (${wait} khách chờ)`, act: cookAtStove });
      if (G.carry?.own) SH.customers.forEach((c) => { if (c.state === "sit" && c.order === G.carry.id) consider({ x: c.x, z: c.z, r: 1.7, label: `Bưng ${G.carry.icon} ${G.carry.name} cho khách`, act: () => serveShop(c, DISHES[G.carry.id], G.carry.q) }); });
    }
  }
}

/* ======================================================================
   PHASE 3 — body-state effects, floating interaction marks, weather,
   cable car to Hòn Tre + diving at Hòn Mun, daily chores + badges,
   your own house, background music / radio, culture quiz
   ====================================================================== */

/* ---------------- 1. body-state effects ---------------- */
const FX = { beat: 0, growl: 10, pant: 0, blink: 6, gest: 0, sway: 0, filt: "", vars: "" };
const needBubble = emojiSprite("", 0.7); needBubble.position.y = 2.6; player.add(needBubble);
function fxLevels() {
  return {
    thirst: S.water < 20 ? smooth(20, 0, S.water) : 0,
    tired: S.energy < 12 ? smooth(12, 0, S.energy) : 0,
    hunger: S.food < 15 ? smooth(15, 0, S.food) : 0,
    hurt: S.hp < 30 ? smooth(30, 4, S.hp) : 0,
  };
}
const q20 = (v) => Math.round(v * 20) / 20;
function updateBodyFx(dt, t, live) {
  const L = fxLevels(), bs = document.body.style;
  const vars = `${q20(L.thirst)}|${q20(L.tired)}|${q20(L.hunger)}|${q20(L.hurt)}|${q20(G.wet / 100)}`;
  if (vars !== FX.vars) {
    FX.vars = vars;
    bs.setProperty("--thirst", q20(L.thirst)); bs.setProperty("--tired", q20(L.tired));
    bs.setProperty("--hunger", q20(L.hunger)); bs.setProperty("--hurt", q20(L.hurt)); bs.setProperty("--wet", q20(G.wet / 100));
    const sat = 1 - 0.65 * Math.max(L.tired, L.hurt * 0.75), bri = 1 - 0.16 * L.tired, blur = L.thirst > 0.7 ? (L.thirst - 0.7) * 3.5 : 0;
    let f = sat < 0.99 || blur > 0.05 ? `saturate(${sat.toFixed(2)}) brightness(${bri.toFixed(2)})${blur > 0.05 ? ` blur(${blur.toFixed(1)}px)` : ""}` : "";
    if (!SET.fx) f = "";
    if (f !== FX.filt) { FX.filt = f; canvas.style.filter = f; }
  }
  FX.sway = !SET.fx ? 0 : (L.thirst > 0.55 ? (L.thirst - 0.55) * 0.07 : 0) + (L.hurt > 0.6 ? (L.hurt - 0.6) * 0.05 : 0) + (L.tired > 0.8 ? 0.012 : 0);
  // floating need bubble over the player's head
  const worst = [[L.hurt, "❤️‍🩹"], [L.thirst, "💧"], [L.hunger, "🍚"], [L.tired, "😴"]].sort((a, b) => b[0] - a[0])[0];
  needBubble.userData.set(worst[0] > 0.3 && !G.swim ? worst[1] : "");
  if (needBubble.visible) needBubble.scale.setScalar(0.62 + Math.max(0, Math.sin(t * 5)) * 0.14);
  if (!live) return;
  // sounds + screen pulses
  if (L.hurt > 0.15) { FX.beat -= dt; if (FX.beat <= 0) { FX.beat = 1.15 - 0.45 * L.hurt; SFX.play("heart"); } }
  FX.growl -= dt;
  if (FX.growl <= 0) {
    FX.growl = 16 + Math.random() * 10 - L.hunger * 7;
    if (L.hunger > 0.15) { SFX.play("growl"); const row = $("vit-food"); row.classList.remove("shake"); void row.offsetWidth; row.classList.add("shake"); floatText("🍚 Ọc ọc…", "#ffd9a0"); }
  }
  if (L.tired > 0.3) {
    FX.pant -= dt; if (FX.pant <= 0) { FX.pant = 3.2 - L.tired * 1.4; SFX.play("pant"); }
    FX.blink -= dt;
    if (FX.blink <= 0 && L.tired > 0.45) { FX.blink = 7 - L.tired * 4 + Math.random() * 3; document.body.classList.remove("blink"); void document.body.offsetWidth; document.body.classList.add("blink"); }
  }
}
// gestures while standing still, a limp / slouch while walking
function bodyFxPose(target, moving, t, dt) {
  const L = fxLevels();
  if (L.tired > 0.2) { target.torsoX = Math.max(target.torsoX || 0, 0.1 + 0.22 * L.tired); target.headX = (target.headX || 0) + 0.25 * L.tired; }
  if (moving) {
    FX.gest = 0;
    if (L.hurt > 0.3) { const k = Math.sin(G.phase * 2); target.torsoZ = (target.torsoZ || 0) + k * 0.13 * L.hurt; target.bodyY = (target.bodyY || 0) - Math.max(0, k) * 0.07 * L.hurt; }
    return;
  }
  FX.gest += dt;
  const cyc = FX.gest % 7, on = cyc > 3.5 && cyc < 5.6;
  const worst = [[L.thirst, "thirst"], [L.hunger, "hunger"], [L.hurt, "hurt"], [L.tired, "tired"]].sort((a, b) => b[0] - a[0])[0];
  if (worst[0] < 0.25) return;
  if (worst[1] === "hunger") Object.assign(target, { lax: -0.55, le: -1.75, laz: 0.3, rax: -0.55, re: -1.75, raz: -0.3, torsoX: 0.2 });
  else if (worst[1] === "hurt") Object.assign(target, { lax: -0.35, le: -1.3, laz: 0.2, torsoZ: 0.14, torsoX: 0.16 });
  else if (!on) return;
  else if (worst[1] === "thirst") Object.assign(target, { rax: -2.55, re: -1.95, raz: 0.35, headX: -0.18 + Math.sin(t * 9) * 0.05 });
  else Object.assign(target, { rax: -2.3, re: -2.25, raz: 0.15, headX: -0.32 });
}

/* ---------------- 2. floating interaction marks ---------------- */
const ipLayer = $("ipLayer"), ipEls = [];
for (let i = 0; i < 8; i++) {
  const b = document.createElement("button"); b.className = "ip"; b.innerHTML = "<b></b><span></span>"; b.style.display = "none";
  b.addEventListener("pointerdown", (e) => e.stopPropagation());
  b.onclick = (e) => {
    e.stopPropagation();
    const o = b._o; if (!o || G.act || menuOpen() || G.mini) return;
    if (o === G.hint) { if (G.riding && !o.ride) dismountBike(true); o.act(); }
    else banner("Lại gần hơn để tương tác", "", 900);
  };
  ipLayer.appendChild(b); ipEls.push(b);
}
const hiRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.68, 36), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
hiRing.rotation.x = -Math.PI / 2; hiRing.renderOrder = 3; hiRing.visible = false; scene.add(hiRing);
const ipV = new THREE.Vector3();
const PICTO = /\p{Extended_Pictographic}️?/u;
function spotIcon(o, lbl) { if (o.icon) return o.icon; const m = lbl.match(PICTO); return m ? m[0] : "✋"; }
function updateMarkers(t) {
  const show = G.started && !G.paused && !G.bag && !menuOpen() && !G.mini && !G.act && !G.chap && !G.story && !G.fainting && !G.settings && !G.photo;
  const list = show ? G.near || [] : [];
  for (let i = 0; i < ipEls.length; i++) {
    const el = ipEls[i], it = list[i];
    let vis = !!it;
    if (it) {
      const o = it.o;
      ipV.set(o.x, (o.y ?? ground(o.x, o.z)) + (o.hy ?? 1.25), o.z).project(camera);
      if (ipV.z > 1 || Math.abs(ipV.x) > 1.05 || Math.abs(ipV.y) > 1.05) vis = false;
      else {
        el._o = o;
        const x = (ipV.x * 0.5 + 0.5) * innerWidth + (o.ox || 0), y = (-ipV.y * 0.5 + 0.5) * innerHeight;
        el.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-100%)`;
        const act = o === G.hint;
        if (el._act !== act || el._lbl !== it.lbl) { el._act = act; el._lbl = it.lbl; el.classList.toggle("on", act); el.firstChild.textContent = it.icon; el.lastChild.textContent = act ? it.lbl : ""; }
        el.style.opacity = act ? 1 : Math.max(0.3, 1.1 - it.d / 9).toFixed(2);
      }
    }
    if (!vis) el._o = null;
    if (el._vis !== vis) { el._vis = vis; el.style.display = vis ? "" : "none"; }
  }
  const h = show && G.hint;
  hiRing.visible = !!h;
  if (h) {
    const r = h.npc ? 1.25 : h.r > 2 ? 1.1 : 0.8;
    hiRing.position.set(h.x, (h.y ?? ground(h.x, h.z)) + 0.07, h.z);
    hiRing.scale.setScalar(r * (1 + Math.sin(t * 5) * 0.1));
    hiRing.material.opacity = 0.55 + Math.sin(t * 5) * 0.25;
  }
}

/* ---------------- 3. weather ---------------- */
const WX = { type: "clear", rain: 0, cloud: 0, fog: 0, flash: 0, bolt: 9, plan: [], planDay: -1, sndT: 0 };
G.wet = 0;
const WXNAME = { clear: "☀️ Trời quang", cloud: "⛅ Nhiều mây", mist: "🌫️ Sương sớm", rain: "🌧️ Mưa rào", storm: "⛈️ Bão" };
const TURB0 = sky.material.uniforms.turbidity.value, FOG_NEAR = scene.fog.near, FOG_FAR = scene.fog.far;
function planWeather(day) {
  const r = rand(day * 7919 + 1301), plan = [];
  r(); r();
  if (r() < 0.55) plan.push({ a: 4.5, b: 7.5 + r(), type: "mist" });
  const x = r();
  if (day >= 3 && x < 0.1) { const a = 9 + r() * 5; plan.push({ a, b: a + 5 + r() * 3, type: "storm" }); }
  else if (day >= 2 && x < 0.45) { const a = 10.5 + r() * 7; plan.push({ a, b: a + 1.5 + r() * 2.5, type: "rain" }); }
  else if (x < 0.68) plan.push({ a: 8.5 + r() * 2, b: 16 + r() * 2, type: "cloud" });
  return plan;
}
const wxPlan = (day) => { if (WX.planDay !== day) { WX.planDay = day; WX.plan = planWeather(day); } return WX.plan; };
function wxType() {
  if (G.wxForce) return G.wxForce;
  const h = S.min / 60;
  for (const p of wxPlan(S.day)) if (h >= p.a && h < p.b) return p.type;
  return "clear";
}
function forecastText(day = S.day) {
  const p = wxPlan(day).filter((x) => x.type !== "mist"), hh = (v) => `${Math.floor(v)}h${v % 1 >= 0.5 ? "30" : ""}`;
  if (!p.length) return "☀️ Trời nắng đẹp cả ngày. Nhớ mang nước, trưa nắng gắt dễ say nắng.";
  const w = p[0];
  if (w.type === "storm") return `⛈️ CẢNH BÁO BÃO từ khoảng ${hh(w.a)} đến ${hh(w.b)}. Không ra khơi, không bơi xa, không kéo lưới. Giao hàng lúc mưa bão được trả thêm 30%.`;
  if (w.type === "rain") return `🌧️ Có mưa rào khoảng ${hh(w.a)}–${hh(w.b)}. Mua áo mưa ở Cô Lan; lúc mưa đem áo mưa ra quảng trường bán cho du khách sẽ có lời.`;
  return "⛅ Trời nhiều mây, mát mẻ. Ít bị say nắng hơn mọi ngày.";
}
const RAIN_N = LOW ? 700 : 1600;
const rainPos = new Float32Array(RAIN_N * 6), rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
const rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xc4d8e6, transparent: true, opacity: 0.5 }));
rainMesh.frustumCulled = false; rainMesh.visible = false; scene.add(rainMesh);
const drops = Array.from({ length: RAIN_N }, () => ({ x: (Math.random() - 0.5) * 30, y: Math.random() * 26 - 2, z: (Math.random() - 0.5) * 30, v: 17 + Math.random() * 8 }));
const poncho = add(rig.torso, new THREE.CylinderGeometry(0.4, 0.62, 1.05, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xffd23f, transparent: true, opacity: 0.82, roughness: 0.3, side: THREE.DoubleSide }), 0, 0.22, 0);
poncho.visible = false;
function wxAnnounce(ty, was) {
  if (ty === "rain") banner("🌧️ Trời đổ mưa! Tìm chỗ trú hoặc mặc áo mưa ☔", "warn", 3200);
  else if (ty === "storm") { banner("⛈️ Bão tới! Lên bờ ngay, đừng ra biển!", "warn", 4000); SFX.play("thunder"); }
  else if (ty === "mist") banner("🌫️ Sương sớm phủ mờ vịnh Nha Trang…", "", 2600);
  else if (was === "rain" || was === "storm") banner("🌤️ Trời tạnh rồi!", "good", 2400);
}
// state: runs every frame (also while paused so the sky stays consistent)
function updateWeather(dt, live) {
  const ty = wxType();
  if (ty !== WX.type) { const was = WX.type; WX.type = ty; if (live) wxAnnounce(ty, was); }
  const tr = { clear: [0, 0, 0], cloud: [0, 0.5, 0], mist: [0, 0.15, 1], rain: [0.65, 0.85, 0], storm: [1, 1, 0] }[ty];
  const k = Math.min(1, dt * 0.22);
  WX.rain = lerp(WX.rain, tr[0], k); WX.cloud = lerp(WX.cloud, tr[1], k); WX.fog = lerp(WX.fog, tr[2], k);
  G.raining = WX.rain > 0.35; G.storm = ty === "storm" && WX.rain > 0.6;
  if (!live) return;
  // morning forecast
  if (S.wxToast !== S.day && S.min >= 5.5 * 60 && !menuOpen()) { S.wxToast = S.day; toast("📻 Bản tin thời tiết", forecastText(), "#2f6f9f"); }
  // getting wet
  const p = player.position, roof = G.shade || inHouse(p.x, p.z) || inStall(p.x, p.z) || G.act?.name === "cable";
  const coat = inv.count("aomua") > 0;
  poncho.visible = G.raining && coat && !G.swim;
  if (G.raining && !roof && !coat && !G.swim) {
    G.wet = Math.min(100, G.wet + dt * 5 * WX.rain);
    change("mood", -0.07 * dt, false); change("energy", -0.03 * dt, false);
    if (G.wet > 60 && G.storm) S.hp = Math.max(1, S.hp - 0.08 * dt);
  } else G.wet = Math.max(0, G.wet - dt * (roof ? 3 : 1.4));
  if (G.storm) {
    tick("stormT", dt);
    if (G.swim) { G.stormSwim = (G.stormSwim || 0) + dt; if (G.stormSwim > 4) { G.stormSwim = 0; swept("Sóng bão quá lớn! Người ta phải kéo bạn vào bờ."); } }
  }
}
// visuals: called right after updateSky every frame
function applyWeatherSky(dt, t, focus) {
  const k = WX.cloud, mist = WX.fog * smooth(0.1, 0.5, dayLight);
  sun.intensity *= 1 - 0.88 * k; hemi.intensity *= 1 - 0.25 * k; scene.environmentIntensity *= 1 - 0.4 * k;
  tmpC.setHex(0x7f8c96).multiplyScalar(0.25 + 0.75 * dayLight);
  scene.fog.color.lerp(tmpC, 0.75 * k);
  if (mist > 0.01) scene.fog.color.lerp(tmpC.setHex(0xdde6ea).multiplyScalar(0.4 + 0.6 * dayLight), mist * 0.8);
  scene.fog.near = lerp(lerp(FOG_NEAR, 22, k * 0.85), 6, mist);
  scene.fog.far = lerp(lerp(FOG_FAR, 150, k), 85, mist);
  sky.material.uniforms.turbidity.value = TURB0 + 9 * k;
  for (const c of W.clouds) c.material.color.setScalar(1 - 0.55 * k);
  water.material.uniforms.distortionScale.value = 2.2 + 2.8 * WX.rain + (WX.type === "storm" ? 2 : 0);
  // lightning
  if (WX.type === "storm" && WX.rain > 0.7 && G.started) {
    WX.bolt -= dt;
    if (WX.bolt <= 0) { WX.bolt = 6 + Math.random() * 12; WX.flash = 1; flash("rgba(235,240,255,.45)"); setTimeout(() => SFX.play("thunder"), 300 + Math.random() * 1200); }
  }
  if (WX.flash > 0) { hemi.intensity += WX.flash * 2.4; WX.flash = Math.max(0, WX.flash - dt * 3.5); }
  // rain streaks around the player
  const n = Math.floor(RAIN_N * Math.min(1, WX.rain * 1.1));
  rainMesh.visible = n > 10;
  if (rainMesh.visible) {
    const wind = WX.type === "storm" ? 0.4 : 0.12, len = 1.1;
    for (let i = 0; i < n; i++) {
      const d = drops[i]; d.y -= d.v * dt;
      if (d.y < -4) { d.y = 20 + Math.random() * 4; d.x = (Math.random() - 0.5) * 30; d.z = (Math.random() - 0.5) * 30; }
      const x = focus.x + d.x + d.y * wind, y = focus.y + d.y, z = focus.z + d.z, j = i * 6;
      rainPos[j] = x; rainPos[j + 1] = y; rainPos[j + 2] = z; rainPos[j + 3] = x - wind * len; rainPos[j + 4] = y + len * 1.4; rainPos[j + 5] = z;
    }
    rainGeo.setDrawRange(0, n * 2); rainGeo.attributes.position.needsUpdate = true;
    rainMesh.material.opacity = 0.4 + 0.35 * dayLight;
  }
  WX.sndT -= dt;
  if (WX.sndT <= 0) {
    WX.sndT = 0.5;
    const pp = player.position, indoor = G.started && (inHouse(pp.x, pp.z) || inStall(pp.x, pp.z));
    SFX.rain(G.started ? WX.rain * (indoor ? 0.45 : 1) : 0);
  }
}
const RAINSPOT = { x: -4.5, z: 61 };
const stormBlock = (what) => { if (!G.storm) return false; banner(`⛈️ Đang bão, ${what}!`, "warn", 2600); return true; };
// raincoat hawking in the plaza
function sellRaincoats() {
  if (!G.raining) { banner("Trời đâu có mưa, ai mua áo mưa!", "warn"); return; }
  let sold = 0, earned = 0, next = 1.5;
  startAction({
    name: "aomua", dur: Infinity, cancel: true, cancelLabel: "Thôi rao bán", cam: { yaw: 2.4, dist: 8, h: 1.4 },
    pose: (t) => pose({ rax: -2.2 + Math.sin(t * 6) * 0.35, re: -0.4, raz: 0.2, headX: -0.1 }),
    update(t, dt) {
      if (!G.raining) { banner("🌤️ Tạnh mưa rồi, hết người mua.", "", 1800); endAction(); return; }
      next -= dt; if (next > 0) return;
      next = 2.2 + Math.random() * 2.2;
      if (!inv.count("aomua")) { banner("Hết áo mưa để bán rồi!", "warn"); endAction(); return; }
      if (Math.random() < 0.35 + 0.05 * skillLv("buon")) {
        const p = Math.round((25000 + Math.random() * 10000 + 3000 * (skillLv("buon") - 1)) / 1000) * 1000;
        inv.take("aomua"); change("money", p); S.stats.earned += p; sold++; earned += p; tick("aomua"); addXp("buon", 2); SFX.play("coin");
        floatText(["Cho cô một cái!", "Bán anh cái áo mưa!", "Một cái cho bé nhà tui!"][Math.floor(Math.random() * 3)], "#fff");
      } else floatText(["Áo mưa đây! Áo mưa đây!", "Áo mưa rẻ đây bà con ơi!"][Math.floor(Math.random() * 2)], "#ffd23f");
    },
    onEnd() { if (sold) { toast("☔ Bán áo mưa", `Bán được ${sold} cái, thu ${money(earned)}. Mưa mùa ở Nha Trang thường rơi vào tháng 9 đến tháng 12.`, "#2f6f9f"); jobDone(); save(); } },
  });
}

/* ---------------- 4. Hòn Tre: cable car + diving at Hòn Mun ---------------- */
const TRE = P.honTre;
const CAB = (() => {
  const L = Math.hypot(TRE.x, TRE.z), ux = -TRE.x / L, uz = -TRE.z / L;
  let sa = 0, sb = 0;
  for (let s = 0; s < 140; s += 0.5) {
    const x = TRE.x + ux * s, z = TRE.z + uz * s;
    if (!sb && H(x, z) < 0.9) sb = s - 4.5;
    if (sb && coastDist(x, z) > 6.5) { sa = s; break; }
  }
  const A = { x: TRE.x + ux * sa, z: TRE.z + uz * sa }, B = { x: TRE.x + ux * sb, z: TRE.z + uz * sb };
  A.y = H(A.x, A.z); B.y = H(B.x, B.z);
  const top = Math.max(A.y, B.y) + 13;
  const pt = (k, y) => new THREE.Vector3(lerp(A.x, B.x, k), y, lerp(A.z, B.z, k));
  const path = [new THREE.Vector3(A.x, A.y + 2.9, A.z), pt(0.3, top), pt(0.7, top), new THREE.Vector3(B.x, B.y + 2.9, B.z)];
  const lens = [0]; for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + path[i].distanceTo(path[i - 1]));
  return { A, B, ux, uz, path, lens, rot: Math.atan2(-ux, -uz) };
})();
function cableAt(u, out) {
  const d = u * CAB.lens[CAB.lens.length - 1];
  let i = 1; while (i < CAB.lens.length - 1 && CAB.lens[i] < d) i++;
  const k = (d - CAB.lens[i - 1]) / (CAB.lens[i] - CAB.lens[i - 1]);
  return out.lerpVectors(CAB.path[i - 1], CAB.path[i], clamp(k, 0, 1));
}
const cableGrp = new THREE.Group(); scene.add(cableGrp);
{
  const steel = mat(0x5b6670, { metalness: 0.5, roughness: 0.4 }), white = mat(0xf2f2f2), red = mat(0xd23c3c), dark = mat(0x2b3a55);
  for (let i = 0; i < CAB.path.length - 1; i++) for (const off of [-0.35, 0.35]) {
    const a = CAB.path[i].clone(), b = CAB.path[i + 1].clone(), ox = Math.cos(CAB.rot) * off, oz = -Math.sin(CAB.rot) * off;
    a.x += ox; a.z += oz; b.x += ox; b.z += oz;
    cableGrp.add(new THREE.Mesh(beamGeo(a, b, 0.035, 4), steel));
  }
  for (const k of [1, 2]) { // towers in the sea: a portal — two lattice legs either side of the line (the cabin swings
    // through the gap between them), cross-braced only below the cabin, a crossarm above the cable carrying the sheaves
    const p = CAB.path[k], foot = Math.min(H(p.x, p.z), 0) - 0.5, top = p.y - 0.15, Tb = A.builder();
    const ca = Math.cos(CAB.rot), sa = Math.sin(CAB.rot);
    const at = (lx, lz) => [p.x + ca * lx + sa * lz, p.z - sa * lx + ca * lz];
    const V = (lx, y, lz) => { const [x, z] = at(lx, lz); return new THREE.Vector3(x, y, z); };
    const geos = [], clear = top - 3.4;   // cabin bottom passes ~3 m below the cable
    for (const sd of [-1, 1]) {
      const [fx, fz] = at(sd * 2.4, 0); Tb.cyl(A.M.flat(0xbdb5a4), 1.0, 1.2, 1.6, fx, foot + 0.5, fz, 10);
      const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, c]) => [V(sd * (2.4 + a * 0.55), foot + 1.2, c * 0.7), V(sd * (1.6 + a * 0.18), top + 0.4, c * 0.22)]);
      posts.forEach(([a, b]) => geos.push(beamGeo(a, b, 0.09, 6)));
      const lev = 7;
      for (let q = 0; q <= lev; q++) {
        const pts = posts.map(([a, b]) => a.clone().lerp(b, q / lev)), nxt = posts.map(([a, b]) => a.clone().lerp(b, Math.min(1, (q + 1) / lev)));
        for (let e = 0; e < 4; e++) { const o = [0, 1, 3, 2][e], n = [1, 3, 2, 0][e]; geos.push(beamGeo(pts[o], pts[n], 0.04, 4)); if (q < lev) geos.push(beamGeo(pts[o], nxt[n], 0.03, 4)); }
      }
    }
    for (const y of [foot + 2.5, (foot + clear) / 2, clear]) for (const lz of [-0.5, 0.5]) geos.push(beamGeo(V(-2.1, y, lz), V(2.1, y, lz), 0.06, 4));   // cross ties below the cabin
    geos.push(beamGeo(V(-2.0, foot + 2.5, 0), V(2.0, clear, 0), 0.05, 4), beamGeo(V(2.0, foot + 2.5, 0), V(-2.0, clear, 0), 0.05, 4));
    cableGrp.add(new THREE.Mesh(mergeGeometries(geos), white));
    geos.length = 0;
    geos.push(new THREE.BoxGeometry(4.0, 0.35, 0.5).rotateY(CAB.rot).translate(p.x, top + 0.62, p.z));   // crossarm above the cable
    cableGrp.add(new THREE.Mesh(mergeGeometries(geos), red));
    for (const off of [-0.35, 0.35]) for (const dz of [-0.35, 0.35]) { const [wx, wz] = at(off, dz); Tb.geo(A.M.flat(0x2b3a55, { metalness: 0.6 }), new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12).rotateZ(Math.PI / 2).rotateY(CAB.rot).translate(wx, top + 0.3, wz)); }
    for (const off of [-0.35, 0.35]) { const [wx, wz] = at(off, 0); Tb.cyl(A.M.flat(0x5b6670), 0.03, 0.03, 0.3, wx, top + 0.42, wz, 5); }   // sheave hangers
    Tb.cyl(A.M.flat(0xd23c3c), 0.06, 0.06, 0.4, p.x, top + 0.95, p.z, 6); Tb.sphere(A.M.flat(0xff4040, { emissive: 0xff2020, emissiveIntensity: 1.5 }), 0.08, p.x, top + 1.2, p.z);   // aviation light
    Tb.build(cableGrp);
  }
  const VAULT_M = new THREE.MeshStandardMaterial({ color: 0xe8eef2, map: A.tinTex, metalness: 0.45, roughness: 0.5, side: THREE.DoubleSide });
  for (const S0 of [CAB.A, CAB.B]) { // stations: platform with steps, vaulted roof on a red frame, bull-wheel, ticket booth, railings
    const g = new THREE.Group(); g.position.set(S0.x, S0.y, S0.z); g.rotation.y = CAB.rot; cableGrp.add(g);
    const Sb = A.builder(), conc = A.M.flat(0xcfc6b4), steelM = A.M.flat(0xd23c3c, { metalness: 0.35, roughness: 0.5 }), rail = A.M.flat(0xc7ccd1, { metalness: 0.7, roughness: 0.3 });
    Sb.box(conc, 5.2, 0.3, 5.2, 0, 0.15, 0); Sb.box(A.M.flat(0xe9e4d6), 4.6, 0.04, 4.6, 0, 0.31, 0);
    Sb.box(A.M.flat(0xf2c12e), 4.6, 0.045, 0.12, 0, 0.32, 1.0); Sb.box(A.M.flat(0xf2c12e), 4.6, 0.045, 0.12, 0, 0.32, -1.0);   // yellow safety lines
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      Sb.box(steelM, 0.24, 3.6, 0.24, x, 1.95, z); Sb.box(conc, 0.4, 0.15, 0.4, x, 0.37, z);
      colliders.push({ x: S0.x + Math.cos(CAB.rot) * x + Math.sin(CAB.rot) * z, z: S0.z - Math.sin(CAB.rot) * x + Math.cos(CAB.rot) * z, r: 0.2 });
    }
    for (const x of [-1.6, 1.6]) Sb.box(steelM, 0.18, 0.18, 3.6, x, 3.7, 0);
    for (const z of [-1.6, 1.6]) Sb.box(steelM, 3.6, 0.18, 0.18, 0, 3.7, z);
    // vaulted tin roof (half cylinder along the cable direction)
    Sb.geo(VAULT_M, new THREE.CylinderGeometry(2.5, 2.5, 5.2, 18, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.38, 1).translate(0, 3.8, 0));
    Sb.geo(steelM, new THREE.TorusGeometry(2.5, 0.07, 5, 18, Math.PI).scale(1, 0.38, 1).translate(0, 3.8, 2.6));
    Sb.geo(steelM, new THREE.TorusGeometry(2.5, 0.07, 5, 18, Math.PI).scale(1, 0.38, 1).translate(0, 3.8, -2.6));
    // bull-wheel that turns the cable
    Sb.geo(A.M.flat(0x2b3a55, { metalness: 0.6 }), new THREE.TorusGeometry(1.1, 0.09, 6, 28).rotateX(Math.PI / 2).translate(0, 3.35, 0));
    for (let k = 0; k < 6; k++) Sb.box(A.M.flat(0x2b3a55, { metalness: 0.6 }), 2.2, 0.05, 0.08, 0, 3.35, 0, (k * Math.PI) / 6);
    Sb.cyl(A.M.flat(0x5b6670, { metalness: 0.6 }), 0.18, 0.18, 0.6, 0, 3.55, 0, 10);
    // ticket booth on the side, steps up on the other side, railings along the edges
    Sb.box(A.M.wall(0xf4efe4), 1.3, 2.3, 1.3, 3.25, 1.3, 0.8); Sb.box(steelM, 1.5, 0.15, 1.5, 3.25, 2.5, 0.8);
    Sb.box(A.WIN[0], 0.05, 0.7, 0.9, 2.59, 1.45, 0.8); Sb.box(A.M.flat(0xe9e4d6), 0.2, 0.06, 0.9, 2.55, 1.07, 0.8);
    for (let k = 0; k < 3; k++) Sb.box(conc, 1.6, 0.1, 0.4, -3.1 - k * 0.35, 0.25 - k * 0.1, -1.4, 0);
    for (const sd of [-1, 1]) {
      for (let k = 0; k <= 4; k++) Sb.cyl(rail, 0.03, 0.03, 0.9, sd * 2.5, 0.75, -2 + k, 6);
      Sb.box(rail, 0.05, 0.05, 4.2, sd * 2.5, 1.2, 0); Sb.box(rail, 0.04, 0.04, 4.2, sd * 2.5, 0.75, 0);
    }
    Sb.build(g);
    const board = W.sign; board(g, "BÁN VÉ · TICKETS", 3.25, 2.85, 1.48, 1.3, 0.3, "#d23c3c", "#fff");   // kept off the cabin's path
    const lb = labelSprite("🚡 CÁP TREO HÒN TRE", { size: 1.1, bg: "rgba(210,60,60,.92)" }); lb.position.set(0, 5.2, 0); g.add(lb);
    const [bx, bz] = [S0.x + Math.cos(CAB.rot) * 3.25 + Math.sin(CAB.rot) * 0.8, S0.z - Math.sin(CAB.rot) * 3.25 + Math.cos(CAB.rot) * 0.8];
    colliders.push({ x: bx, z: bz, r: 0.85 });
    shadeSpots.push([S0.x, S0.z, 2.4]);
  }
}
function cabinMesh(col) {
  const g = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: 0x9fd8ea, transparent: true, opacity: 0.35, roughness: 0.1 }), body = mat(col);
  add(g, new THREE.BoxGeometry(1.7, 0.18, 1.7), body, 0, 0.09, 0);
  add(g, new THREE.BoxGeometry(1.8, 0.2, 1.8), body, 0, 2.05, 0);
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) add(g, new THREE.BoxGeometry(0.1, 1.95, 0.1), body, x, 1.05, z);
  const gl = add(g, new THREE.BoxGeometry(1.62, 1.1, 1.62), glass, 0, 1.45, 0, { cast: false }); gl.renderOrder = 2;
  add(g, new THREE.BoxGeometry(1.64, 0.55, 1.64), body, 0, 0.45, 0);
  add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), mat(0x5b6670), 0, 2.5, 0);
  return g;
}
const cabins = [cabinMesh(0xd23c3c), cabinMesh(0x2f8fb5)];
cabins.forEach((c) => scene.add(c));
const cabV = new THREE.Vector3();
function parkCabins() {
  cableAt(0, cabV); cabins[0].position.set(cabV.x, cabV.y - 2.85, cabV.z);
  cableAt(1, cabV); cabins[1].position.set(cabV.x, cabV.y - 2.85, cabV.z);
  cabins.forEach((c) => (c.rotation.y = CAB.rot));
}
parkCabins();
function rideCable(dir) {
  if (!open(7, 21)) { banner("🚡 Cáp treo chạy từ 7:00 đến 21:00", "warn"); return; }
  if (stormBlock("cáp treo tạm ngừng chạy")) return;
  const price = svc("lan", 50000);
  if (dir > 0 && S.money < price) { banner(`Không đủ tiền vé (${money(price)})`, "warn"); return; }
  if (dir > 0) { change("money", -price); SFX.play("coin"); }
  const from = dir > 0 ? CAB.A : CAB.B, to = dir > 0 ? CAB.B : CAB.A, mine = cabins[dir > 0 ? 0 : 1], other = cabins[dir > 0 ? 1 : 0];
  const face = dir > 0 ? CAB.rot : CAB.rot + Math.PI;
  SFX.play("cable");
  let told = false;
  startAction({
    name: "cable", dur: 20, spot: { x: from.x, z: from.z, y: from.y + 0.3, rot: face }, cam: { yaw: 1.7, dist: 13, h: 0.8 }, snap: 8,
    pose: (t) => pose({ rax: -0.4, re: -0.6, headX: -0.1 + Math.sin(t * 0.7) * 0.08, torsoX: -0.05 }),
    update(t) {
      const u = smooth(1, 19, t), ud = dir > 0 ? u : 1 - u;
      cableAt(ud, cabV); mine.position.set(cabV.x, cabV.y - 2.85, cabV.z);
      player.position.set(cabV.x, cabV.y - 2.85 + 0.2, cabV.z);
      cableAt(1 - ud, cabV); other.position.set(cabV.x, cabV.y - 2.85, cabV.z);
      if (!told && t > 8) { told = true; if (!S.cnt.cable) toast("🚡 Cáp treo vượt biển", "Bên dưới là vịnh Nha Trang, một trong những vịnh biển đẹp nhất thế giới. Hòn Tre là đảo lớn nhất trong vịnh.", "#2f8fb5"); }
    },
    onEnd() {
      parkCabins();
      const ex = { x: to.x + CAB.ux * 3 * (dir > 0 ? -1 : 1), z: to.z + CAB.uz * 3 * (dir > 0 ? -1 : 1) };
      player.position.set(ex.x, ground(ex.x, ex.z), ex.z); G.vy = 0; G.onGround = true;
      if (dir > 0) { tick("cable"); stamp("cable"); banner("🏝️ Chào mừng tới đảo Hòn Tre! Trạm lặn 🤿 ở bãi phía nam.", "good", 3200); }
      save();
    },
  });
}
// island dressing: dive hut, boat, umbrellas, palms
const DIVE = (() => {
  for (let s = 0; s < 30; s += 0.5) if (H(TRE.x, TRE.z + s) < 0.9) return { x: TRE.x, z: TRE.z + s - 3.5 };
  return { x: TRE.x, z: TRE.z + 10 };
})();
DIVE.y = H(DIVE.x, DIVE.z);
const diver = person({ shirt: 0x1f2a36, pants: 0x1f2a36, hat: "cap", capColor: 0xffd23f });
diver.root.position.set(DIVE.x + 1.6, DIVE.y, DIVE.z - 0.4); diver.root.rotation.y = Math.PI * 0.85; scene.add(diver.root);
nameTag(diver, "Anh Tùng · HD lặn");
colliders.push({ x: DIVE.x + 1.6, z: DIVE.z - 0.4, r: 0.45 });
{
  const wood = mat(0x8a5a35), thatch = mat(0xc9a35a), blue = mat(0x2f8fb5);
  const hut = new THREE.Group(); hut.position.set(DIVE.x - 2.4, DIVE.y, DIVE.z - 1.5); scene.add(hut);
  for (const [x, z] of [[-1.3, -1.1], [1.3, -1.1], [-1.3, 1.1], [1.3, 1.1]]) add(hut, new THREE.CylinderGeometry(0.1, 0.1, 2.6, 6), wood, x, 1.3, z);
  add(hut, new THREE.ConeGeometry(2.3, 1.2, 4), thatch, 0, 3.1, 0).rotation.y = Math.PI / 4;
  add(hut, new THREE.BoxGeometry(2.4, 0.9, 0.5), wood, 0, 0.45, -0.9);
  for (let i = 0; i < 3; i++) add(hut, new THREE.CylinderGeometry(0.13, 0.13, 0.6, 10), mat([0xffd23f, 0xe2463a, 0x2f8fb5][i]), -0.7 + i * 0.7, 1.2, -0.9);
  const lb = labelSprite("🤿 TRẠM LẶN HÒN MUN", { size: 1, bg: "rgba(47,143,181,.92)" }); lb.position.set(0, 4.1, 0); hut.add(lb);
  colliders.push({ x: DIVE.x - 2.4, z: DIVE.z - 2.4, r: 1.2 });
  shadeSpots.push([DIVE.x - 2.4, DIVE.z - 1.5, 1.8]);
  // dive boat moored offshore
  const boat = new THREE.Group(); boat.position.set(DIVE.x + 1, 0.05, DIVE.z + 8); scene.add(boat);
  add(boat, new THREE.BoxGeometry(1.8, 0.7, 5), blue, 0, 0.2, 0);
  add(boat, new THREE.BoxGeometry(1.4, 0.9, 1.6), mat(0xf2f2f2), 0, 0.9, -0.8);
  DIVE.boat = boat;
  // buoys marking the reef
  for (let i = 0; i < 5; i++) add(scene, new THREE.SphereGeometry(0.28, 10, 8), mat(0xff7a2a), DIVE.x - 10 + i * 5, 0.1, DIVE.z + 17 + Math.sin(i) * 3, { cast: false });
  // beach umbrellas + palms
  const um = [mat(0xe2463a), mat(0x2fa36b), mat(0xffd23f)];
  for (let i = 0; i < 3; i++) {
    const a = 0.9 + i * 0.55, x = TRE.x + Math.cos(a) * 11, z = TRE.z + Math.sin(a) * 11, y = H(x, z);
    if (y < 0.2) continue;
    add(scene, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), mat(0xdddddd), x, y + 1.2, z);
    add(scene, new THREE.ConeGeometry(1.5, 0.6, 10), um[i], x, y + 2.5, z);
    shadeSpots.push([x, z, 1.4]);
  }
  const leaf = mat(0x3f8a3a), trunk = mat(0x9c7a52);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3, r = 4 + (i % 3) * 2.5, x = TRE.x + Math.cos(a) * r, z = TRE.z + Math.sin(a) * r, y = H(x, z);
    if (Math.hypot(x - DIVE.x, z - DIVE.z) < 5 || Math.hypot(x - CAB.B.x, z - CAB.B.z) < 5) continue;
    const t = add(scene, new THREE.CylinderGeometry(0.16, 0.24, 5, 7), trunk, x, y + 2.5, z); t.rotation.z = 0.12 * Math.sin(i);
    add(scene, new THREE.ConeGeometry(2, 1, 7), leaf, x + Math.sin(i) * 0.3, y + 5.1, z);
    colliders.push({ x, z, r: 0.3 });
  }
  const sign = labelSprite("🏝️ ĐẢO HÒN TRE", { size: 1.2, bg: "rgba(47,163,107,.92)" }); sign.position.set(TRE.x, H(TRE.x, TRE.z) + 3.5, TRE.z); scene.add(sign);
}
async function diveTrip() {
  if (!open(7, 17)) { banner("🤿 Tour lặn chạy từ 7:00 đến 17:00", "warn"); return; }
  if (stormBlock("tàu lặn không ra khơi")) return;
  if (S.dive.day !== S.day) { S.dive.day = S.day; S.dive.n = 0; }
  if (S.dive.n >= 2) { banner("Hôm nay lặn 2 lần rồi, nghỉ cho đỡ mệt nha!", "warn"); return; }
  if (S.energy < 20) { banner("⚡ Mệt quá, lặn dễ bị chuột rút lắm!", "warn"); return; }
  const price = svc("lan", 80000);
  if (S.money < price) { banner(`Cần ${money(price)} thuê đồ lặn + thuyền`, "warn"); return; }
  change("money", -price); S.dive.n++;
  startAction({ name: "dive", dur: Infinity, spot: { x: DIVE.x + 0.6, z: DIVE.z + 0.9, y: DIVE.y, rot: 0 }, cam: { yaw: 2.6, dist: 9, h: 1.2 }, pose: () => pose({ lax: -0.3, rax: -0.3 }) });
  await fade("🚤 Thuyền chạy ra Hòn Mun…", 1500, "Khu bảo tồn biển đầu tiên của Việt Nam");
  document.body.classList.add("underwater"); SFX.play("splash");
  const FISHFACT = ["Cá hề sống cộng sinh trong rạn hải quỳ 🐠", "Đàn cá bướm lượn qua rạn san hô 🐟", "Một con cá mó xanh đang gặm tảo trên san hô 🐠", "Cá thia đen nhỏ xíu bơi quanh tay bạn 🐟"];
  const res = await miniGame({
    icon: "🤿", title: "Lặn ngắm san hô Hòn Mun", btn: "🫧 Ngoi lên",
    hint: "Bấm vào ô (hoặc phím 1–9): nhặt rác nhựa 🛍️ 🥤, chụp ảnh 🐠 🐢 cho trạm bảo tồn. ĐỪNG chạm 🪸 san hô và 🦔 nhím biển! Hết dưỡng khí là phải ngoi lên.",
    setup(stage, st, finish, msg) {
      const o2 = barEl(stage, ""); o2.hideNeedle();
      const grid = document.createElement("div"); grid.className = "mg-pick dive"; stage.appendChild(grid);
      let air = 1, coral = 0, fish = 0, trash = 0, turtle = false;
      const POOL = [["🪸", 5], ["🐠", 4], ["🛍️", 1.8], ["🥤", 1.6], ["🦔", 1.6], ["🌊", 3], ["🐢", 0.4]], TOT = POOL.reduce((a, p) => a + p[1], 0);
      const roll = () => { let r = Math.random() * TOT; for (const [k, w] of POOL) if ((r -= w) <= 0) return k; return "🌊"; };
      const cells = Array.from({ length: 9 }, (_, i) => { const b = document.createElement("button"); b.innerHTML = `<span>${i + 1}</span><b></b>`; grid.appendChild(b); const c = { b, k: null, t: 0 }; b.onclick = () => pick(i); return c; });
      const reroll = (c) => { c.k = roll(); c.t = 1.3 + Math.random() * 1.5; c.b.lastChild.textContent = c.k; c.b.className = ""; };
      cells.forEach(reroll);
      const out = () => ({ trash, coral, fish, turtle });
      function pick(i) {
        const c = cells[i]; if (!c || !c.k || st.done || c.k === "🌊" || c.k === "🫧") return;
        if (c.k === "🛍️" || c.k === "🥤") { trash++; SFX.play("pickup"); msg(c.k === "🛍️" ? "Vớt được túi nilon! Rùa biển hay nuốt nhầm túi vì tưởng là sứa." : "Nhặt cái ly nhựa trôi dạt. Rạn san hô sạch hơn một chút rồi!", "good"); }
        else if (c.k === "🪸") { coral++; air -= 0.07; SFX.play("error"); c.b.className = "bad"; msg("Đừng chạm vào san hô! San hô rất dễ chết, mất hàng chục năm mới mọc lại.", "bad"); }
        else if (c.k === "🦔") { SFX.play("hurt"); S.hp = Math.max(1, S.hp - 6); air -= 0.04; c.b.className = "bad"; msg("Ui da! Đụng trúng gai nhím biển 🦔", "bad"); }
        else if (c.k === "🐠") { fish++; change("mood", 1, false); SFX.play("bubble"); msg(`📸 ${FISHFACT[Math.floor(Math.random() * FISHFACT.length)]}`); }
        else if (c.k === "🐢") { turtle = true; change("mood", 8); SFX.play("win"); msg("📸 Một chú rùa biển bơi ngang qua! Chỉ chụp ảnh thôi, đừng chạm nhé 🐢", "good"); }
        if (c.b.className !== "bad") c.b.className = "ok";
        c.k = "🫧"; c.b.lastChild.textContent = "🫧"; c.t = 0.7;
      }
      msg("Thả mình xuống làn nước trong xanh…");
      return {
        tick(dt) {
          air -= dt / (24 + 4 * (skillLv("song") - 1));
          o2.fill(air, air < 0.25 ? "#d9534f" : "#2fa3c7"); o2.label(`🫧 Dưỡng khí ${Math.max(0, Math.ceil(air * 100))}%`);
          for (const c of cells) { c.t -= dt; if (c.t <= 0) reroll(c); }
          if (st.key) pick(st.key - 1);
          if (st.hit) finish(out());
          else if (air <= 0) { msg("Hết dưỡng khí, phải ngoi lên thôi!", "bad"); finish(out()); }
        },
        quit: () => out(),
      };
    },
  });
  document.body.classList.remove("underwater");
  endAction();
  const r = res || { trash: 0, coral: 0, fish: 0, turtle: false };
  const pay = r.trash * 10000 + Math.min(5, r.fish) * 8000 + (r.turtle ? 25000 : 0);
  if (pay) { change("money", pay); S.stats.earned += pay; SFX.play("coin"); }
  S.cnt.seaTrash = (S.cnt.seaTrash || 0) + r.trash;
  addXp("song", 8 + r.fish); change("energy", -10); change("mood", 6 - r.coral * 3);
  tick("dive"); S.cnt.fishSeen = (S.cnt.fishSeen || 0) + r.fish; if (r.turtle) S.cnt.turtle = 1;
  stamp("honmun"); jobDone();
  toast("🤿 Lặn ở Hòn Mun", `Nhặt ${r.trash} món rác nhựa, chụp ${r.fish} ảnh cá${r.fish > 5 ? " (trạm mua tối đa 5)" : ""}${r.turtle ? " và 1 ảnh rùa biển 🐢" : ""}: trạm bảo tồn trả ${money(pay)}.${r.coral ? ` Bạn lỡ chạm san hô ${r.coral} lần 😟.` : ""} Hòn Mun là khu bảo tồn biển đầu tiên của Việt Nam (2001). Ở đây cấm bẻ san hô, cấm bắt hải sản trong vùng lõi.`, "#0b6e8a");
  save();
}

/* ---------------- 5. daily chores + badges ---------------- */
const CHORES = [
  { id: "scrap", n: 8, icon: "🧴", text: "Nhặt 8 ve chai", pay: 30000 },
  { id: "dua", n: 4, icon: "🥥", text: "Bán 4 trái dừa ở xe dừa", pay: 40000 },
  { id: "palm", n: 3, icon: "🌴", text: "Trèo cây hái 3 trái dừa", pay: 25000 },
  { id: "fish", n: 2, icon: "🎣", text: "Câu được 2 con cá", pay: 40000, need: () => inv.count("cancau") },
  { id: "deliver", n: 2, icon: "📦", text: "Giao 2 đơn hàng cho Cô Lan", pay: 50000, need: () => S.bike.own },
  { id: "serve", n: 8, icon: "🏪", text: "Bán 8 món ở quán của bạn", pay: 60000, need: () => S.shop.own },
  { id: "pray", n: 1, icon: "🙏", text: "Thắp nhang hoặc vái Phật trên chùa Long Sơn", pay: 20000 },
  { id: "gift", n: 1, icon: "🎁", text: "Tặng quà cho một người quen", pay: 25000 },
  { id: "chat", n: 3, icon: "💬", text: "Trò chuyện với 3 người", pay: 20000 },
  { id: "net", n: 1, icon: "🌅", text: "Phụ chú Ba kéo lưới sáng sớm", pay: 30000 },
  { id: "quiz", n: 2, icon: "🧠", text: "Trả lời đúng 2 câu đố của Sư thầy", pay: 30000 },
  { id: "dive", n: 1, icon: "🤿", text: "Lặn ngắm san hô Hòn Mun", pay: 50000, need: () => S.cnt.cable },
];
const CHORE = Object.fromEntries(CHORES.map((c) => [c.id, c]));
function dailyList() {
  if (S.daily.day !== S.day) S.daily = { day: S.day, bonus: false, list: shuffle(CHORES.filter((c) => !c.need || c.need())).slice(0, 3).map((c) => ({ id: c.id, n: c.n, have: 0 })) };
  return S.daily;
}
function tick(key, n = 1) {
  S.cnt[key] = (S.cnt[key] || 0) + n;
  if (!G.started) return;
  const d = dailyList();
  for (const c of d.list) if (c.id === key && c.have < c.n) {
    c.have = Math.min(c.n, c.have + n);
    if (c.have >= c.n) {
      const ch = CHORE[key];
      change("money", ch.pay); S.stats.earned += ch.pay; change("mood", 3); S.cnt.chores = (S.cnt.chores || 0) + 1;
      SFX.play("combo"); toast("📋 Xong việc vặt!", `${ch.icon} ${ch.text} — tổ dân phố thưởng ${money(ch.pay)}`, "#2fa36b");
      if (!d.bonus && d.list.every((x) => x.have >= x.n)) { d.bonus = true; change("money", 50000); S.stats.earned += 50000; toast("🌟 Siêng quá!", "Xong hết việc vặt hôm nay, thưởng thêm 50.000đ. Mai có việc mới trên bảng 📋 ở quảng trường.", "#b8860b"); }
    }
  }
}
const BOARD = { x: 5.2, z: 63 };
{
  const g = new THREE.Group(), y = H(BOARD.x, BOARD.z); g.position.set(BOARD.x, y, BOARD.z); g.rotation.y = Math.PI; scene.add(g);
  const wood = mat(0x8a5a35);
  add(g, new THREE.BoxGeometry(0.12, 2, 0.12), wood, -0.8, 1, 0); add(g, new THREE.BoxGeometry(0.12, 2, 0.12), wood, 0.8, 1, 0);
  const tex = canvasTex(256, 160, (c, w, h) => {
    c.fillStyle = "#6b4a2b"; c.fillRect(0, 0, w, h); c.fillStyle = "#efe3c4"; c.fillRect(10, 10, w - 20, h - 20);
    c.fillStyle = "#b5532f"; c.font = "800 26px Manrope, sans-serif"; c.textAlign = "center"; c.fillText("📋 VIỆC VẶT", w / 2, 46);
    c.fillStyle = "#333"; c.font = "600 16px Manrope, sans-serif"; ["Tổ dân phố cần người", "giúp mỗi ngày.", "Có thưởng!"].forEach((l, i) => c.fillText(l, w / 2, 82 + i * 22));
  });
  add(g, new THREE.BoxGeometry(1.9, 1.2, 0.08), new THREE.MeshStandardMaterial({ map: tex }), 0, 1.5, 0);
  colliders.push({ x: BOARD.x, z: BOARD.z, r: 0.5 });
}
function boardMenu() {
  const d = dailyList();
  openMenu({
    icon: "📋", who: "Bảng tin tổ dân phố", title: `Việc vặt ngày ${S.day}`,
    text: `${d.list.map((c) => `${c.have >= c.n ? "✅" : CHORE[c.id].icon} ${CHORE[c.id].text} (${c.have}/${c.n}) — ${money(CHORE[c.id].pay)}`).join("\n")}\n\nXong cả 3 việc được thưởng thêm 50.000đ. Mỗi sáng có việc mới.`,
    options: [{ label: "Đã hiểu" }],
  });
}
const anyAff = (v) => Object.keys(NPCINFO).some((id) => rel(id).aff >= v);
const BADGES = [
  { id: "trash100", icon: "♻️", name: "Chiến binh xanh", desc: "Nhặt 100 ve chai làm sạch bãi biển", ok: () => S.stats.scrap >= 100, prog: () => `${Math.min(100, S.stats.scrap)}/100` },
  { id: "vodai", icon: "🐉", name: "Vô địch võ đài", desc: "Thắng cả 5 võ sĩ ở Võ đài Trầm Hương", ok: () => (S.fight?.beat || 0) >= 5, prog: () => `${S.fight?.beat || 0}/5` },
  { id: "rich", icon: "💰", name: "Triệu phú phố biển", desc: "Có 1.000.000đ trong túi", ok: () => S.money >= 1000000 },
  { id: "stamps", icon: "📮", name: "Hộ chiếu đầy dấu", desc: "Nhận đủ tất cả dấu hộ chiếu", ok: () => STAMPS.every((s) => S.stamps[s.id]), prog: () => `${STAMPS.filter((s) => S.stamps[s.id]).length}/${STAMPS.length}` },
  { id: "collect", icon: "🏺", name: "Nhà sưu tầm", desc: "Tìm đủ bộ sưu tập", ok: () => COLLECT.every((c) => S.found[c.id]), prog: () => `${COLLECT.filter((c) => S.found[c.id]).length}/${COLLECT.length}` },
  { id: "fish20", icon: "🎣", name: "Cần thủ vịnh Nha Trang", desc: "Câu được 20 con cá", ok: () => (S.jobs.fish || 0) >= 20, prog: () => `${Math.min(20, S.jobs.fish || 0)}/20` },
  { id: "camu", icon: "🐡", name: "Săn cá mú", desc: "Câu được một con cá mú quý", ok: () => !!S.found.fish_camu },
  { id: "ship20", icon: "📦", name: "Shipper chăm chỉ", desc: "Giao 20 đơn hàng", ok: () => (S.cnt.deliver || 0) >= 20, prog: () => `${Math.min(20, S.cnt.deliver || 0)}/20` },
  { id: "shop100", icon: "🍜", name: "Quán quen của phố", desc: "Bán 100 món ở quán của bạn", ok: () => S.shop.served >= 100, prog: () => `${Math.min(100, S.shop.served)}/100` },
  { id: "rep80", icon: "⭐", name: "Quán ngon có tiếng", desc: "Danh tiếng quán đạt 80", ok: () => S.shop.rep >= 80, prog: () => `${Math.round(S.shop.rep)}/80` },
  { id: "family", icon: "🤝", name: "Như người nhà", desc: "Thân thiết 70 điểm với một người", ok: () => anyAff(70) },
  { id: "master", icon: "🎓", name: "Bậc thầy", desc: "Một kỹ năng đạt cấp tối đa", ok: () => SKILLS.some((k) => skillLv(k.id) >= 5) },
  { id: "house", icon: "🏠", name: "An cư lạc nghiệp", desc: "Mua được nhà riêng", ok: () => S.house.own },
  { id: "decor", icon: "🛋️", name: "Tổ ấm", desc: "Sắm đủ nội thất cho nhà", ok: () => DECOR.every((d) => S.house.decor[d.id]), prog: () => `${DECOR.filter((d) => S.house.decor[d.id]).length}/${DECOR.length}` },
  { id: "cable", icon: "🚡", name: "Vượt biển trên không", desc: "Đi cáp treo ra Hòn Tre", ok: () => (S.cnt.cable || 0) > 0 },
  { id: "dive5", icon: "🤿", name: "Thợ lặn Hòn Mun", desc: "Lặn ngắm san hô 5 lần", ok: () => (S.cnt.dive || 0) >= 5, prog: () => `${Math.min(5, S.cnt.dive || 0)}/5` },
  { id: "turtle", icon: "🐢", name: "Bạn của rùa biển", desc: "Gặp rùa biển khi lặn", ok: () => !!S.cnt.turtle },
  { id: "reef", icon: "🪸", name: "Người giữ rạn san hô", desc: "Vớt 20 món rác nhựa dưới biển", ok: () => (S.cnt.seaTrash || 0) >= 20, prog: () => `${Math.min(20, S.cnt.seaTrash || 0)}/20` },
  { id: "storm", icon: "⛈️", name: "Vượt bão", desc: "Trải qua 2 phút giữa cơn bão", ok: () => (S.cnt.stormT || 0) >= 120 },
  { id: "aomua", icon: "☔", name: "Buôn may bán đắt", desc: "Bán 10 cái áo mưa lúc trời mưa", ok: () => (S.cnt.aomua || 0) >= 10, prog: () => `${Math.min(10, S.cnt.aomua || 0)}/10` },
  { id: "chores", icon: "📋", name: "Siêng năng", desc: "Hoàn thành 15 việc vặt", ok: () => (S.cnt.chores || 0) >= 15, prog: () => `${Math.min(15, S.cnt.chores || 0)}/15` },
  { id: "quiz", icon: "🧠", name: "Am hiểu xứ Trầm", desc: "Trả lời đúng 15 câu đố văn hóa", ok: () => (S.cnt.quiz || 0) >= 15, prog: () => `${Math.min(15, S.cnt.quiz || 0)}/15` },
  { id: "days", icon: "📅", name: "Dân Nha Trang chính hiệu", desc: "Sống ở Nha Trang 15 ngày", ok: () => S.day >= 15, prog: () => `${Math.min(15, S.day)}/15` },
  { id: "pet", icon: "🐒", name: "Bạn của Mít", desc: "Thuần hóa chú khỉ Mít", ok: () => S.pet.tamed },
];
let badgeT = 2;
function checkBadges(dt) {
  badgeT -= dt; if (badgeT > 0) return; badgeT = 2;
  for (const b of BADGES) if (!S.badges[b.id] && b.ok()) {
    S.badges[b.id] = S.day; SFX.play("badge");
    toast(`🏅 Huy hiệu mới: ${b.icon} ${b.name}`, `${b.desc}. Xem tất cả trong túi đồ (Tab) → Huy hiệu.`, "#b8860b");
    return;
  }
}
function badgesSilently() { let n = 0; for (const b of BADGES) if (!S.badges[b.id] && b.ok()) { S.badges[b.id] = S.day; n++; } return n; }

/* ---------------- 6. your own house ---------------- */
const HOUSE = { x: 44, z: 46, w: 7, d: 6, price: 3000000 };
HOUSE.y = (() => { let m = -9; for (let i = -3.5; i <= 3.5; i += 0.5) for (let j = -3; j <= 3; j += 0.5) m = Math.max(m, H(HOUSE.x + i, HOUSE.z + j)); return m + 0.12; })();
const DECOR = [
  { id: "tranh", icon: "🖼️", name: "Tranh thuyền buồm vịnh Nha Trang", price: 120000, comfort: 1 },
  { id: "cay", icon: "🪴", name: "Chậu mai vàng", price: 90000, comfort: 1 },
  { id: "den", icon: "🏮", name: "Đèn lồng đỏ", price: 70000, comfort: 1, sub: "Tối tự sáng" },
  { id: "radio", icon: "📻", name: "Radio cũ", price: 150000, comfort: 1, sub: "Nghe nhạc dân ca, bản tin thời tiết" },
  { id: "beca", icon: "🐠", name: "Bể cá cảnh", price: 250000, comfort: 2 },
  { id: "tu", icon: "🗄️", name: "Tủ trưng bày bộ sưu tập", price: 200000, comfort: 1, sub: "Trưng các món sưu tập bạn tìm được" },
  { id: "bantho", icon: "🪔", name: "Bàn thờ gia tiên", price: 300000, comfort: 2, sub: "Thắp nhang mỗi ngày: bình an, vui vẻ" },
  { id: "vong", icon: "🌴", name: "Võng trước hiên", price: 100000, comfort: 1, sub: "Nằm võng hồi năng lượng" },
];
const comfort = () => DECOR.reduce((a, d) => a + (S.house.decor[d.id] ? d.comfort : 0), 0);
const inHouse = (x, z) => Math.abs(x - HOUSE.x) < HOUSE.w / 2 && Math.abs(z - HOUSE.z) < HOUSE.d / 2;
const inStall = (x, z) => S.shop.own && Math.abs(x - LOT.x) < 4 && Math.abs(z - LOT.z) < 3;
const HW = (lx, lz) => ({ x: HOUSE.x + lx, z: HOUSE.z + lz });   // house faces +z (door south)
const house = new THREE.Group(); house.position.set(HOUSE.x, HOUSE.y, HOUSE.z); scene.add(house);
const houseTile = A.tileTex.clone(); houseTile.repeat.set(3, 1.5); houseTile.needsUpdate = true;
const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8c9a8, map: A.plasterTex, roughness: 0.92 }), frontMat = new THREE.MeshStandardMaterial({ color: 0xd8c9a8, map: A.plasterTex, roughness: 0.9, transparent: true, opacity: 1 }), roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: houseTile, roughness: 0.85, transparent: true, opacity: 1 });
const deco = {};
{
  const wood = mat(0x8a5a35), floorM = mat(0xc9a37a), dark = mat(0x2b3d4a);
  add(house, new THREE.BoxGeometry(HOUSE.w, 0.4, HOUSE.d), floorM, 0, -0.2, 0);
  const W2 = HOUSE.w / 2, D2 = HOUSE.d / 2, WH = 2.8;
  add(house, new THREE.BoxGeometry(HOUSE.w, WH, 0.2), wallMat, 0, WH / 2, -D2 + 0.1);
  add(house, new THREE.BoxGeometry(0.2, WH, HOUSE.d), wallMat, -W2 + 0.1, WH / 2, 0);
  add(house, new THREE.BoxGeometry(0.2, WH, HOUSE.d), wallMat, W2 - 0.1, WH / 2, 0);
  const side = (HOUSE.w - 1.6) / 2;
  add(house, new THREE.BoxGeometry(side, WH, 0.2), frontMat, -(0.8 + side / 2), WH / 2, D2 - 0.1);
  add(house, new THREE.BoxGeometry(side, WH, 0.2), frontMat, 0.8 + side / 2, WH / 2, D2 - 0.1);
  add(house, new THREE.BoxGeometry(1.6, 0.6, 0.2), frontMat, 0, WH - 0.3, D2 - 0.1);
  for (const x of [-W2 + 0.05, W2 - 0.05]) add(house, new THREE.BoxGeometry(0.06, 1, 1.4), dark, x, 1.6, 0.6);
  add(house, new THREE.BoxGeometry(1.2, 0.9, 0.06), dark, -2, 1.6, D2 - 0.02);
  const roof = add(house, new THREE.ConeGeometry((HOUSE.w + 1.2) / Math.SQRT2, 2.2, 4), roofMat, 0, WH + 1.1, 0);
  roof.rotation.y = Math.PI / 4; roof.scale.z = (HOUSE.d + 1.2) / (HOUSE.w + 1.2);
  HOUSE.roof = roof;
  { // porch details: door frame, step, window frame, flower pots
    const B = A.builder(), fr = A.M.flat(0xf4efe4);
    B.box(fr, 1.9, 0.16, 0.26, 0, 2.3, D2 + 0.02); for (const sx of [-0.88, 0.88]) B.box(fr, 0.14, 2.3, 0.26, sx, 1.15, D2 + 0.02);
    B.box(A.M.flat(0xcfc6b4), 2.4, 0.16, 0.8, 0, -0.08, D2 + 0.45);
    B.box(fr, 1.45, 0.1, 0.14, -2, 2.1, D2 + 0.04); B.box(fr, 1.55, 0.1, 0.26, -2, 1.1, D2 + 0.1);
    A.potPlant(B, -1.3, 0, D2 + 0.5, "pink"); A.potPlant(B, 1.3, 0, D2 + 0.5, "green");
    B.build(house);
  }
  // bed + table (always there)
  add(house, new THREE.BoxGeometry(1.3, 0.45, 2.2), wood, -2.6, 0.22, -1.7);
  add(house, new THREE.BoxGeometry(1.2, 0.15, 2), mat(0xf4efe2), -2.6, 0.52, -1.7);
  add(house, new THREE.BoxGeometry(0.8, 0.14, 0.4), mat(0x9fd8ea), -2.6, 0.65, -2.5);
  add(house, new THREE.BoxGeometry(1.1, 0.08, 0.8), wood, 2.4, 0.78, -0.6);
  for (const [x, z] of [[1.95, -0.95], [2.85, -0.95], [1.95, -0.25], [2.85, -0.25]]) add(house, new THREE.BoxGeometry(0.07, 0.78, 0.07), wood, x, 0.39, z);
  // decorations (hidden until bought)
  const g = (id) => { const o = new THREE.Group(); o.visible = false; house.add(o); deco[id] = o; return o; };
  const ptex = canvasTex(160, 100, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#ffc98a"); gr.addColorStop(0.55, "#7fd0e0"); gr.addColorStop(1, "#1b7f93");
    c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = "#ffef9a"; c.beginPath(); c.arc(120, 34, 12, 0, 7); c.fill();
    c.fillStyle = "#5a3a22"; c.fillRect(48, 68, 46, 8); c.fillStyle = "#e2463a"; c.beginPath(); c.moveTo(70, 66); c.lineTo(70, 22); c.lineTo(96, 62); c.fill();
    c.fillStyle = "#4f8a52"; c.beginPath(); c.moveTo(0, 60); c.lineTo(26, 40); c.lineTo(52, 60); c.fill();
    c.strokeStyle = "#8a5a35"; c.lineWidth = 8; c.strokeRect(0, 0, w, h);
  });
  add(g("tranh"), new THREE.BoxGeometry(1.5, 0.95, 0.05), new THREE.MeshStandardMaterial({ map: ptex }), 0.3, 1.7, -D2 + 0.24);
  const cay = g("cay"); cay.position.set(-2.9, 0, 2.3);
  add(cay, new THREE.CylinderGeometry(0.28, 0.2, 0.45, 10), mat(0xb5532f), 0, 0.22, 0);
  add(cay, new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), wood, 0, 0.8, 0);
  for (let i = 0; i < 14; i++) add(cay, new THREE.SphereGeometry(0.07, 6, 4), mat(0xffd23f, { emissive: 0x332200 }), Math.sin(i * 2.3) * 0.38, 1.05 + Math.cos(i * 1.7) * 0.25, Math.cos(i * 2.3) * 0.38);
  const den = g("den");
  HOUSE.lantern = add(den, new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd23c3c, emissive: 0xff5a2a, emissiveIntensity: 0.2 }), 0, 2.25, 0.4);
  HOUSE.lantern.scale.y = 1.2;
  add(den, new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), dark, 0, 2.7, 0.4);
  const radio = g("radio");
  add(radio, new THREE.BoxGeometry(0.55, 0.32, 0.22), mat(0x6b4a2b), 2.4, 0.98, -0.6);
  add(radio, new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12).rotateX(Math.PI / 2), mat(0x2b2b2b), 2.25, 0.98, -0.48);
  add(radio, new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), dark, 2.6, 1.35, -0.62).rotation.z = 0.4;
  const beca = g("beca");
  add(beca, new THREE.BoxGeometry(1.1, 0.75, 0.5), wood, 2.7, 0.37, 2.3);
  const tank = add(beca, new THREE.BoxGeometry(1, 0.6, 0.45), new THREE.MeshStandardMaterial({ color: 0x7fd0e0, transparent: true, opacity: 0.45, roughness: 0.05 }), 2.7, 1.05, 2.3, { cast: false });
  tank.renderOrder = 2;
  HOUSE.fish = [0, 1, 2].map((i) => add(beca, new THREE.BoxGeometry(0.12, 0.07, 0.03), mat([0xff7a2a, 0xffd23f, 0xe2463a][i]), 2.7, 1, 2.3));
  const tu = g("tu"); tu.position.set(-3.05, 0, 0.4);
  add(tu, new THREE.BoxGeometry(0.4, 1.9, 1.5), wood, 0, 0.95, 0);
  for (const y of [0.55, 1.1, 1.65]) add(tu, new THREE.BoxGeometry(0.42, 0.05, 1.45), mat(0xc9a37a), 0.02, y, 0);
  HOUSE.shelf = COLLECT.map((c, i) => { const s = emojiSprite(c.icon, 0.38, false); s.position.set(0.25, 0.75 + Math.floor(i / 2) * 0.55, -0.35 + (i % 2) * 0.7); s.renderOrder = 1; s.material.depthTest = true; tu.add(s); return s; });
  const bt = g("bantho"); bt.position.set(1.6, 0, -2.6);
  add(bt, new THREE.BoxGeometry(1.3, 1.1, 0.5), mat(0x7a2a1a), 0, 0.55, 0);
  add(bt, new THREE.BoxGeometry(1.1, 0.5, 0.35), mat(0xb8860b), 0, 1.35, -0.02);
  add(bt, new THREE.BoxGeometry(0.25, 0.32, 0.03), mat(0xf4efe2), -0.3, 1.4, 0.17); add(bt, new THREE.BoxGeometry(0.25, 0.32, 0.03), mat(0xf4efe2), 0.3, 1.4, 0.17);
  add(bt, new THREE.CylinderGeometry(0.1, 0.08, 0.14, 10), mat(0x9c7a52), 0, 1.17, 0.1);
  HOUSE.incense = add(bt, new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff5a2a }), 0, 1.45, 0.1);
  const vong = g("vong"); vong.position.set(1.6, 0, D2 + 1.7);
  for (const x of [-1.2, 1.2]) add(vong, new THREE.CylinderGeometry(0.07, 0.08, 1.7, 6), wood, x, 0.85 - 0.12, 0);
  const cloth = mat(0xe2463a);
  add(vong, new THREE.BoxGeometry(1.32, 0.04, 0.6), cloth, -0.6, 1.2, 0).rotation.z = -0.43;
  add(vong, new THREE.BoxGeometry(1.32, 0.04, 0.6), cloth, 0.6, 1.2, 0).rotation.z = 0.43;
  // walls + bed colliders
  const wall = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.45); for (let i = 0; i <= n; i++) colliders.push({ x: HOUSE.x + lerp(x0, x1, i / n), z: HOUSE.z + lerp(z0, z1, i / n), r: 0.24, h: HOUSE.y + 3 }); };
  wall(-W2 + 0.1, -D2 + 0.1, W2 - 0.1, -D2 + 0.1); wall(-W2 + 0.1, -D2 + 0.1, -W2 + 0.1, D2 - 0.1); wall(W2 - 0.1, -D2 + 0.1, W2 - 0.1, D2 - 0.1);
  wall(-W2 + 0.1, D2 - 0.1, -1.05, D2 - 0.1); wall(1.05, D2 - 0.1, W2 - 0.1, D2 - 0.1);
  colliders.push({ x: HOUSE.x - 2.6, z: HOUSE.z - 2.2, r: 0.55 }, { x: HOUSE.x - 2.6, z: HOUSE.z - 1.2, r: 0.55 }, { x: HOUSE.x + 2.4, z: HOUSE.z - 0.6, r: 0.5 });
  PLATFORMS.push({ cx: HOUSE.x, cz: HOUSE.z, hw: W2, hd: D2, y: HOUSE.y });
  shadeSpots.push([HOUSE.x, HOUSE.z, 3.4]);
}
const houseSign = labelSprite(`🏠 NHÀ BÁN · ${money(HOUSE.price)}`, { size: 1, bg: "rgba(181,83,47,.92)" });
houseSign.position.set(HOUSE.x + 2.2, HOUSE.y + 2.2, HOUSE.z + HOUSE.d / 2 + 1.2); scene.add(houseSign);
const houseName = labelSprite("🏠 Nhà của bạn", { size: 0.9, bg: "rgba(47,163,107,.9)" });
houseName.position.set(HOUSE.x, HOUSE.y + 3.4, HOUSE.z + HOUSE.d / 2 + 0.3); houseName.visible = false; scene.add(houseName);
function syncHouse() {
  const own = liveIn();
  houseSign.visible = !own; houseName.visible = own;
  wallMat.color.setHex(own ? 0xf2deb0 : 0xb3a892); frontMat.color.copy(wallMat.color); roofMat.color.setHex(own ? 0xc0582f : 0x8a5f4a);
  for (const d of DECOR) deco[d.id].visible = own && !!S.house.decor[d.id];
  HOUSE.shelf.forEach((s, i) => (s.visible = !!S.found[COLLECT[i].id]));
}
function buyHouseMenu() {
  openMenu({
    icon: "🏠", who: "Nhà cấp 4 cần bán · chính chủ", title: `Căn nhà nhỏ gần biển — ${money(HOUSE.price)}`,
    text: "Nhà cũ nhưng chắc chắn, cách biển vài trăm mét. Có nhà rồi thì ngủ miễn phí, sắm sửa nội thất, nhà càng ấm cúng ngủ càng ngon. Mua xong chủ cũ sửa sang, sơn lại cho bạn.",
    options: [
      { label: `🏠 Mua nhà — ${money(HOUSE.price)}`, sub: S.money < HOUSE.price ? `Còn thiếu ${money(HOUSE.price - S.money)}` : "Từ nay bạn có tổ ấm riêng ở Nha Trang", disabled: S.money < HOUSE.price, fn: buyHouse },
      { label: `🔑 Thuê nguyên căn 1 tuần — ${money(svc("sau", 450000))}`, sub: liveIn() ? `Gia hạn thêm 7 ngày (đang thuê tới ngày ${S.house.rent})` : "Ở được ngay, sắm nội thất được · có hóa đơn điện nước mỗi Chủ nhật", disabled: S.money < svc("sau", 450000), fn: rentHouse },
      { label: "Để dành thêm tiền đã" },
    ],
  });
}
async function buyHouse() {
  change("money", -HOUSE.price); SFX.play("win");
  await fade("🔨 Sửa sang, sơn lại căn nhà…", 2000, "Hàng xóm qua phụ một tay");
  S.house.own = true; syncHouse(); change("mood", 20);
  toast("🏠 Bạn đã có nhà riêng!", "Từ hai bàn tay trắng đến một mái nhà. Vào nhà nhấn E ở góc 🛋️ để sắm sửa nội thất; giường 🛏️ để ngủ miễn phí.", "#2fa36b");
  save();
}
function decorMenu() {
  openMenu({
    icon: "🛋️", who: `Sắm sửa nội thất · độ ấm cúng ${comfort()}`, title: "Cô Lan chở hàng tới tận nhà",
    text: () => `Trong túi: ${money(S.money)}. Mỗi món tăng độ ấm cúng: ngủ ở nhà hồi thêm tâm trạng và sức khỏe.`,
    options: () => [...DECOR.map((d) => ({
      label: `${d.icon} ${d.name} — ${money(svc("lan", d.price))}`, sub: S.house.decor[d.id] ? "✅ Đã có" : `${d.sub ? d.sub + " · " : ""}+${d.comfort} ấm cúng`, keep: true,
      disabled: !!S.house.decor[d.id] || S.money < svc("lan", d.price),
      fn: () => { change("money", -svc("lan", d.price)); S.house.decor[d.id] = S.day; syncHouse(); SFX.play("pickup"); addAff("lan", 1); save(); },
    })), { label: "Xong" }],
  });
}
function altarIncense() {
  if (S.house.altarDay === S.day) { banner("Hôm nay đã thắp nhang cho ông bà rồi.", ""); return; }
  startAction({
    name: "altar", dur: 3.2, spot: { ...HW(1.6, -1.6), y: HOUSE.y, rot: Math.PI }, cam: { yaw: 2.6, dist: 5, h: 1.4 },
    pose: (t) => pose({ lax: -1.6, rax: -1.6, laz: 0.35, raz: -0.35, le: -1, re: -1, torsoX: 0.12 + Math.max(0, Math.sin(t * 2.4)) * 0.25 }),
    onEnd() { S.house.altarDay = S.day; S.binhAn = Math.max(S.binhAn, 180); change("mood", 8); SFX.play("bell"); toast("🪔 Thắp nhang ông bà", "Người Việt thờ cúng tổ tiên để tỏ lòng biết ơn, \"uống nước nhớ nguồn\". Bạn được Bình an thêm 3 tiếng.", "#b5532f"); save(); },
  });
}
function lieHammock() {
  const p = HW(1.6, HOUSE.d / 2 + 1.7);
  startAction({
    name: "sit", dur: Infinity, cancel: true, cancelLabel: "Rời võng", spot: { x: p.x, z: p.z, y: HOUSE.y + 0.8, rot: Math.PI / 2 }, cam: { yaw: 1.4, dist: 6, h: 0.8 }, snap: 6,
    pose: (t) => ({ ...POSES.lie, bodyRX: -Math.PI / 2 + 0.25, torsoZ: Math.sin(t * 1.3) * 0.08 }),
    update(t, dt) { change("energy", dt * 0.45, false); change("mood", dt * 0.06, false); deco.vong.rotation.x = Math.sin(t * 1.3) * 0.06; },
    onEnd() { deco.vong.rotation.x = 0; },
  });
}
let radioNews = 0;
const NEWS = [
  "Lễ hội Tháp Bà Po Nagar diễn ra từ ngày 20 đến 23 tháng 3 âm lịch hằng năm, có múa bóng dâng hoa rất đẹp.",
  "Năm 2003, vịnh Nha Trang được kết nạp vào Câu lạc bộ các vịnh đẹp nhất thế giới.",
  "Yến sào Khánh Hòa được khai thác ở các đảo đá ven biển; chim yến làm tổ bằng nước bọt.",
  "Lễ Cầu Ngư của ngư dân miền Trung là dịp tạ ơn cá Ông (cá voi) và cầu mùa biển bình yên.",
  "Viện Hải dương học Nha Trang thành lập năm 1922, có bảo tàng trưng bày hàng nghìn mẫu sinh vật biển.",
  "Bác sĩ Alexandre Yersin gắn bó với Nha Trang, nơi ông lập phòng thí nghiệm và sống những năm cuối đời.",
];
function radioToggle() {
  G.radio = !G.radio;
  if (G.radio) {
    SFX.play("click"); banner("📻 Đài phát thanh: nhạc ngũ cung dân gian", "", 2200);
    toast("📻 Bản tin", `${forecastText()} · ${NEWS[radioNews++ % NEWS.length]}`, "#2f6f9f");
  } else banner("📻 Tắt radio", "", 1200);
}
function sleepHome() {
  if (S.min >= 9 * 60 && S.min < 18 * 60 && S.energy > 70) { banner("Còn khỏe mà, ngủ chi giờ này!", ""); return; }
  sleep("home");
}
function updateHouse(dt, t) {
  const pp = player.position, inside = inHouse(pp.x, pp.z) && pp.y > HOUSE.y - 0.5;
  roofMat.opacity = lerp(roofMat.opacity, inside ? 0.18 : 1, Math.min(1, dt * 6));
  roofMat.depthWrite = roofMat.opacity > 0.95;
  frontMat.opacity = lerp(frontMat.opacity, inside ? 0.22 : 1, Math.min(1, dt * 6)); frontMat.depthWrite = frontMat.opacity > 0.95;
  if (S.house.decor.den && HOUSE.lantern) HOUSE.lantern.material.emissiveIntensity = 0.2 + 1.6 * (1 - dayLight);
  if (S.house.decor.beca) HOUSE.fish.forEach((f, i) => { const a = t * (0.6 + i * 0.25) + i * 2; f.position.set(2.7 + Math.cos(a) * 0.35, 0.95 + Math.sin(t * 1.3 + i) * 0.12, 2.3 + Math.sin(a) * 0.12); f.rotation.y = -a; });
  if (HOUSE.incense) HOUSE.incense.visible = S.house.altarDay === S.day;
  // radio shuts off when you walk away
  if (G.radio && Math.hypot(pp.x - HOUSE.x, pp.z - HOUSE.z) > 14) { G.radio = false; banner("📻 Radio tự tắt khi bạn đi xa", "", 1400); }
}

/* ---------------- 7. background music ---------------- */
let musicT = 0;
function updateMusic(dt) {
  musicT -= dt; if (musicT > 0) return; musicT = 1;
  const h = S.min / 60, p = player.position;
  const temple = Math.hypot(p.x - P.hill.x, p.z - P.hill.z) < 28 || Math.hypot(p.x - P.ponagar.x, p.z - P.ponagar.z) < 18;
  const sea = G.swim || treDist(p.x, p.z) < 30 || coastDist(p.x, p.z) < -8;
  const timeMode = (h >= 5 && h < 7) || (h >= 16.5 && h < 19) ? "dusk" : h >= 7 && h < 16.5 ? "day" : "night";
  SFX.music(!G.started || G.fight ? null : G.radio ? "radio" : G.storm ? null : temple ? "temple" : sea ? "sea" : timeMode);
}

/* ---------------- positional soundscape + footsteps ---------------- */
function surfaceAt(p) {
  if (G.wading) return "water";
  const g = H(p.x, p.z);
  if (p.y > g + 0.35) return "wood";   // pier, monkey bridge, decks, floors
  const near = (q, r) => Math.hypot(p.x - q.x, p.z - q.z) < r;
  if (near(P.plaza, 9) || near(P.hill, 11.4) || near(P.ponagar, 8.6)) return "stone";
  if (ROADS.some((r) => polyDist(p.x, p.z, r, 3) < 2.3)) return "stone";
  if (coastDist(p.x, p.z) < 7 || isletDist(p.x, p.z) < 9 || treDist(p.x, p.z) < 14) return "sand";
  if (TRAILS.some((r) => polyDist(p.x, p.z, r, 3) < 1.7)) return "dirt";
  return "grass";
}
let ambT = 0, bellT = 6;
function updateAmbience(dt) {
  ambT -= dt; if (ambT > 0) return; ambT = 0.3;
  if (!G.started || SFX.muted) { SFX.beds && SFX.beds({ cicada: 0, wind: 0, chatter: 0 }); return; }
  const p = player.position, h = S.min / 60, rain = Math.min(1, WX.rain * 1.4);
  const night = h < 5.5 || h >= 18.6;
  const sea = Math.min(Math.abs(coastDist(p.x, p.z)), Math.abs(isletDist(p.x, p.z) - 9), Math.abs(treDist(p.x, p.z) - 14));
  SFX.surf && SFX.surf(G.swim ? 1 : smooth(45, 3, sea) * (G.storm ? 1.6 : 1));
  const inland = smooth(4, 18, coastDist(p.x, p.z));
  const vill = smooth(40, 12, Math.hypot(p.x - P.plaza.x, p.z - P.plaza.z - 3));
  const indoor = inHouse(p.x, p.z) ? 0.4 : 1;
  SFX.beds && SFX.beds({
    cicada: (h >= 8 && h < 17.5 ? 1 : 0) * inland * (1 - rain) * (1 - vill * 0.75) * indoor,
    wind: Math.max(smooth(-25, -55, p.z) * 0.55, smooth(8, 20, p.y) * 0.7, G.storm ? 1 : WX.type === "rain" ? 0.35 : 0) * indoor,
    chatter: vill * (h >= 6 && h < 21.5 ? 1 : 0.1) * (1 - rain * 0.7) * indoor,
  });
  if (night && inland > 0.3 && rain < 0.2 && Math.random() < 0.4 * inland) SFX.chirp(0.012 + Math.random() * 0.02);
  const dT = Math.hypot(p.x - P.hill.x, p.z - P.hill.z);
  bellT -= 0.3;
  if (bellT <= 0) { bellT = 20 + Math.random() * 12; if (dT < 60 && h >= 5 && h < 21) SFX.bell(0.16 * smooth(60, 8, dT)); }
}

/* ---------------- 8. culture quiz with the monk ---------------- */
const QUIZ = [
  { q: "Tháp Bà Po Nagar thờ vị thần nào?", a: ["Nữ thần Thiên Y A Na (Po Inư Nagar)", "Thần Biển", "Phật Bà Quan Âm", "Thánh Gióng"], info: "Người Chăm gọi bà là Po Inư Nagar, người Việt gọi là Thiên Y A Na, mẹ xứ sở." },
  { q: "Tháp Bà Po Nagar do dân tộc nào xây dựng?", a: ["Người Chăm", "Người Khmer", "Người Hoa", "Người Ê Đê"], info: "Quần thể tháp được người Chăm xây khoảng thế kỷ 8 đến 13." },
  { q: "Tượng Kim Thân Phật Tổ trắng trên đồi thuộc chùa nào?", a: ["Chùa Long Sơn", "Chùa Thiên Mụ", "Chùa Một Cột", "Chùa Bái Đính"], info: "Chùa Long Sơn nằm dưới chân đồi Trại Thủy, tượng Phật ngồi trên đỉnh đồi." },
  { q: "Món bún nổi tiếng nhất của Nha Trang là gì?", a: ["Bún chả cá", "Bún bò Huế", "Bún chả", "Bún riêu cua"], info: "Chả cá thường làm từ cá thu, cá mối, ăn cùng nước dùng ngọt thanh." },
  { q: "Nem nướng nổi tiếng của Khánh Hòa gắn với địa danh nào?", a: ["Ninh Hòa", "Cam Ranh", "Vạn Ninh", "Diên Khánh"], info: "Nem nướng Ninh Hòa ăn kèm bánh tráng, rau sống và nước chấm sệt đặc trưng." },
  { q: "Khu bảo tồn biển đầu tiên của Việt Nam là ở đâu?", a: ["Hòn Mun (vịnh Nha Trang)", "Côn Đảo", "Cù Lao Chàm", "Phú Quốc"], info: "Khu bảo tồn biển Hòn Mun được thành lập năm 2001." },
  { q: "Tháp Trầm Hương nằm ở quảng trường nào?", a: ["Quảng trường 2/4", "Quảng trường Ba Đình", "Quảng trường Lâm Viên", "Quảng trường 19/8"], info: "Quảng trường 2/4 bên đường Trần Phú, nhìn thẳng ra biển." },
  { q: "Lễ Cầu Ngư của ngư dân miền Trung tôn thờ ai?", a: ["Cá Ông (cá voi)", "Thần Mặt Trời", "Long Vương", "Thần Núi"], info: "Ngư dân tin cá Ông cứu người gặp nạn trên biển; cá Ông mất được an táng trong lăng." },
  { q: "Nha Trang là thành phố của tỉnh nào?", a: ["Khánh Hòa", "Phú Yên", "Bình Định", "Lâm Đồng"], info: "Khánh Hòa còn được gọi là xứ Trầm Hương." },
  { q: "Viện Hải dương học Nha Trang được thành lập năm nào?", a: ["1922", "1975", "1954", "2000"], info: "Đây là một trong những viện nghiên cứu biển lâu đời nhất Đông Nam Á." },
  { q: "Nhà khoa học nào gắn bó với Nha Trang và lập phòng thí nghiệm tại đây?", a: ["Alexandre Yersin", "Louis Pasteur", "Marie Curie", "Isaac Newton"], info: "Yersin là người tìm ra vi khuẩn dịch hạch, sống và mất ở Nha Trang." },
  { q: "Lễ hội Tháp Bà Po Nagar diễn ra vào tháng mấy âm lịch?", a: ["Tháng 3", "Tháng Giêng", "Tháng 7", "Tháng 10"], info: "Lễ hội chính từ ngày 20 đến 23 tháng 3 âm lịch." },
  { q: "Trầm hương là gì?", a: ["Phần gỗ tích nhựa thơm của cây dó bầu", "Một loại đá quý", "Một loại hoa biển", "Một loại nấm"], info: "Cây dó bị tổn thương tiết nhựa, lâu năm hóa thành trầm, rất quý." },
  { q: "Làng gốm cổ nổi tiếng của người Chăm là làng nào?", a: ["Bàu Trúc", "Bát Tràng", "Thanh Hà", "Phù Lãng"], info: "Gốm Bàu Trúc nặn tay không dùng bàn xoay, nung ngoài trời bằng rơm củi." },
  { q: "Hòn Chồng ở Nha Trang nổi tiếng vì điều gì?", a: ["Những tảng đá xếp chồng lên nhau bên biển", "Ngọn hải đăng cổ", "Rừng ngập mặn", "Suối nước nóng"], info: "Trên một tảng đá có vết lõm giống bàn tay khổng lồ, gắn với truyền thuyết dân gian." },
  { q: "Thuyền thúng của ngư dân được làm bằng gì?", a: ["Tre đan, trét dầu rái cho kín nước", "Gỗ lim", "Nhôm", "Nhựa composite"], info: "Thuyền thúng tròn, nhẹ, dễ xoay trở khi đánh bắt gần bờ." },
  { q: "Chợ lâu đời và lớn nhất trung tâm Nha Trang là chợ nào?", a: ["Chợ Đầm", "Chợ Bến Thành", "Chợ Đông Ba", "Chợ Hàn"], info: "Chợ Đầm có mái hình tròn như bông sen, bán nhiều hải sản khô." },
  { q: "Đảo lớn nhất trong vịnh Nha Trang là đảo nào?", a: ["Hòn Tre", "Hòn Mun", "Hòn Tằm", "Hòn Mực"], info: "Hòn Tre nối với đất liền bằng tuyến cáp treo vượt biển." },
  { q: "Bánh căn được nướng trong dụng cụ gì?", a: ["Khuôn đất nung có nhiều lỗ tròn", "Chảo gang lớn", "Lò vi sóng", "Ống tre"], info: "Bánh căn ăn kèm mỡ hành, nước mắm, xoài xanh hoặc cá kho." },
  { q: "Mùa mưa ở Nha Trang thường rơi vào khoảng tháng nào?", a: ["Tháng 9 đến tháng 12", "Tháng 1 đến tháng 3", "Tháng 4 đến tháng 6", "Mưa đều quanh năm"], info: "Nha Trang nắng nhiều; mưa tập trung cuối năm, đôi khi có bão." },
];
function quizMenu() {
  if (S.quiz.day !== S.day) S.quiz = { day: S.day, n: 0, right: 0 };
  if (S.quiz.n >= 3) {
    openMenu({ icon: "🧘", who: "Sư thầy", title: "Hôm nay đố đủ rồi", text: "Mai con ghé, thầy đố tiếp. Muốn chơi nữa thì mở game Đố vui văn hóa.", options: [{ label: "📖 Mở game Đố vui (game sẽ lưu rồi chuyển trang)", fn: () => { save(); location.href = "quiz.html"; } }, { label: "Dạ" }] });
    return;
  }
  let seen = S.quizSeen || [];
  let pool = QUIZ.map((_, i) => i).filter((i) => !seen.includes(i));
  if (!pool.length) { seen = []; pool = QUIZ.map((_, i) => i); }
  const qi = pool[Math.floor(Math.random() * pool.length)], q = QUIZ[qi];
  S.quizSeen = [...seen, qi];
  openMenu({
    icon: "🧠", who: `Sư thầy đố · câu ${S.quiz.n + 1}/3`, title: q.q, text: "Con chọn đáp án nào?",
    options: shuffle([0, 1, 2, 3]).map((k) => ({ label: q.a[k], fn: () => quizAnswer(q, k === 0) })),
  });
}
function quizAnswer(q, ok) {
  S.quiz.n++;
  if (ok) { S.quiz.right++; tick("quiz"); addAff("su", 2); change("mood", 3); SFX.play("correct"); } else SFX.play("wrong");
  const last = S.quiz.n >= 3;
  if (last && S.quiz.right === 3) { S.binhAn = Math.max(S.binhAn, 120); toast("🧘 Thầy khen", "Ba câu đúng cả ba! Con hiểu quê hương này lắm. Được Bình an 2 tiếng.", "#b8860b"); }
  openMenu({
    icon: ok ? "🎉" : "🤔", who: `Sư thầy · đúng ${S.quiz.right}/${S.quiz.n}`, title: ok ? "Đúng rồi!" : "Chưa đúng rồi con…",
    text: `Đáp án: ${q.a[0]}. ${q.info}`,
    options: [{ label: last ? "Con cảm ơn thầy" : "Câu tiếp theo", fn: last ? () => save() : quizMenu }],
  });
}

/* ---------------- hotspots + per-frame update ---------------- */
function phase3Spots(consider) {
  const pp = player.position;
  if (Math.hypot(pp.x - BOARD.x, pp.z - BOARD.z) < 12) consider({ x: BOARD.x, z: BOARD.z - 0.9, r: 1.8, icon: "📋", label: "Xem bảng việc vặt 📋", act: boardMenu });
  if (G.raining && inv.count("aomua") && Math.hypot(pp.x - P.plaza.x, pp.z - P.plaza.z) < 16) consider({ x: RAINSPOT.x, z: RAINSPOT.z, r: 3.5, icon: "☔", label: `Rao bán áo mưa ☔ (${inv.count("aomua")} cái)`, act: sellRaincoats });
  if (Math.hypot(pp.x - CAB.A.x, pp.z - CAB.A.z) < 12) consider({ x: CAB.A.x, z: CAB.A.z, r: 2.4, icon: "🚡", label: () => `Đi cáp treo ra Hòn Tre 🚡 (${money(svc("lan", 50000))}, vé khứ hồi)`, act: () => rideCable(1) });
  if (Math.hypot(pp.x - CAB.B.x, pp.z - CAB.B.z) < 12) consider({ x: CAB.B.x, z: CAB.B.z, r: 2.4, icon: "🚡", label: "Đi cáp treo về đất liền 🚡", act: () => rideCable(-1) });
  if (Math.hypot(pp.x - DIVE.x, pp.z - DIVE.z) < 12) consider({ x: DIVE.x + 1.6, z: DIVE.z - 0.4, y: DIVE.y, r: 2.6, npc: true, hy: 2.25, ox: 46, icon: "🤿", label: () => `Đi lặn ngắm san hô Hòn Mun 🤿 (${money(svc("lan", 80000))})`, act: diveTrip });
  if (Math.hypot(pp.x - HOUSE.x, pp.z - HOUSE.z) < 14) {
    if (!S.house.own) consider({ ...HW(0, HOUSE.d / 2 + 1.2), r: 2.2, icon: liveIn() ? "🔑" : "🏠", label: liveIn() ? `Nhà thuê (tới ngày ${S.house.rent}) · gia hạn / mua đứt` : "Xem căn nhà: thuê hoặc mua 🏠", act: buyHouseMenu });
    if (liveIn()) {
      const y = HOUSE.y;
      consider({ ...HW(-2.6, -0.4), y, r: 1.3, icon: "🛏️", label: "Ngủ ở nhà 🛏️", act: sleepHome });
      consider({ ...HW(-1.6, 2.2), y, r: 1.4, icon: "🛋️", label: "Sắm sửa nội thất 🛋️", act: decorMenu });
      if (S.house.decor.radio) consider({ ...HW(2.4, 0.2), y, r: 1.3, icon: "📻", label: G.radio ? "Tắt radio 📻" : "Bật radio 📻", act: radioToggle });
      if (S.house.decor.bantho) consider({ ...HW(1.6, -1.6), y, r: 1.2, icon: "🪔", label: S.house.altarDay === S.day ? "Bàn thờ gia tiên (hôm nay đã thắp)" : "Thắp nhang bàn thờ gia tiên 🪔", act: altarIncense });
      if (S.house.decor.vong) consider({ ...HW(1.6, HOUSE.d / 2 + 1.0), r: 1.4, icon: "🌴", label: "Nằm võng nghỉ trưa 🌴", act: lieHammock });
    }
  }
}
function updatePhase3(dt, t) {
  updateHouse(dt, t);
  checkBadges(dt);
}

/* ---------------- adaptive quality ---------------- */
// Some drivers put the first shadow map in slow memory; rebuilding it fixes that. If the game is still slow, step quality down.
/* ================= Phase 4: cinematic intro · photo mode · demo mode · lantern night ================= */
const CINE = { on: false, t: 0, dur: 12, from: null, to: null, onEnd: null, pos: null, look: null, titleT: 0 };
function startCine({ timeFrom = null, timeTo = null, onEnd = null, dur = 12 } = {}) {
  const pp = player.position, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const endPos = V(pp.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist, pp.y + 1.5 + Math.sin(camPitch) * camDist, pp.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist);
  // from far out over the bay, toward the city and the hills, down past the pier, settling behind the player
  CINE.pos = new THREE.CatmullRomCurve3([V(pp.x - 80, 48, pp.z + 130), V(pp.x - 30, 28, pp.z + 75), V(pp.x + 22, 14, pp.z + 34), V(pp.x + 9, pp.y + 6, pp.z + 17), endPos]);
  CINE.look = new THREE.CatmullRomCurve3([V(0, 22, -10), V(0, 14, 15), V(pp.x, 5, pp.z - 22), V(pp.x, pp.y + 2, pp.z - 3), V(pp.x, pp.y + 1.5, pp.z)]);
  Object.assign(CINE, { on: true, t: 0, dur, from: timeFrom, to: timeTo, onEnd });
  G.cine = true; keysClear();
  document.body.classList.add("cine");
  const el = $("cine"); el.classList.remove("hidden", "out");
  el.querySelector(".cine-title").classList.remove("on");
  setTimeout(() => CINE.on && el.querySelector(".cine-title").classList.add("on"), 1600);
  setTimeout(() => CINE.on && el.querySelector(".cine-title").classList.remove("on"), (dur - 3) * 1000);
}
function finishCine() {
  if (!CINE.on) return;
  CINE.on = false; G.cine = false;
  if (CINE.to != null) S.min = CINE.to;
  CINE.pos.getPoint(1, camPos); CINE.look.getPoint(1, camLook);
  const el = $("cine"); el.querySelector(".cine-title").classList.remove("on"); el.classList.add("out");
  document.body.classList.remove("cine");
  setTimeout(() => !CINE.on && el.classList.add("hidden"), 1000);
  clock.getDelta();
  const cb = CINE.onEnd; CINE.onEnd = null; cb && cb();
}
function cineCamera(dt) {
  CINE.t += dt;
  const u = Math.min(1, CINE.t / CINE.dur), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  CINE.pos.getPoint(e, camPos); CINE.look.getPoint(e, camLook);
  if (CINE.from != null) S.min = lerp(CINE.from, CINE.to, Math.min(1, u * 1.15));
  if (u >= 1) finishCine();
}
$("cine").addEventListener("pointerdown", finishCine);

/* --- photo mode --- */
const PH = { focus: new THREE.Vector3(), yaw: 0, pitch: 0.35, dist: 12, savedMin: 0, prevQ: null };
const PH_CSS = { 0: "", 1: "sepia(.7)", 2: "grayscale(1) contrast(1.1)", 3: "saturate(1.3) contrast(1.05)", 4: "saturate(.75) brightness(1.06)" };
function setPhFilter(f) {
  FXM.POST.filter = f;
  document.querySelectorAll("#phFilter button").forEach((b) => b.classList.toggle("on", +b.dataset.f === f));
}
const updPhTime = () => { $("phTimeV").textContent = hhmm(S.min); };
function togglePhoto(on = !G.photo) {
  if (on && (!G.started || G.act || G.mini || menuOpen() || G.cine || G.chap || G.story || G.fainting)) return;
  if (G.paused) togglePause(false);
  if (G.bag) toggleBag(false);
  if (G.settings) toggleSettings(false);
  if (G.mapBig) toggleMap();
  G.photo = on; keysClear();
  document.body.classList.toggle("photo", on);
  $("photoBar").classList.toggle("hidden", !on); $("photoBar").classList.remove("dim");
  if (on) {
    const pp = player.position;
    PH.focus.set(pp.x, pp.y + 1.5, pp.z); PH.yaw = camYaw; PH.pitch = camPitch; PH.dist = camDist; PH.savedMin = S.min;
    PH.prevQ = FXM.Q.level === "low" ? "low" : null;
    if (PH.prevQ) FXM.setQuality("mid", FXM.Q.auto);   // filters need post-processing
    $("phTime").value = (S.min / 60).toFixed(1); updPhTime(); setPhFilter(FXM.POST.filter);
    SFX.play("click");
  } else {
    S.min = PH.savedMin; setPhFilter(0); FXM.POST.extraVig = 0; player.visible = true;
    $("phHide").checked = false; $("phVig").checked = false;
    if (PH.prevQ) { FXM.setQuality(PH.prevQ, FXM.Q.auto); PH.prevQ = null; }
    clock.getDelta();
  }
}
function photoCamera(dt) {
  const fast = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 32 : 12, sp = fast * dt;
  const fx = -Math.sin(PH.yaw), fz = -Math.cos(PH.yaw);
  let mx = 0, mz = 0, my = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) { mx += fx; mz += fz; }
  if (keys.has("KeyS") || keys.has("ArrowDown")) { mx -= fx; mz -= fz; }
  if (keys.has("KeyD") || keys.has("ArrowRight")) { mx -= fz; mz += fx; }
  if (keys.has("KeyA") || keys.has("ArrowLeft")) { mx += fz; mz -= fx; }
  if (keys.has("KeyE")) my += 1; if (keys.has("KeyQ")) my -= 1;
  if (Math.hypot(joy.x, joy.y) > 0.2) { mx += fx * -joy.y - fz * joy.x; mz += fz * -joy.y + fx * joy.x; }
  PH.focus.x = clamp(PH.focus.x + mx * sp, -220, 220); PH.focus.z = clamp(PH.focus.z + mz * sp, -220, 260);
  PH.focus.y = clamp(PH.focus.y + my * sp, Math.max(0.4, H(PH.focus.x, PH.focus.z) + 0.4), 120);
  tgtPos.set(PH.focus.x + Math.sin(PH.yaw) * Math.cos(PH.pitch) * PH.dist, PH.focus.y + Math.sin(PH.pitch) * PH.dist, PH.focus.z + Math.cos(PH.yaw) * Math.cos(PH.pitch) * PH.dist);
  tgtPos.y = Math.max(tgtPos.y, Math.max(0.5, H(tgtPos.x, tgtPos.z) + 0.4));
  camPos.lerp(tgtPos, Math.min(1, dt * 8)); camLook.lerp(PH.focus, Math.min(1, dt * 10));
}
let lastRI = null, lastT = 0;
function takePhoto() {
  if (!lastRI) return;
  FXM.render(0.016, lastT, lastRI);   // draw now so the buffer is fresh for capture
  canvas.toBlob((b) => {
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = `nha-trang-ngay${S.day}-${hhmm(S.min).replace(":", "h")}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, "image/png");
  flash("rgba(255,255,255,.85)"); SFX.play("click"); floatText("📸 Đã lưu ảnh vào máy", "#fff");
  S.cnt.photo = (S.cnt.photo || 0) + 1;
}
document.querySelectorAll("#phFilter button").forEach((b) => (b.onclick = () => setPhFilter(+b.dataset.f)));
$("phTime").oninput = () => { S.min = +$("phTime").value * 60; updPhTime(); };
$("phHide").onchange = () => { player.visible = !$("phHide").checked; };
$("phVig").onchange = () => { FXM.POST.extraVig = $("phVig").checked ? 0.3 : 0; };
$("phShot").onclick = takePhoto;
$("phExit").onclick = () => togglePhoto(false);
$("pPhoto").onclick = () => togglePhoto(true);

/* --- lantern night (hoa đăng on the bay + sky lanterns) --- */
const LANT = { on: false, g: new THREE.Group(), water: [], sky: [] };
{
  const glow = new THREE.SpriteMaterial({ map: softTex, color: new THREE.Color(1, 0.5, 0.16).multiplyScalar(1.3), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
  const petal = mat(0xff8fb0, { emissive: 0xff5a8a, emissiveIntensity: 0.6 }), cup = mat(0xfff0c0, { emissive: 0xffb347, emissiveIntensity: 2.2 });
  const rr = rand(2024);
  for (let i = 0; i < 46; i++) {
    const x = (rr() - 0.5) * 50, z = 88 + rr() * 40;
    if (H(x, z) > -0.4 || (Math.abs(x) < 2.2 && z < 109)) continue;
    const l = new THREE.Group();
    add(l, new THREE.ConeGeometry(0.42, 0.28, 8, 1, true).rotateX(Math.PI), petal, 0, 0.12, 0, { cast: false });
    add(l, new THREE.CylinderGeometry(0.1, 0.12, 0.16, 6), cup, 0, 0.2, 0, { cast: false });
    const s = new THREE.Sprite(glow); s.scale.setScalar(1.1); s.position.y = 0.3; l.add(s);
    l.position.set(x, 0, z); l.userData = { x, z, ph: rr() * 6.28 };
    LANT.g.add(l); LANT.water.push(l);
  }
  const paper = mat(0xffc070, { emissive: 0xff8a2a, emissiveIntensity: 1.8, side: THREE.DoubleSide });
  for (let i = 0; i < 26; i++) {
    const l = new THREE.Group();
    add(l, new THREE.CylinderGeometry(0.32, 0.24, 0.7, 8, 1, true), paper, 0, 0, 0, { cast: false });
    const s = new THREE.Sprite(glow); s.scale.setScalar(1.3); l.add(s);
    l.userData = { x: (rr() - 0.5) * 60, z: 114 + rr() * 26, y: rr() * 60, sp: 0.6 + rr() * 0.7, ph: rr() * 6.28 };
    LANT.g.add(l); LANT.sky.push(l);
  }
  LANT.g.visible = false; scene.add(LANT.g);
}
function setLanterns(on) {
  LANT.on = on; LANT.g.visible = on;
  if (on) { banner("🏮 Đêm hội hoa đăng: người dân thả đèn cầu an trên vịnh", "good", 4200); SFX.bell(0.12); }
}
function updateLanterns(dt, t) {
  if (!LANT.on) return;
  for (const l of LANT.water) {
    const d = l.userData;
    l.position.set(d.x + Math.sin(t * 0.07 + d.ph) * 2.5, Math.sin(t * 1.3 + d.ph) * 0.07, d.z + Math.cos(t * 0.05 + d.ph) * 2);
    l.rotation.y = t * 0.1 + d.ph;
  }
  for (const l of LANT.sky) {
    const d = l.userData;
    d.y += dt * d.sp; if (d.y > 70) d.y = 0;
    l.position.set(d.x + Math.sin(t * 0.3 + d.ph) * 2 + d.y * 0.3, 1.5 + d.y, d.z + d.y * 0.4);
    l.scale.setScalar(d.y < 2 ? Math.max(0.05, d.y / 2) : 1);
  }
}

/* --- demo / presentation mode: F9 (or ?demo adds a 🎓 button) --- */
const DEMO_WX = [null, "clear", "mist", "rain", "storm"];
const DEMO_T = [[5.75, "🌅 Bình minh"], [12, "☀️ Trưa"], [17.6, "🌇 Hoàng hôn"], [21, "🌙 Đêm"]];
function demoTeleport(x, z, face = 0) {
  if (G.riding) dismountBike(true);
  G.swim = false; G.vy = 0; G.onGround = true;
  player.position.set(x, ground(x, z), z); G.facing = face; player.rotation.y = face; camYaw = face + Math.PI;
  SFX.play("jump");
}
function demoUnlock() {
  const got = [];
  if (!S.bike.own) { const p = player.position; S.bike = { own: true, x: p.x + 2, z: p.z + 1.5, rot: 0 }; placeParkedBike(); got.push("🚲 xe đạp"); }
  if (!inv.count("congthuc")) { inv.add("congthuc"); got.push("📜 công thức"); }
  if (!S.shop.own) { Object.assign(S.shop, { own: true, stock: 20, payDay: S.day }); syncStall(); got.push("🏪 quán"); }
  if (!S.house.own) { S.house.own = true; syncHouse(); got.push("🏠 nhà"); }
  renderHotbar(); save();
  toast("🎓 Trình diễn", got.length ? `Đã mở khóa: ${got.join(", ")}.` : "Mọi thứ đã được mở khóa từ trước.", "#7a4fd1");
}
function demoMenu(page = "main") {
  if (!G.started || G.cine) return;
  if (G.photo) togglePhoto(false);
  const tp = (x, z, f) => () => { demoTeleport(x, z, f); };
  const main = () => [
    { label: "💰 Nhận 1.000.000đ", sub: `Đang có ${money(S.money)}`, keep: true, fn: () => { change("money", 1000000); SFX.play("coin"); } },
    { label: "🎁 Mở khóa xe đạp, công thức, quán, nhà", fn: demoUnlock },
    { label: "❤️ Hồi đầy mọi chỉ số", keep: true, fn: () => { Object.assign(S, { hp: 100, food: 100, water: 100, energy: 100, mood: 100, poison: 0, sting: 0 }); G.wet = 0; SFX.play("combo"); } },
    { label: `🌦️ Thời tiết: ${G.wxForce ? WXNAME[G.wxForce] : "tự nhiên"}`, sub: "Bấm để đổi: quang → sương → mưa → bão", keep: true, fn: () => { G.wxForce = DEMO_WX[(DEMO_WX.indexOf(G.wxForce ?? null) + 1) % DEMO_WX.length]; } },
    { label: "🕐 Đổi giờ", sub: DEMO_T.map((d) => d[1]).join(" · "), keep: true, fn: () => { const h = S.min / 60, i = DEMO_T.findIndex((d) => d[0] > h + 0.1); S.min = DEMO_T[i < 0 ? 0 : i][0] * 60; } },
    { label: "🚀 Dịch chuyển nhanh…", keep: true, fn: () => { DM.page = "tp"; } },
    { label: LANT.on ? "🏮 Tắt đêm hội hoa đăng" : "🏮 Bật đêm hội hoa đăng", sub: "Đẹp nhất lúc trời tối, đứng ở cầu tàu", keep: true, fn: () => setLanterns(!LANT.on) },
    { label: "🎬 Xem lại cảnh mở đầu", fn: () => startCine({ dur: 11 }) },
    { label: "📷 Chế độ chụp ảnh", fn: () => setTimeout(() => togglePhoto(true), 50) },
  ];
  const tps = () => [
    { label: "⬅ Quay lại", keep: true, fn: () => { DM.page = "main"; } },
    { label: "🏛️ Quảng trường 2/4 · Tháp Trầm Hương", fn: tp(P.plaza.x + 6, P.plaza.z + 8, Math.PI) },
    { label: "⚓ Cầu tàu", fn: tp(0, 100, Math.PI) },
    { label: "🛕 Chùa Long Sơn", fn: tp(P.prayMat.x + 2, P.prayMat.z + 3, Math.PI) },
    { label: "🗼 Tháp Bà Po Nagar", fn: tp(P.altar.x, P.altar.z + 4, Math.PI) },
    { label: "🚡 Hòn Tre (ga cáp treo)", fn: tp(DIVE.x + 4, DIVE.z - 8, Math.PI) },
    { label: "🤿 Điểm lặn Hòn Mun", fn: tp(DIVE.x - 2, DIVE.z, 0) },
    { label: "🏪 Quán bún chả cá", fn: tp(LOT.x, LOT.z + 6, Math.PI) },
    { label: "🏠 Nhà riêng", fn: tp(HOUSE.x, HOUSE.z + HOUSE.d / 2 + 2.5, Math.PI) },
  ];
  const DM = { page };
  openMenu({ icon: "🎓", who: "Chế độ trình diễn · F9", title: "Bảng điều khiển", text: () => DM.page === "tp" ? "Chọn nơi muốn tới:" : "Dành cho buổi thuyết trình: mở nhanh mọi tính năng, đổi giờ, đổi thời tiết, đi tới các địa danh.", options: () => (DM.page === "tp" ? tps() : main()) });
}
if (/[?&]demo/.test(location.search)) {
  const b = document.createElement("button"); b.className = "ibtn"; b.id = "demoBtn"; b.title = "Chế độ trình diễn (F9)"; b.textContent = "🎓";
  b.onclick = () => demoMenu(); $("setBtn").before(b);
}

const perf = { acc: 0, n: 0, step: 0 };
function rebuildShadow() { if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
function watchPerf(rawDt) {
  if (!G.started || G.paused || document.hidden) return;
  perf.acc += rawDt; perf.n++;
  if (perf.acc < 3) return;
  const fps = perf.n / perf.acc; perf.acc = 0; perf.n = 0;
  if (fps >= 26 || perf.step >= 4) return;
  perf.step++;
  if (perf.step === 1) rebuildShadow();
  else if (SET.q === "auto" && FXM.Q.level !== "low") { FXM.setQuality(FXM.Q.level === "high" ? "mid" : "low", true); }
  else if (perf.step >= 3 && SET.q === "auto") sun.castShadow = false;
  if (DEBUG) console.log("perf step", perf.step, fps.toFixed(1), FXM.Q.level);
}

/* ---------------- see-through circle around the player (roofs, walls, trees, cliffs) ---------------- */
const _head = new THREE.Vector3(), _buf = new THREE.Vector2();
let cutScan = 0;
function applySeeThrough() {
  const mine = new Set(); rig.root.traverse((m) => { if (m.material) mine.add(m.material); });
  scene.traverse((o) => {
    if (!o.isMesh || o === water || o.userData.noCut || o.isSprite) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) if (!mine.has(m) && !m.transparent) seeThrough(m);
  });
}
function updateSeeThrough(dt) {
  if ((cutScan -= dt) <= 0) { cutScan = 4; applySeeThrough(); }   // new objects (stall upgrades, decor…) get it too
  const want = G.started && !G.photo && !G.cine ? 1 : 0;
  CUT.uCutOn.value += (want - CUT.uCutOn.value) * Math.min(1, dt * 4);
  _head.copy(player.position); _head.y += 1.1;
  CUT.uPlayerDist.value = camera.position.distanceTo(_head);
  CUT.uPlayerY.value = player.position.y;
  camera.updateMatrixWorld(); _head.project(camera);
  CUT.uPScreen.value.set(_head.x * 0.5 + 0.5, _head.y * 0.5 + 0.5);
  renderer.getDrawingBufferSize(_buf); CUT.uRes.value.copy(_buf);
}

/* ---------------- loop ---------------- */
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(0, 60, 160), camLook = new THREE.Vector3(0, 5, 40), tgtPos = new THREE.Vector3(), tgtLook = new THREE.Vector3();
let mmTick = 0, trashT = 0;
function frame() {
  requestAnimationFrame(frame);
  const rawDt = clock.getDelta(), dt = Math.min(rawDt, 0.05), t = clock.elapsedTime;
  watchPerf(rawDt);
  const frozen = !G.started || G.paused || menuOpen() || G.bag || G.chap || G.story || G.settings || G.cine || G.photo || G.journal || G.fight;
  water.material.uniforms.time.value += dt * 0.5;

  if (!frozen) {
    if (G.act) {
      updateAction(dt);
      if (G.act && G.act.cancel && G.act.stage === "play" && (pressed.has("KeyE") || ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].some((k) => keys.has(k)) || Math.hypot(joy.x, joy.y) > 0.3)) {
        endAction(); pressed.delete("KeyE");
      }
    } else if (!G.fainting) {
      updatePlayer(dt, t);
      if (pressed.has("KeyE") && G.hint) { if (G.riding && !G.hint.ride && !/xe đạp/.test(typeof G.hint.label === "string" ? G.hint.label : "")) dismountBike(true); G.hint.act(); }
    }
    updateNeeds(dt); updateLife(dt);
    if (!G.mini) { updateHazards(dt, t); updateDanger(dt, t); }
    updateJob(dt);
    updateShop(dt);
    updateDeliver(dt, t);
    shopDaily(); checkChapter();
    updatePhase3(dt, t);
    trashT -= dt; if (trashT <= 0) { trashT = 6; if (trash.length < 22) spawnTrash(); }
    if (performance.now() - G.lastSave > 15000) { G.lastSave = performance.now(); save(); }
  }
  pressed.clear();

  // NPCs
  const pp = player.position;
  for (const n of npcs) {
    const r = n.rig;
    if (n.walk) {
      if (!frozen) {
        const path = n.path, L = path.length - 1;
        n.s += (n.dir * n.speed * dt) / 90;
        if (n.s > 1 || n.s < 0) { n.dir *= -1; n.s = clamp(n.s, 0, 1); }
        const f = n.s * L, i = Math.min(L - 1, Math.floor(f)), k = f - i, a = path[i], b = path[i + 1];
        // on the sidewalk to the right of travel, a little in from the kerb, never in the traffic lanes
        const ex = b.x - a.x, ez = b.z - a.z, el = Math.hypot(ex, ez) || 1, off = (n.dir > 0 ? 1 : -1) * (ROAD_HALF[0] + SIDEWALK[0] * (0.35 + (n.lane || 0)));
        const x = lerp(a.x, b.x, k) - (ez / el) * off, z = lerp(a.z, b.z, k) + (ex / el) * off;
        r.root.position.set(x, ground(x, z), z);
        r.root.rotation.y = Math.atan2((b.x - a.x) * n.dir, (b.z - a.z) * n.dir);
        applyPose(r, walkPose(t * 6 + n.ph, 1, false), Math.min(1, dt * 10));
      }
      continue;
    }
    updateNPC(n, dt, t, frozen, pp);
  }
  for (const n of npcs) { const q = n.rig.root.position; n.col.x = q.x; n.col.z = q.z; n.col.r = n.hidden || !n.rig.root.visible ? 0 : n.colR; }
  updateMonkey(dt, t, frozen, pp);
  qPick.forEach((q, i) => (q.obj.position.y = q.y + 0.6 + Math.sin(t * 2.5 + i) * 0.12));
  // collectibles shimmer, trash bob, puffs
  collectibles.forEach((c, i) => { c.s.position.y = c.y + 1.3 + Math.sin(t * 2 + i) * 0.15; c.beam.material.opacity = 0.12 + Math.sin(t * 3 + i) * 0.05; });
  puffs.forEach((d) => { if (d.life <= 0) return; d.life -= dt * 1.8; d.s.material.opacity = Math.max(0, d.life) * 0.5; d.s.scale.setScalar(0.4 + (1 - d.life)); d.s.position.y += dt * 0.6; if (d.life <= 0) d.s.visible = false; });

  bowlSteam.update(dt);
  updateStall(dt, t);
  updateSky(G.started ? pp : camLook);
  updateWeather(dt, !frozen && G.started);
  applyWeatherSky(dt, t, G.started ? pp : camLook);
  updateBodyFx(dt, t, !frozen && G.started);
  updateMusic(dt); updateAmbience(dt);
  W.NIGHTLIGHTS.hour = S.min / 60;
  W.updateWorld(dt, t, 1 - dayLight);
  updateLandmarks(1 - dayLight);
  // loose street things: the player bumps them (not while busy with an action, swimming or fainting)
  const bump = updatePhysics(dt, frozen || !G.started, { p: player.position, riding: G.riding, on: !G.act && !G.swim && !G.fainting }, camera.position);
  if (bump && G.riding && bump.mass >= 7 && bump.speed > 6 && performance.now() - (G.bumpT || 0) > 1500) {
    G.bumpT = performance.now(); SFX.play("thud"); floatText("💥 Rầm! Tông phải đồ", "#ffb38a"); change("energy", -2, false);
  }
  // street traffic: keeps right, brakes and honks for the player, but a careless step into the road still hurts
  const carHit = updateTraffic(dt, t, frozen || !G.started, { p: player.position, riding: G.riding }, 1 - dayLight, npcs.filter((n) => n.walk).map((n) => n.rig.root.position));
  if (carHit && !G.swim && performance.now() - (G.carHitT || 0) > 1800) {
    G.carHitT = performance.now();
    const big = carHit.mass > 500;
    hurt(big ? 12 : 6, big ? "Bị taxi tông! Nhìn trái nhìn phải trước khi qua đường." : "Bị xe máy quẹt! Đi sát lề cho an toàn.", big ? "🚕" : "🛵", "hazard", { x: carHit.x, z: carHit.z });
    G.vy = big ? 5 : 3; G.onGround = false; SFX.play("thud");
  }
  moonDir.set(-sunDir.x, Math.max(0.3, -sunDir.y), -sunDir.z).normalize();
  updateNature(dt, t, { night: 1 - dayLight, wx: { cloud: WX.cloud, rain: WX.rain, wind: G.storm ? 1 : WX.type === "rain" ? 0.4 : 0 }, player: player.position, moonDir });
  blob.visible = !G.swim && player.visible;
  updateLanterns(dt, t);
  updateVillage(dt, t, 1 - dayLight);
  updateGround(dt, WX.rain);
  blob.position.set(pp.x, ground(pp.x, pp.z, pp.y) + 0.04, pp.z);
  blob.material.opacity = 0.25 / (1 + Math.max(0, pp.y - ground(pp.x, pp.z, pp.y)) * 0.5) * (0.3 + dayLight * 0.7);

  // camera
  if (FIGHT.on) updateFight(dt);
  if (FIGHT.on) { camPos.lerp(FIGHT.cam.pos, Math.min(1, dt * 5)); camLook.lerp(FIGHT.cam.look, Math.min(1, dt * 8)); }
  else if (CINE.on) cineCamera(dt);
  else if (G.photo) photoCamera(dt);
  else if (!G.started) {
    const a = t * 0.05;
    tgtPos.set(Math.sin(a) * 150, 70, Math.cos(a) * 150); tgtLook.set(0, 4, 0);
    camPos.lerp(tgtPos, Math.min(1, dt * 0.8)); camLook.lerp(tgtLook, Math.min(1, dt * 2));
  } else {
    let yaw = camYaw, dist = camDist, pitch = camPitch, lh = 1.5;
    if (G.act && G.act.cam && G.act.stage === "play") { yaw = G.facing + G.act.cam.yaw; dist = G.act.cam.dist; pitch = 0.28; lh = G.act.cam.h; }
    tgtLook.set(pp.x, pp.y + lh, pp.z);
    const place = () => tgtPos.set(pp.x + Math.sin(yaw) * Math.cos(pitch) * dist, pp.y + lh + Math.sin(pitch) * dist, pp.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    place();
    // pull the camera in when it would sit inside a palm crown or a tree canopy
    for (let k = 0; k < 6; k++) {
      const hitPalm = W.palms.some((pl) => Math.abs(pl.cx - tgtPos.x) < 4.2 && Math.abs(pl.cz - tgtPos.z) < 4.2 && Math.abs(pl.cy - tgtPos.y) < 2.2);
      const hitTree = !hitPalm && W.trees.some((tr) => Math.abs(tr.x - tgtPos.x) < tr.r * 1.6 && Math.abs(tr.z - tgtPos.z) < tr.r * 1.6 && tgtPos.y > tr.y + tr.h * 0.35 && tgtPos.y < tr.y + tr.h + tr.r * 1.5);
      if (!hitPalm && !hitTree) break;
      if (dist <= 5.5) break;
      dist = Math.max(5.5, dist * 0.7); place();
    }
    const gy = Math.max(H(tgtPos.x, tgtPos.z) + 1.2, 0.9); if (tgtPos.y < gy) tgtPos.y = gy;
    camPos.lerp(tgtPos, Math.min(1, dt * 5)); camLook.lerp(tgtLook, Math.min(1, dt * 8));
  }
  camera.position.copy(camPos); camera.lookAt(camLook);
  updateSeeThrough(dt);
  if (FX.sway && G.started) camera.rotateZ(Math.sin(t * 0.8) * FX.sway);

  if (G.started) { updateHUD(dt); updateMarkers(t); if ((mmTick++ & 1) === 0) drawMinimap(t); checkTips(dt); }
  updateGuide(dt, t);
  lastRI = { night: 1 - dayLight, warm: sunWarm, wx: WX }; lastT = t;
  if ((mmTick & 7) === 0) peopleLOD(camera.position);
  FXM.render(dt, t, lastRI);
}

/* ---------------- start ---------------- */
function spawnPlayer() {
  const p = S.pos;
  player.position.set(p.x, ground(p.x, p.z), p.z);
  G.facing = S.facing; player.rotation.y = G.facing; camYaw = G.facing + Math.PI;
  camPos.set(p.x - Math.sin(G.facing) * 20, 30, p.z - Math.cos(G.facing) * 20);
}
function begin(newGame) {
  if (newGame) { localStorage.removeItem(SAVE_KEY); S = fresh(); } else load();
  for (const c of collectibles) c.s.visible = c.beam.visible = !S.found[c.id];
  G.riding = false; G.swim = false; G.yoke = false;
  G.helpT = SET.help ? 0 : 75; document.body.classList.add("showhelp");
  wearShirt(OUTFITS[S.outfit || "cu"].hex); G.lastDay = S.day;
  if (S.objV !== 2) { const o = S.obj; S.obj = o < 9 ? o : o <= 13 ? o + 1 : o <= 18 ? o + 5 : o + 6; S.objV = 2; }
  syncMotor();
  scheduleAll(true); syncQuestSpawns(); syncCat(); syncOc(); placeParkedBike(); syncStall(); syncDeliver(); syncHouse(); G.radio = false; G.wet = 0;
  if (!S.shop.payDay) S.shop.payDay = S.day;
  if (S.pet.tamed && !S.pet.sulk && !S.pet.stay) { MK.x = S.pos.x + 2; MK.z = S.pos.z + 2; }
  spawnPlayer();
  G.started = true;
  $("startOv").classList.add("hidden");
  $("hud").classList.remove("hidden");
  document.querySelector(".back").classList.add("hidden");
  renderHotbar();
  SFX.play("click"); SFX.ambience(true);
  clock.getDelta();
  setTimeout(rebuildShadow, 1500);
  if (newGame) startCine({ timeFrom: 5.4 * 60, timeTo: S.min, onEnd: () => {
    banner("⚓ Bạn vừa xuống tàu ở Nha Trang, trong túi chỉ có 20.000đ…", "", 4200);
    setTimeout(() => toast("💡 Gợi ý", "Nhặt ve chai trên bãi biển (E) rồi bán ở vựa để có tiền. Theo dõi đói 🍚, khát 💧, năng lượng ⚡ và tâm trạng 🙂. Nhấn M để mở bản đồ, Tab để mở túi đồ.", "#0b6e8a"), 4500);
  } });
  else banner(`Chào mừng trở lại! Ngày ${S.day} · ${hhmm(S.min)}`, "good", 2500);
  if (!S.seen2b) {
    S.seen2b = true;
    setTimeout(() => toast("🆕 Việc làm mới ở Nha Trang", "🌅 Sáng sớm phụ chú Ba kéo lưới · 🌴 Trèo cây hái dừa rồi bán ở xe dừa 🥥 · 🎣 Mua cần câu ở Cô Lan, câu cá ở cầu tàu · 📦 Có xe đạp thì nhận đơn giao hàng · 🏪 Đủ tiền + công thức thì thuê mặt bằng mở quán!", "#f6a84b"), newGame ? 14000 : 3000);
  }
  { const nb = badgesSilently(); if (nb && !newGame) setTimeout(() => toast("🏅 Huy hiệu", `Bạn đã có sẵn ${nb} huy hiệu nhờ thành tích trước đây. Xem trong túi đồ → Huy hiệu.`, "#b8860b"), 6000); }
  if (!S.seen3) {
    S.seen3 = true;
    setTimeout(() => toast("🆕 Nha Trang có gì mới?", "🌧️ Thời tiết thay đổi: mưa, bão, sương sớm · 🚡 Cáp treo ra Hòn Tre, 🤿 lặn ở Hòn Mun · 📋 Bảng việc vặt ở quảng trường · 🏚️ Nhà bán phía đông nhà trọ · 🧠 Sư thầy đố văn hóa · 🏅 Huy hiệu trong túi đồ", "#0b6e8a"), newGame ? 20000 : 5500);
  }
  save();
}
$("newBtn").onclick = () => { if (hasSave() && !confirm("Bắt đầu mới sẽ xóa tiến độ cũ. Tiếp tục?")) return; begin(true); };
$("contBtn").onclick = () => begin(false);
if (hasSave()) {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY));
  $("contBtn").classList.remove("hidden");
  $("contBtn").textContent = `▶ Chơi tiếp — Ngày ${s.day} · ${money(s.money)}`;
}
applySettings(false);
$("loadMsg").textContent = "Thế giới đã sẵn sàng!";
if (DEBUG) window.__game = { FOES, dojoFight, thugEvent, thiefChase, streetFight, FIGHT, bankMenu, motorMenu, jobGame, weekly, liveIn, LIFE, JOBS, appear, dailyEvent, onNewDay, PCART, PROPS_STATS, town, npcs, beacon, toggleJournal, tip, doneCard, DANGER, showHitDir, SOLIDS, nearSolids, hotspots, villageStats, FXM, SET, applySettings, toggleSettings, startCine, finishCine, togglePhoto, PH, demoMenu, setLanterns, demoTeleport, CINE, get S() { return S; }, G, player, rig, JOB, inv, H, ground, setTime: (h) => (S.min = h * 60), nests, snakes, jellies, faint, P, trash, coconuts, W, NPC, sleep, useItem, falling, MK, QUESTS, addXp, skillLv, completeQuest, qPick, bike, mountBike, toggleBike, WELL, JAR, SHRINE, talkTo, SH, LOT, CART, STALL, startShop, cookAtStove, netJob, goFish, sellCoconuts, deliverOffer, showChapter, showStory, STORY, syncStall, FISH_SPOTS, miniGame, WX, setWx: (ty) => (G.wxForce = ty), CAB, rideCable, diveTrip, DIVE, HOUSE, buyHouse, syncHouse, tick, BADGES, quizMenu, fxLevels, BOARD, sellRaincoats, decorMenu, RAINSPOT, forecastText, PHYS, TRAFFIC, LANDMARKS, VEH };
frame();
