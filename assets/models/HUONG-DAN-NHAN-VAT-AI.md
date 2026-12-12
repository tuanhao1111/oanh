# Tạo nhân vật chính bằng AI cho game "Nha Trang: Hai Bàn Tay Trắng"

Game sẽ **khoác model AI lên khung xương có sẵn**, nên mọi động tác cũ vẫn chạy được trên model của bạn: đi, chạy, nhảy, ngồi, thắp nhang và tất cả các chiêu võ. Model chỉ cần **có xương (rig)**. Không cần file hoạt ảnh (animation).

---

## Bước 1: (Tuỳ chọn) Vẽ ảnh nhân vật 2D

Bạn có thể dùng ChatGPT/DALL·E, Midjourney, Ideogram, Leonardo… Ảnh 3 góc nhìn giúp AI 3D dựng hình đúng hơn.

```
Character turnaround sheet, front view, side view and back view, full body, T-pose,
a friendly young Vietnamese man in his early twenties, short black hair, warm tan skin,
wearing a beige áo bà ba shirt with wooden buttons, dark navy loose trousers rolled to the shin,
blue rubber flip-flop sandals, small terracotta canvas backpack,
stylized semi-realistic 3D game character, slightly large head, clean simple shapes,
soft flat colours, plain white background, no text, no shadow
```

Nếu muốn nón lá, thêm: `wearing a white conical non la hat tied under the chin`.
Lưu ý: nón lá to dễ làm AI rig sai. Nên tạo nhân vật **không đội nón** trước.

## Bước 2: Dựng 3D (Meshy.ai hoặc Tripo3D.ai)

**Image to 3D** (dùng ảnh mặt trước ở bước 1) cho kết quả đẹp nhất. Nếu không có ảnh, dùng **Text to 3D** với prompt sau:

```
Stylized game-ready 3D character, friendly young Vietnamese man, short black hair,
beige áo bà ba shirt with wooden buttons, dark navy loose trousers, blue flip-flop sandals,
small terracotta backpack, slightly large head, clean shapes, T-pose, arms straight out,
legs slightly apart, full body, facing forward
```

- Negative prompt (nếu có ô này): `realistic skin pores, noisy texture, extra fingers, extra limbs, weapon, base plate, pedestal, text, watermark`
- Meshy: chọn **Art style: Cartoon** hoặc **Realistic stylized**, **Topology: Quad**, **Target polycount: 20k–30k**, bật **PBR / texture**.
- Tripo: chọn **Style: Cartoon** hoặc mặc định, sau đó **Texture: HD**.

Tư thế **T-pose** (hai tay dang ngang) hoặc **A-pose** (tay chếch xuống) đều được, nhưng **hai tay không được dính vào thân**.

## Bước 3: Gắn xương (Rig)

- **Meshy:** mở model, chọn **Animate → Rigging**, đặt các điểm (cằm, cổ tay, khuỷu tay, đầu gối…) theo hướng dẫn trên màn hình rồi xác nhận.
- **Tripo:** chọn **Rig** (Auto Rig), loại **Humanoid / Biped**.
- **Cách khác:** xuất file FBX/OBJ rồi tải lên **mixamo.com** (miễn phí). Chọn **Auto-Rigger**, đặt 8 điểm, sau đó **Download → FBX**. Mở FBX bằng Blender rồi **Export → glTF 2.0 (.glb)**.

Không cần tải thêm animation. Game tự điều khiển xương.

## Bước 4: Xuất file

- Định dạng **GLB** (glTF Binary), có texture bên trong.
- Dung lượng **dưới 10 MB** để game tải nhanh. Nếu được hỏi về texture, chọn **1024 px** hoặc **2048 px**.
- Đặt tên file là **`hero.glb`**.

## Bước 5: Đưa vào game

1. Chép `hero.glb` vào thư mục `assets/models/` (cùng chỗ với file hướng dẫn này).
2. Mở `assets/models/models.json` và sửa dòng `"hero": ""` thành `"hero": "hero.glb"`.
3. Tải lại game (Ctrl+F5). Mở **⚙️ Cài đặt → Nhân vật** để chuyển qua lại giữa **Nhân vật AI** và **Nhân vật gốc**.

### Nếu model hiện chưa đúng

| Hiện tượng | Cách sửa trong `models.json` |
|---|---|
| Nhân vật quay lưng hoặc quay ngang | `"heroTurn": 180` (hoặc `90`, `-90`) |
| Nhân vật to quá hoặc nhỏ quá | `"heroHeight": 1.75` (chiều cao tính theo mét; `0` = tự khớp với nhân vật gốc) |
| Tay hoặc chân vặn xoắn lạ | Rig lại model (bước 3); nên dùng Mixamo vì tên xương chuẩn |
| Không thấy model, vẫn là nhân vật cũ | Kiểm tra tên file trong `models.json`, rồi mở Console (F12) để xem thông báo `[skin]` |

Game nhận ra xương theo tên kiểu Mixamo/Meshy (`Hips`, `Spine`, `Head`, `LeftArm`, `LeftForeArm`, `LeftUpLeg`, `LeftLeg`…) và kiểu Tripo hoặc Blender (`upperarm_l`, `thigh.L`, `calf_r`…).

**Thử nhanh không cần sửa file:** mở game với đường dẫn `explorer.html?hero=../assets/models/ten-file.glb`.
