/* =========================================================
   Nha Trang — VI / EN language switch
   The page is written in English. This script runs before main.js and,
   when Vietnamese is chosen (default), swaps every text node and label
   using the dictionary below, so SplitText & co. split the translated text.
   Switching language saves the choice ("nt-lang") and reloads in place.
   ========================================================= */
(function () {
  const KEY = "nt-lang";
  let lang = "vi";
  try { lang = localStorage.getItem(KEY) || "vi"; } catch (e) { /* private mode */ }
  if (lang !== "vi" && lang !== "en") lang = "vi";

  const VI = {
    // head
    "Nha Trang — Where the Sea Meets Cham Heritage": "Nha Trang — Nơi biển xanh gặp di sản Chăm",
    "A cultural tourism introduction to Nha Trang, Vietnam: Cham towers, pagodas, islands, cuisine and festivals.": "Giới thiệu du lịch văn hoá Nha Trang, Việt Nam: tháp Chăm, chùa, biển đảo, ẩm thực và lễ hội.",
    // loader
    "Where the sea meets Cham heritage": "Nơi biển xanh gặp di sản Chăm",
    "Waiting for sunrise…": "Chờ bình minh…",
    "Shaping the coastline": "Tạo hình bờ biển",
    "Paving Trần Phú": "Trải nhựa đường Trần Phú",
    "Building the city": "Xây dựng thành phố",
    "Raising Po Nagar & Long Sơn": "Dựng Tháp Bà & chùa Long Sơn",
    "Planting the forests": "Trồng rừng",
    "Launching the boats": "Thả thuyền ra khơi",
    "Good morning, Nha Trang": "Chào buổi sáng, Nha Trang",
    // nav
    "Main": "Điều hướng chính",
    "About": "Giới thiệu",
    "Heritage": "Di sản",
    "Places": "Địa danh",
    "Cuisine": "Ẩm thực",
    "Gallery": "Thư viện",
    "Video": "Phim",
    "Games": "Trò chơi",
    "Slides": "Thuyết trình",
    "Open menu": "Mở menu",
    // hero
    "Khánh Hòa · Vietnam": "Khánh Hòa · Việt Nam",
    "Where turquoise bays meet a thousand years of Cham heritage": "Nơi vịnh biển xanh ngọc gặp nghìn năm di sản Chăm",
    "Begin the journey": "Bắt đầu hành trình",
    "Scroll": "Cuộn xuống",
    // about
    "01 — Introduction": "01 — Giới thiệu",
    "A seaside city with an ancient soul": "Thành phố biển mang linh hồn cổ xưa",
    "Nha Trang is a coastal city in Khánh Hòa Province on the south-central coast of Vietnam. Its name is believed to come from the Cham words": "Nha Trang là thành phố biển của tỉnh Khánh Hòa, nằm trên dải duyên hải Nam Trung Bộ Việt Nam. Tên gọi được cho là bắt nguồn từ tiếng Chăm",
    "“Ya Trang”": "“Ya Trang”",
    "— the “river of reeds” — a reminder that long before it became a beach destination, this land belonged to the Champa kingdom.": "— “sông lau sậy” — lời nhắc rằng từ rất lâu trước khi trở thành điểm đến biển, vùng đất này thuộc về vương quốc Champa.",
    "Today, visitors come for the calm turquoise bay, coral reefs and fresh seafood, but they stay for something deeper: red-brick Cham towers still used for worship, Buddhist pagodas on green hills, fishing villages, and festivals that connect the sea with spiritual life.": "Ngày nay, du khách đến vì vịnh biển xanh ngọc êm ả, rạn san hô và hải sản tươi, nhưng ở lại vì điều sâu sắc hơn: những ngôi tháp Chăm gạch đỏ vẫn còn hương khói, chùa Phật giáo trên đồi xanh, làng chài và các lễ hội gắn biển cả với đời sống tâm linh.",
    "Panoramic view of Nha Trang bay": "Toàn cảnh vịnh Nha Trang",
    "km": "km",
    "of golden sand along Trần Phú beach": "bãi cát vàng dọc biển Trần Phú",
    "islands": "hòn đảo",
    "scattered across Nha Trang Bay": "rải rác khắp vịnh Nha Trang",
    "+ yrs": "+ năm",
    "of history at the Po Nagar Cham Towers": "lịch sử của Tháp Bà Po Nagar",
    "metres": "mét",
    "tall — the White Buddha of Long Sơn Pagoda": "chiều cao tượng Phật trắng chùa Long Sơn",
    // interludes
    "05:30 · Sunrise": "05:30 · Bình minh",
    "The day begins": "Ngày mới bắt đầu",
    "over the sea": "trên mặt biển",
    "Nha Trang faces east. Fishermen bring in the night’s catch as the sun climbs out of the bay.": "Nha Trang hướng mặt về phía đông. Ngư dân đưa mẻ cá đêm vào bờ khi mặt trời nhô lên khỏi vịnh.",
    "17:30 · Golden hour": "17:30 · Giờ vàng",
    "The sun sets": "Mặt trời lặn",
    "behind the mountains": "sau dãy núi",
    "Evening light turns the Cham towers copper, and the beach fills with families, kites and street food.": "Nắng chiều nhuộm tháp Chăm màu đồng, bãi biển rộn ràng gia đình, cánh diều và quà vặt đường phố.",
    "20:00 · Night": "20:00 · Đêm",
    "The city lights up": "Thành phố lên đèn",
    "along Trần Phú": "dọc đường Trần Phú",
    "Night markets, seafood grills and the glowing Trầm Hương Tower — Nha Trang never really sleeps.": "Chợ đêm, hải sản nướng và Tháp Trầm Hương rực sáng — Nha Trang gần như không bao giờ ngủ.",
    // heritage
    "02 — Cultural Heritage": "02 — Di sản văn hoá",
    "Layers of history": "Những lớp trầm tích lịch sử",
    "7th – 12th c.": "Thế kỷ 7 – 12",
    "The Champa kingdom": "Vương quốc Champa",
    "The Cham build the Po Nagar towers to honour Yang Ino Po Nagar, the Mother Goddess of the land. Kauthara, the ancient name of the region, was one of the sacred centres of Champa.": "Người Chăm xây tháp Po Nagar để thờ Yang Ino Po Nagar, Nữ thần Mẹ xứ sở. Kauthara, tên cổ của vùng đất, là một trong những trung tâm linh thiêng của Champa.",
    "17th c.": "Thế kỷ 17",
    "Vietnamese settlement": "Người Việt đến khai phá",
    "Vietnamese settlers arrive and adopt the Mother Goddess as Thiên Y A Na. Cham and Vietnamese beliefs blend — a rare example of two cultures sharing one sacred place.": "Người Việt đến định cư và tôn thờ Nữ thần Mẹ với tên Thiên Y A Na. Tín ngưỡng Chăm và Việt hoà quyện — một ví dụ hiếm hoi về hai nền văn hoá cùng chung một chốn linh thiêng.",
    "Long Sơn Pagoda": "Chùa Long Sơn",
    "Long Sơn Pagoda is founded. Later, a 24-metre white Buddha statue is built on Trại Thủy hill, becoming the city’s most recognisable spiritual landmark.": "Chùa Long Sơn được xây dựng. Về sau, tượng Phật trắng cao 24 mét được dựng trên đồi Trại Thủy, trở thành biểu tượng tâm linh nổi bật nhất của thành phố.",
    "Dr. Alexandre Yersin": "Bác sĩ Alexandre Yersin",
    "The Swiss-French scientist Yersin, who identified the plague bacillus, founds the Pasteur Institute in Nha Trang and spends his life here. Locals still honour him as “Ông Năm”.": "Nhà khoa học Pháp gốc Thụy Sĩ Yersin, người tìm ra trực khuẩn dịch hạch, lập Viện Pasteur Nha Trang và gắn bó trọn đời tại đây. Người dân vẫn trân trọng gọi ông là “Ông Năm”.",
    "2003 – today": "2003 – nay",
    "A city of festivals": "Thành phố lễ hội",
    "Nha Trang Bay joins the Club of the Most Beautiful Bays in the World, and the Nha Trang Sea Festival begins — celebrating the ocean, music and local traditions.": "Vịnh Nha Trang gia nhập Câu lạc bộ các vịnh đẹp nhất thế giới, và Festival Biển Nha Trang ra đời — tôn vinh biển cả, âm nhạc và truyền thống địa phương.",
    "Lunar month 3 · days 20–23": "Tháng 3 âm lịch · ngày 20–23",
    "Po Nagar Festival": "Lễ hội Tháp Bà Po Nagar",
    "Each spring, Cham and Vietnamese pilgrims gather at the towers for ceremonies: bathing the goddess statue, offering incense and fruit, and performing traditional Cham dances with Ginăng drums and Saranai trumpets. It is recognised as a National Intangible Cultural Heritage of Vietnam.": "Mỗi mùa xuân, người Chăm và người Việt hành hương về tháp dự các nghi lễ: tắm tượng Bà, dâng hương hoa quả và múa điệu Chăm truyền thống theo trống Ginăng, kèn Saranai. Lễ hội được công nhận là Di sản văn hoá phi vật thể quốc gia.",
    // places
    "03 — Must-see places": "03 — Địa danh không thể bỏ lỡ",
    "Six places to feel Nha Trang": "Sáu nơi để cảm nhận Nha Trang",
    "Po Nagar Cham Towers": "Tháp Bà Po Nagar",
    "Red-brick temples on Cù Lao hill by the Cái River, still an active place of worship after more than a thousand years.": "Những đền tháp gạch đỏ trên đồi Cù Lao bên sông Cái, hơn nghìn năm vẫn còn hương khói.",
    "Long Son Pagoda white Buddha": "Tượng Phật trắng chùa Long Sơn",
    "Climb 150 steps to the giant white Buddha and look out across the whole city and the sea.": "Leo 150 bậc thang lên tượng Phật trắng khổng lồ, ngắm toàn cảnh thành phố và biển.",
    "Hon Chong rocks": "Bãi đá Hòn Chồng",
    "Granite boulders stacked by nature — legend says a giant’s handprint is still pressed into one of them.": "Những khối đá granite thiên nhiên xếp chồng — truyền thuyết kể rằng dấu bàn tay người khổng lồ vẫn in trên một tảng đá.",
    "Nha Trang Bay islands": "Các đảo trên vịnh Nha Trang",
    "Nha Trang Bay": "Vịnh Nha Trang",
    "Hop between islands by boat: Hòn Tre, the Monkey Island at Hòn Lao, and quiet fishing villages.": "Đi thuyền khám phá các đảo: Hòn Tre, đảo Khỉ ở Hòn Lao và những làng chài yên bình.",
    "Cho Dam market": "Chợ Đầm",
    "Chợ Đầm Market": "Chợ Đầm",
    "A round, lotus-shaped market full of dried seafood, bird’s nest, agarwood and everyday local life.": "Ngôi chợ tròn hình hoa sen, đầy hải sản khô, yến sào, trầm hương và nhịp sống thường ngày.",
    "Hon Mun coral reef": "Rạn san hô Hòn Mun",
    "Hòn Mun Marine Reserve": "Khu bảo tồn biển Hòn Mun",
    "Vietnam’s first marine protected area — snorkel above colourful coral gardens and tropical fish.": "Khu bảo tồn biển đầu tiên của Việt Nam — lặn ngắm vườn san hô rực rỡ và cá nhiệt đới.",
    // cuisine
    "04 — Taste of the coast": "04 — Hương vị miền biển",
    "Flavours you will remember": "Những hương vị khó quên",
    "Breakfast": "Bữa sáng",
    "Rice noodles in a clear broth with fried and steamed fish cakes, often made from mackerel or tuna caught that morning.": "Bún nước dùng trong với chả cá chiên và chả hấp, thường làm từ cá thu hoặc cá ngừ đánh bắt ngay buổi sáng.",
    "Bun cha ca": "Bún chả cá",
    "Street food": "Món đường phố",
    "Grilled pork sausages rolled in rice paper with herbs, green banana, star fruit and a thick, sweet dipping sauce.": "Nem thịt heo nướng cuốn bánh tráng với rau thơm, chuối chát, khế và nước chấm sệt ngọt.",
    "Nem nuong": "Nem nướng",
    "Evening snack": "Món ăn chiều",
    "Small rice-flour cakes cooked in clay moulds with egg, squid or shrimp, served with fish sauce and pickled mango.": "Bánh bột gạo nhỏ nướng trong khuôn đất với trứng, mực hoặc tôm, ăn kèm nước mắm và xoài ngâm.",
    "Banh can": "Bánh căn",
    "Specialty": "Đặc sản",
    "Edible bird’s nest harvested from island caves — a famous, precious gift from Khánh Hòa, cooked into sweet soups.": "Yến sào khai thác từ hang đảo — món quà quý nổi tiếng của Khánh Hòa, thường nấu chè.",
    "Bird's nest": "Yến sào",
    // gallery
    "05 — AI-generated gallery": "05 — Thư viện ảnh AI",
    "Nha Trang through an AI lens": "Nha Trang qua lăng kính AI",
    "Images created with AI tools from the prompts in our project file, then selected and edited by our team.": "Ảnh được tạo bằng công cụ AI từ các câu lệnh trong hồ sơ dự án, sau đó được nhóm chọn lọc và chỉnh sửa.",
    "AI image: Po Nagar at sunrise": "Ảnh AI: Tháp Bà lúc bình minh",
    "Po Nagar at sunrise": "Tháp Bà lúc bình minh",
    "AI image: fishing boats": "Ảnh AI: thuyền đánh cá",
    "Basket boats at dawn": "Thuyền thúng lúc rạng đông",
    "AI image: Cham dancer": "Ảnh AI: vũ nữ Chăm",
    "Cham Apsara dance": "Múa Apsara Chăm",
    "AI image: island bay": "Ảnh AI: vịnh đảo",
    "Islands of the bay": "Những hòn đảo trên vịnh",
    "AI image: night market": "Ảnh AI: chợ đêm",
    "Seafood night market": "Chợ đêm hải sản",
    "AI image: Long Son Buddha": "Ảnh AI: tượng Phật Long Sơn",
    "The White Buddha": "Tượng Phật trắng",
    // poster
    "Nha Trang promotional poster": "Poster quảng bá Nha Trang",
    "06 — Poster": "06 — Poster",
    "Our promotional poster": "Poster quảng bá của nhóm",
    "Designed to invite young travellers to discover the cultural side of Nha Trang — not only the beaches. Move your mouse over the poster to tilt it.": "Thiết kế để mời gọi du khách trẻ khám phá chiều sâu văn hoá của Nha Trang — không chỉ có biển. Di chuột lên poster để nghiêng nó.",
    "Download poster": "Tải poster",
    // video
    "07 — Short film": "07 — Phim ngắn",
    "A day in Nha Trang": "Một ngày ở Nha Trang",
    "Your browser does not support HTML5 video.": "Trình duyệt của bạn không hỗ trợ video HTML5.",
    "Subtitles available in English and Vietnamese — use the CC button in the player.": "Có phụ đề tiếng Anh và tiếng Việt — bấm nút CC trên trình phát.",
    // games
    "08 — Play & learn": "08 — Vừa chơi vừa học",
    "Promotional games": "Trò chơi quảng bá",
    "Nha Trang Quiz": "Đố vui Nha Trang",
    "15 questions about Cham towers, islands and local food. How well do you know the city?": "15 câu hỏi về tháp Chăm, biển đảo và ẩm thực địa phương. Bạn hiểu thành phố này đến đâu?",
    "Play quiz →": "Chơi đố vui →",
    "A 3D life-sim: arrive with 20,000đ, collect scrap, work at a noodle stall, light incense at Long Sơn Pagoda — and survive the sun, jellyfish and snakes. (In Vietnamese)": "Game mô phỏng đời sống 3D: đến Nha Trang với 20.000đ, nhặt ve chai, phụ quán bún, thắp hương chùa Long Sơn — và sống sót qua nắng gắt, sứa biển và rắn.",
    "Play 3D game →": "Chơi game 3D →",
    // presentation
    "09 — Presentation": "09 — Thuyết trình",
    "Our project slides": "Slide dự án của nhóm",
    "Project presentation": "Bài thuyết trình dự án",
    "Term Project · Cultural Tourism Introduction": "Tiểu luận cuối kỳ · Giới thiệu du lịch văn hoá",
    "Coastal city of Khánh Hòa Province, on the south-central coast of Vietnam.": "Thành phố biển của tỉnh Khánh Hòa, trên dải duyên hải Nam Trung Bộ.",
    "The name likely comes from the Cham words": "Tên gọi có lẽ bắt nguồn từ tiếng Chăm",
    "— the river of reeds.": "— sông lau sậy.",
    "Sunny most of the year; the rainy season runs from about September to December.": "Nắng gần như quanh năm; mùa mưa kéo dài khoảng từ tháng 9 đến tháng 12.",
    "of beach": "bờ biển",
    "years of history": "năm lịch sử",
    "02 — Cultural heritage": "02 — Di sản văn hoá",
    "Two cultures, one sacred land": "Hai nền văn hoá, một vùng đất thiêng",
    "7th–12th c. · Temples of the Mother Goddess, honoured by both Cham and Vietnamese. Festival in lunar month 3.": "Thế kỷ 7–12 · Đền thờ Nữ thần Mẹ, được cả người Chăm và người Việt tôn kính. Lễ hội vào tháng 3 âm lịch.",
    "Long Son Pagoda": "Chùa Long Sơn",
    "Founded 1886 · A 24-metre White Buddha on Trại Thủy hill looks over the city.": "Xây dựng năm 1886 · Tượng Phật trắng cao 24 mét trên đồi Trại Thủy nhìn xuống thành phố.",
    "Sea, stone and market life": "Biển, đá và nhịp sống chợ",
    "Hon Chong": "Hòn Chồng",
    "Hon Mun reef": "Rạn san hô Hòn Mun",
    "Hòn Mun Reef": "Rạn san hô Hòn Mun",
    "Four flavours to remember": "Bốn hương vị đáng nhớ",
    "Fish-cake noodle soup": "Bún nước với chả cá",
    "Grilled pork rolls": "Nem thịt nướng cuốn",
    "Clay-mould rice cakes": "Bánh nướng khuôn đất",
    "Bird’s nest soup": "Chè yến",
    "We wrote prompts about real places and traditions, generated images with AI tools, then selected and edited the best ones.": "Nhóm viết câu lệnh về địa danh và truyền thống có thật, tạo ảnh bằng công cụ AI, rồi chọn lọc và chỉnh sửa những ảnh đẹp nhất.",
    "06 — Our process": "06 — Quy trình thực hiện",
    "How we made this project": "Cách nhóm làm dự án này",
    "Research & text": "Nghiên cứu & nội dung",
    "AI-drafted, then fact-checked and edited by our team.": "AI viết nháp, nhóm kiểm chứng và biên tập.",
    "Images & poster": "Hình ảnh & poster",
    "Created with an AI image generator from our prompts.": "Tạo bằng công cụ AI tạo ảnh từ câu lệnh của nhóm.",
    "Short film": "Phim ngắn",
    "“A day in Nha Trang” with English and Vietnamese subtitles.": "“Một ngày ở Nha Trang” có phụ đề tiếng Anh và tiếng Việt.",
    "Website & games": "Website & trò chơi",
    "Scroll animations, a 3D scene, a quiz and a 3D life-sim game.": "Hiệu ứng cuộn, cảnh 3D, trò đố vui và game mô phỏng đời sống 3D.",
    "Cảm ơn · Thank you": "Cảm ơn · Thank you",
    "Thank you!": "Cảm ơn!",
    "Come and feel Nha Trang — the sea, the towers and the people.": "Hãy đến và cảm nhận Nha Trang — biển, tháp và con người.",
    "Questions?": "Câu hỏi?",
    "Previous slide": "Slide trước",
    "Next slide": "Slide sau",
    "Full screen": "Toàn màn hình",
    "Exit": "Thoát",
    "Exit full screen": "Thoát toàn màn hình",
    "Use the ← → keys or swipe to change slides. Press": "Dùng phím ← → hoặc vuốt để chuyển slide. Bấm",
    "to present.": "để trình chiếu.",
    // footer
    "Term Project — Cultural Tourism Introduction.": "Tiểu luận cuối kỳ — Giới thiệu du lịch văn hoá.",
    "Made with AI": "Thực hiện cùng AI",
    "Text: AI-drafted, fact-checked and edited by our team": "Nội dung: AI viết nháp, nhóm kiểm chứng và biên tập",
    "Images & poster: AI image generator": "Hình ảnh & poster: công cụ AI tạo ảnh",
    "Video & subtitles: AI video tools + editor": "Video & phụ đề: công cụ AI làm video + biên tập",
    "3D models: AI text-to-3D": "Mô hình 3D: AI tạo 3D từ văn bản",
    "Explore": "Khám phá",
    "Quiz": "Đố vui",
    "3D Game": "Game 3D",
    "© 2026 · Student term project · For educational purposes": "© 2026 · Tiểu luận sinh viên · Phục vụ mục đích học tập",
    // lightbox
    "Image viewer": "Xem ảnh",
    "Close": "Đóng",
    "Previous image": "Ảnh trước",
    "Next image": "Ảnh sau",
    "View larger: ": "Xem ảnh lớn: ",
    // switch
    "Switch language": "Đổi ngôn ngữ",
  };
  // slide counters such as "3 of 8"
  const PATTERNS = [[/^(\d+) of (\d+)$/, "$1 / $2"]];

  const norm = (s) => s.replace(/\s+/g, " ").trim();
  function tr(s) {
    if (lang === "en" || !s) return s;
    const k = norm(s);
    if (Object.prototype.hasOwnProperty.call(VI, k)) return VI[k];
    for (const [re, out] of PATTERNS) if (re.test(k)) return k.replace(re, out);
    return s;
  }

  function translateTree(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && n.parentElement.closest("script, style, svg") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const k = norm(n.nodeValue);
      if (!k) continue;
      const v = tr(k);
      if (v !== k) {
        // keep the surrounding spaces so inline words don't run together
        const lead = /^\s/.test(n.nodeValue) ? " " : "", trail = /\s$/.test(n.nodeValue) ? " " : "";
        n.nodeValue = lead + v + trail;
      }
    }
    root.querySelectorAll("[alt], [aria-label], [title]").forEach((el) => {
      for (const a of ["alt", "aria-label", "title"]) {
        if (el.hasAttribute(a)) el.setAttribute(a, tr(el.getAttribute(a)));
      }
    });
  }

  window.__lang = lang;
  window.__t = tr;

  if (lang === "vi") {
    document.documentElement.lang = "vi";
    document.title = tr(document.title);
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.content = tr(desc.content);
    translateTree(document.body);
    // video: show Vietnamese subtitles first
    document.querySelectorAll("video track").forEach((t) => { t.default = t.srclang === "vi"; });
  }

  /* ---------- the VI / EN switch in the nav ---------- */
  const nav = document.querySelector(".nav");
  if (nav) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lang-switch";
    btn.setAttribute("aria-label", tr("Switch language"));
    btn.innerHTML = `<span data-l="vi">VI</span><i></i><span data-l="en">EN</span>`;
    btn.querySelector(`[data-l="${lang}"]`).classList.add("is-on");
    btn.addEventListener("click", () => {
      try {
        localStorage.setItem(KEY, lang === "vi" ? "en" : "vi");
        sessionStorage.setItem("nt-lang-switch", String(window.scrollY)); // come back to the same spot, skip the intro
      } catch (e) { /* storage blocked: still reload */ }
      location.reload();
    });
    nav.insertBefore(btn, nav.querySelector(".nav-toggle"));
  }
})();
