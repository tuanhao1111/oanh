# Nha Trang — Cultural Tourism Introduction (Term Project)

Website giới thiệu văn hoá du lịch Nha Trang + 2 game quảng bá (Quiz & 3D Explorer).

## Cấu trúc thư mục
```
index.html              Trang chính (10 mục)
css/style.css           Giao diện
js/main.js              Hiệu ứng GSAP, ScrollTrigger, SplitText, Lenis
js/bg3d.js              Nền 3D cố định (Three.js), đổi bình minh → đêm theo cuộn trang
games/quiz.html         Game câu đố (15 câu)
games/explorer.html     Game 3D (Three.js)
games/explorer.js
assets/images/          Ảnh AI, poster  (xem tên file trong PROMPTS.md)
assets/video/           nhatrang.mp4, hero-bg.mp4 (video nền hero), subtitles-*.vtt
assets/models/          Mô hình 3D .glb cho game (tuỳ chọn)
assets/presentation/    slides.pdf (tuỳ chọn)
PROMPTS.md              Tất cả prompt: văn bản, ảnh, poster, video, asset 3D, thuyết trình
```

## Thêm ảnh / video / mô hình
Chỉ cần chép file **đúng tên** vào thư mục `assets/...`. Ô nào chưa có file sẽ hiện khung màu kèm tên file cần thêm.

## Chạy thử trên máy
Game 3D và phụ đề **không chạy khi mở file bằng cách nháy đúp** — cần một server nhỏ:

- **VS Code:** cài extension *Live Server* → chuột phải `index.html` → *Open with Live Server*.
- **Hoặc Python:** mở PowerShell trong thư mục này và chạy `python -m http.server 5500`, rồi vào http://localhost:5500

## Đưa lên mạng miễn phí

### Cách 1 — Netlify Drop (nhanh nhất, không cần tài khoản Git)
1. Vào https://app.netlify.com/drop
2. Kéo thả **cả thư mục dự án** vào trang.
3. Nhận link dạng `ten-ngau-nhien.netlify.app` → vào *Site settings → Change site name* để đổi thành `nhatrang-tenban.netlify.app`.

### Cách 2 — GitHub Pages
1. Tạo repository mới trên GitHub (ví dụ `nhatrang`), upload toàn bộ file.
2. *Settings → Pages → Branch: main / root → Save*.
3. Link: `https://tenban.github.io/nhatrang/`

> Lưu ý dung lượng: GitHub giới hạn 100MB/file. Nén video < 50MB.
