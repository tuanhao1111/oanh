# PROMPTS — Nha Trang Cultural Tourism Project

Tài liệu này gom **tất cả prompt** cho từng bước của đề bài:
AI text → AI images → Poster → Video + phụ đề → Website → Game (asset 3D) → Thuyết trình.

> Mẹo chung: giữ **một "style key" cố định** trong mọi prompt ảnh để toàn bộ sản phẩm đồng bộ màu sắc.
>
> **STYLE KEY:** `turquoise sea, warm golden-hour light, terracotta Cham brick accents, soft cinematic, travel magazine photography`

---

## 1. AI-generated text (văn bản)

Công cụ gợi ý: Claude / ChatGPT / Gemini. Sau khi AI viết, **tự kiểm tra lại số liệu** (năm, chiều cao…) trước khi dùng.

**Prompt viết nội dung website**
```
You are a cultural tourism copywriter. Write English website copy introducing Nha Trang, Vietnam,
for international students aged 18–25. Focus on CULTURE, not only beaches.
Sections: (1) Introduction (120 words, mention the Cham origin of the name),
(2) Timeline of 5 historical milestones (Champa & Po Nagar, Vietnamese settlement,
Long Son Pagoda 1886, Alexandre Yersin 1895, Nha Trang Sea Festival),
(3) Six must-see places with a 30-word description each,
(4) Four local dishes with a 30-word description each,
(5) The Po Nagar Festival in 70 words.
Tone: warm, vivid, factual. Avoid exaggeration. Use simple B2-level English.
```

**Prompt viết slogan / tagline**
```
Give me 10 short English taglines (max 8 words) for a cultural tourism campaign about Nha Trang,
combining the sea and Cham heritage. Make them memorable and easy to put on a poster.
```

---

## 2. AI-generated images (ảnh cho website)

Công cụ gợi ý: Midjourney, Leonardo AI, Ideogram, Bing Image Creator, Gemini (Imagen), ChatGPT image.
Lưu đúng **tên file** vào `assets/images/` → website tự hiện ảnh.

| File | Tỉ lệ | Prompt |
|---|---|---|
| `about.jpg` | 4:5 | `Aerial view of Nha Trang bay at sunrise, curved golden beach, city skyline, green islands in turquoise water, fishing boats, STYLE KEY` |
| `ponagar.jpg` | 4:3 | `Po Nagar Cham towers in Nha Trang, ancient red-brick Hindu temples on a hill, frangipani trees, pilgrims with incense, golden morning light, STYLE KEY` |
| `longson.jpg` | 4:3 | `Giant white seated Buddha statue on a green hill at Long Son Pagoda Nha Trang, lotus base, stone stairs, blue sky, travel photography` |
| `honchong.jpg` | 4:3 | `Hon Chong promontory Nha Trang, huge stacked granite boulders by the sea, waves splashing, mountains in the background, sunset` |
| `bay.jpg` | 4:3 | `Nha Trang bay islands seen from a boat, crystal clear turquoise water, small wooden boats, tropical islands, summer` |
| `chodam.jpg` | 4:3 | `Cho Dam market Nha Trang, round lotus-shaped market building, colorful stalls of dried seafood, local vendors, lively atmosphere` |
| `honmun.jpg` | 4:3 | `Underwater coral reef at Hon Mun marine reserve Vietnam, colorful corals, tropical fish, sun rays through water, snorkeler` |
| `bun-cha-ca.jpg` | 4:3 | `Close-up of a bowl of bun cha ca Nha Trang, rice noodles with fish cakes in clear broth, herbs, chili, wooden table, food photography` |
| `nem-nuong.jpg` | 4:3 | `Nem nuong Ninh Hoa, grilled pork sausages on skewers, rice paper, fresh herbs, green banana, star fruit, dipping sauce, top view` |
| `banh-can.jpg` | 4:3 | `Banh can Vietnamese mini rice cakes cooking in clay moulds over charcoal, quail egg and squid toppings, street food night scene` |
| `yen-sao.jpg` | 4:3 | `Vietnamese edible bird's nest soup in a ceramic bowl, raw swiftlet nests on the side, elegant luxury food photography` |
| `gallery-1.jpg` | 3:4 | `Po Nagar Cham towers at sunrise, mist, warm light, cinematic, STYLE KEY` |
| `gallery-2.jpg` | 1:1 | `Round Vietnamese basket boats (thung chai) on the beach at dawn, fishermen, Nha Trang, STYLE KEY` |
| `gallery-3.jpg` | 1:1 | `Cham Apsara dancer in traditional costume dancing in front of red brick tower, festival, motion` |
| `gallery-4.jpg` | 2:1 | `Panorama of Nha Trang bay islands from above, turquoise water, cable car over the sea, STYLE KEY` |
| `gallery-5.jpg` | 1:1 | `Nha Trang seafood night market, lanterns, grilled seafood, crowd, bokeh lights` |
| `gallery-6.jpg` | 1:1 | `White Buddha of Long Son pagoda at golden hour, peaceful, low angle` |
| `video-cover.jpg` | 16:9 | `Cinematic wide shot of Nha Trang coastline at golden hour, title space in the center, STYLE KEY` |

> Midjourney: thêm `--ar 4:3 --style raw --v 6`. Leonardo: chọn preset "Photography / Cinematic".

---

## 3. Poster

**Prompt nền poster (để trống chỗ cho chữ)**
```
Vertical travel poster of Nha Trang Vietnam, vintage-modern illustration style,
Po Nagar Cham towers on a hill in the foreground, turquoise bay with islands,
a white Buddha on a distant hill, basket boats, palm trees, big warm sun,
flat colors turquoise, sand and terracotta, empty space at the top for the title,
empty space at the bottom for text, 3:4 aspect ratio, high detail
```
**Trình bày trên Canva:**
- Tiêu đề: **NHA TRANG** (font serif đậm, ví dụ Playfair / Fraunces)
- Tagline: *Where the Sea Meets Cham Heritage*
- 3 điểm nhấn: Po Nagar Festival · Long Sơn Pagoda · Island hopping
- Chân poster: QR code dẫn tới website của bạn + logo trường
- Xuất **`poster.jpg`** (khổ 3:4) → `assets/images/poster.jpg`

---

## 4. Video ngắn + phụ đề

Công cụ gợi ý: Kling AI, Runway, Pika, Google Veo, Hailuo (tạo clip từ ảnh/text) → ghép trên **CapCut**.
Giọng đọc: CapCut Text-to-speech hoặc ElevenLabs. Nhạc: thư viện miễn phí trong CapCut.

### Kịch bản 60 giây (khớp với file phụ đề `.vtt` đã có sẵn)

| Thời gian | Cảnh (prompt cho AI video) | Lời thoại (voice-over) |
|---|---|---|
| 0–6s | `Drone shot flying over Nha Trang bay at sunrise, turquoise water, islands, cinematic` | Welcome to Nha Trang — where turquoise waters meet a thousand years of history. |
| 6–14s | `Slow push-in to Po Nagar Cham towers, incense smoke, golden light` | On a hill by the Cái River stand the Po Nagar Towers, built by the Cham people to honour the Mother Goddess. |
| 14–21s | `Cham dancers performing at a festival, drums, colorful costumes` | Every spring, the Po Nagar Festival fills the towers with music, dance and incense. |
| 21–28s | `Camera tilts up to the giant white Buddha at Long Son pagoda` | Climb the steps of Long Sơn Pagoda, and the White Buddha greets you above the city. |
| 28–36s | `Boat cruising between tropical islands, snorkeler over coral reef` | Out in the bay, nineteen islands hide coral gardens, fishing villages and a mischievous monkey or two. |
| 36–45s | `Close-ups of bun cha ca, nem nuong, banh can cooking, steam` | Taste the coast: fish-cake noodles, Ninh Hòa grilled pork rolls, and bánh căn from clay moulds. |
| 45–53s | `Basket boats at sunset, fishermen pulling nets, warm light` | Here, the sea is not just a view — it is a way of life. |
| 53–60s | `Night skyline of Nha Trang, Tram Huong tower lit up, text space` | Nha Trang. Come for the sea — stay for the soul. |

### Phụ đề
- Đã có sẵn: `assets/video/subtitles-en.vtt` và `subtitles-vi.vtt` (khớp kịch bản trên). Nếu video dài/ngắn khác, sửa lại mốc thời gian.
- Cách nhanh: CapCut → **Captions → Auto captions** → xuất file **.srt** → đổi sang .vtt (thêm dòng `WEBVTT` ở đầu và đổi dấu `,` thành `.` trong mốc thời gian).
- Muốn phụ đề **in cứng** vào video: giữ captions trong CapCut khi export. Website vẫn có thể dùng thêm file .vtt (nút CC).
- Xuất video **`nhatrang.mp4`** (1080p, H.264, < 50MB) → `assets/video/`.

### Video nền cho Hero (`assets/video/hero-bg.mp4`)
Video này chạy **tự động, không tiếng, lặp liên tục** ở màn hình đầu. Khi cuộn xuống, video mờ dần để lộ nền 3D phía sau.
Nếu chưa có file, hero hiển thị luôn cảnh 3D.

**Prompt (Kling / Veo / Runway / Hailuo) — 8–10 giây, 16:9**
```
Slow cinematic drone shot gliding forward over Nha Trang bay at sunrise, calm turquoise sea,
gentle waves, distant green islands, golden sun just above the horizon, soft warm light,
a few small fishing boats, smooth steady camera, no people close-up, no text, no logo,
seamless loop, 4K, travel film look
```
**Phương án 2 (cận cảnh, dễ lặp hơn)**
```
Static wide shot of turquoise waves gently rolling onto a golden sand beach in Nha Trang,
palm leaves swaying in the foreground, sunrise light, calm and peaceful, no people,
no text, perfectly loopable, cinematic, 4K
```
Mẹo làm video lặp mượt:
- Ưu tiên **camera đứng yên hoặc trôi rất chậm** — dễ nối đầu/cuối hơn.
- Trong CapCut: đặt clip, nhân đôi, đảo ngược bản sau (Reverse) rồi nối lại → đầu và cuối trùng khung hình.
- Xuất **1920×1080, H.264, không âm thanh, 8–15 giây, dung lượng < 8MB** (bitrate ~4–6 Mbps) để web tải nhanh.
- Tuỳ chọn: chụp 1 khung hình đầu làm `assets/images/hero-poster.jpg`.

---

## 5. Asset cho game 3D "Nha Trang Explorer"

### Quy trình
1. **(Tuỳ chọn) Tạo concept art 2D** bằng prompt ở mục 5A → giúp AI 3D hiểu rõ nhân vật.
2. **Tạo mô hình 3D** trên **Meshy.ai** hoặc **Tripo3D.ai** (Text-to-3D hoặc Image-to-3D) bằng prompt ở mục 5B.
3. **Nhân vật (player, monkey):** dùng chức năng **Rigging / Animation** của Meshy hoặc Tripo (hoặc upload lên **Mixamo**) để có animation **Idle, Walk, Run**.
   - Đặt tên clip có chữ `idle`, `walk`, `run` → game tự nhận.
4. Xuất định dạng **GLB**, nên chọn **low-poly / < 10MB** mỗi file.
5. Đặt file vào `assets/models/` **đúng tên** dưới đây → game tự thay hình khối tạm bằng mô hình của bạn (tự scale đúng kích thước).

| File | Vai trò | Chiều cao trong game |
|---|---|---|
| `player.glb` | Nhân vật chính | 2.2 |
| `monkey.glb` | Con khỉ Hòn Lao rượt bắt | 1.4 |
| `ponagar.glb` | Cụm Tháp Bà Ponagar | 14 |
| `longson-buddha.glb` | Tượng Phật trắng Long Sơn | 9.5 |
| `tramhuong-tower.glb` | Tháp Trầm Hương | 12.5 |
| `palm.glb` | Cây dừa (dùng lặp lại) | 7 |
| `basket-boat.glb` | Thuyền thúng | 1 |
| `item-nonla.glb` | Nón lá | 0.9 |
| `item-tramhuong.glb` | Trầm hương | 0.9 |
| `item-yensao.glb` | Tổ yến | 0.9 |
| `item-pearl.glb` | Ngọc trai | 0.9 |
| `item-nem.glb` | Xiên nem nướng | 0.9 |

> Mô hình nhân vật nên **quay mặt về phía trước (+Z)** và đứng **T-pose / A-pose** trước khi rig.

> **Game mới "Hai Bàn Tay Trắng" (games/explorer.html):** nhân vật chính bằng AI dùng file `assets/models/hero.glb` (khai báo trong `assets/models/models.json`). Hướng dẫn và prompt đầy đủ nằm trong `assets/models/HUONG-DAN-NHAN-VAT-AI.md`.

### 5A. Concept art 2D (character sheet)

**Nhân vật chính**
```
Character turnaround sheet, front view, side view, back view, of a cheerful young Vietnamese
traveller, wearing a white non la conical hat, turquoise t-shirt, navy shorts, sneakers,
small terracotta backpack, stylized low-poly 3D game style, chibi proportions (big head),
clean flat colors, plain white background, T-pose, full body
```

**Con khỉ**
```
Character turnaround sheet, front, side and back view, of a mischievous cartoon macaque monkey
from Hon Lao Monkey Island Vietnam, brown fur, light tan face, big curious eyes, long curled tail,
holding nothing, stylized low-poly 3D game style, plain white background, T-pose, full body
```

**Bối cảnh tổng (để tham khảo màu / bố cục)**
```
Isometric low-poly 3D game map of a tiny tropical island inspired by Nha Trang Vietnam:
golden beach with palm trees and colorful umbrellas, a green hill with a giant white seated
Buddha statue, red-brick Cham temple towers on a stone platform, an agarwood-shaped tower on
the beach, granite boulders, round basket boats on the shore, turquoise sea, soft sunlight,
cute stylized game art, clean colors
```

### 5B. Prompt Text-to-3D (Meshy / Tripo)

> Meshy: chọn **Art style: Cartoon / Low Poly**, **Target polycount: Low** (≈ 5k–30k), bật **PBR**.
> Negative prompt (nếu có): `realistic, noisy, extra limbs, text, watermark, base plate`

**player.glb**
```
Stylized low-poly game character, cheerful young Vietnamese traveller, white conical non la hat,
turquoise t-shirt, navy shorts, white sneakers, small terracotta backpack, chibi proportions,
friendly face, T-pose, full body, clean colors, game-ready
```

**monkey.glb**
```
Stylized low-poly cartoon macaque monkey, brown fur, tan face and belly, big eyes, playful grin,
long curled tail, standing on two legs, T-pose, game-ready, clean colors
```

**ponagar.glb**
```
Low-poly model of the Po Nagar Cham towers: one tall and two smaller ancient red-brick Hindu
temple towers in Champa architecture, tiered square towers with pointed tops, small corner
pinnacles, arched doorways, standing on a stone platform, terracotta color, game asset
```

**longson-buddha.glb**
```
Low-poly giant white seated Buddha statue in meditation pose, smooth white stone, sitting on a
pink lotus flower base, serene face, Vietnamese pagoda style, game asset, clean shapes
```

**tramhuong-tower.glb**
```
Low-poly modern monument shaped like an agarwood flower / lotus bud, tall cream concrete column
with brown petal-like top, on a round plaza base, Vietnamese beach landmark, game asset
```

**palm.glb**
```
Low-poly tropical coconut palm tree, slightly curved trunk, 7 large green fronds, a few coconuts,
stylized game asset, clean colors
```

**basket-boat.glb**
```
Low-poly round Vietnamese basket boat (thung chai), woven bamboo, dark brown tar coating,
small wooden paddle inside, game asset
```

**Vật phẩm**
```
item-nonla.glb:      Low-poly Vietnamese conical palm-leaf hat (non la), cream color, small game collectible
item-tramhuong.glb:  Low-poly bundle of agarwood (tram huong) incense sticks and a dark fragrant wood piece, game collectible
item-yensao.glb:     Low-poly edible swiftlet bird's nest, white cup-shaped, on a small dish, game collectible
item-pearl.glb:      Low-poly open oyster shell with a shiny white pearl inside, game collectible
item-nem.glb:        Low-poly bamboo skewer of three Vietnamese grilled pork sausages (nem nuong), game collectible
```

### 5C. Ảnh UI cho game (tuỳ chọn)
```
Game logo "NHA TRANG EXPLORER", playful bold rounded letters, turquoise and sunset orange,
small palm tree and monkey icon, transparent background, mobile game style
```

---

## 6. Website
Website đã có sẵn trong thư mục này (HTML/CSS/JS + GSAP + Three.js). Xem `README.md` để chạy và đưa lên mạng.

**Prompt (nếu cần AI hỗ trợ chỉnh sửa thêm)**
```
I have a static website (index.html, css/style.css, js/main.js using GSAP ScrollTrigger and Lenis).
Add a new section "Festivals" after the Heritage section with a pinned image sequence
and keep the same color palette (--ocean, --sand, --brick).
```

---

## 7. Thuyết trình (Presentation)

**Prompt tạo dàn ý slide** (dùng cho Gamma.app / Canva Magic Design / ChatGPT)
```
Create a 12-slide presentation outline in English for a university term project
"Cultural Tourism Introduction: Nha Trang". Show the AI workflow we used:
1 Title, 2 Why Nha Trang, 3 Cultural highlights (Po Nagar, Long Son, festivals),
4 AI-generated text (tools + prompt + editing), 5 AI images (before/after prompt tweaks),
6 Poster design, 7 Short video & subtitles, 8 Website (sections + GSAP effects),
9 Games (quiz + 3D explorer, AI 3D models), 10 Challenges & how AI helped,
11 Lessons learned & ethics (fact-checking, credits), 12 Thank you + QR code to website.
For each slide give a title, 3 bullet points and speaker notes (40 words).
```

**Nhúng slide vào website:**
- Canva: Share → **Embed** → copy link → dán vào `src=""` của thẻ `<iframe class="slides-frame">` trong `index.html`.
- Google Slides: File → Share → **Publish to web** → Embed → copy link trong `src`.
- Hoặc xuất PDF tên `slides.pdf` vào `assets/presentation/`.
