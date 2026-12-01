# Saboteur — 6 màn laptop mới (render từ file thiết kế)

- Nguồn: `loop/design-project/Desktop-SB-*.dc.html`
- Viewport render: **1280×800**, chụp đúng 1 viewport (không full-page)
- Script render: `~/workspace/ct-harness/check/saboteur-laptop-render.mjs`
- Ảnh: cùng thư mục này (`01`–`06`)

## Khung chung cả 6 màn (đã xác nhận bằng mắt)

- **Panel trái:** nền radial-gradient `circle at 50% 75%, #6B4A26 → #1E1409` (nâu sẫm, sáng nhẹ ở giữa-dưới).
  Chỉ có nút **"‹ Sảnh game"** (→ `Desktop-Hub-w99t.dc.html`) + eyebrow + tiêu đề lớn + 1–2 dòng mô tả.
  **Không có tranh minh hoạ lớn** — panel trái trống phần lớn diện tích, đúng như ghi chú của Hải Anh.
- **Cột nội dung phải:** rộng 520px, nền `#1E1409`, đầu cột có nút quay về "‹" + tiêu đề nhỏ + dòng phụ.
- **Vấn đề chung (cả 6 màn):** `scrollHeight = 860px` > viewport 800px → **hàng nút cuối bị cắt** trong ảnh chụp:
  chỉ thấy một vệt nút vàng ở mép dưới. Nội dung cột 520px chưa vừa đúng 1 viewport laptop 1280×800
  (thừa ~60px). Tên nút cuối được lấy từ DOM và ghi ở từng màn bên dưới.
- **Vấn đề chung thứ 2:** nút quay về "‹" trong cột và hầu hết nút CTA ở cuối **dẫn tới file MOBILE**
  (`SB-Table.dc.html`, `SB-Lobby.dc.html`, `SB-Reveal.dc.html`, `SB-GoldPick.dc.html`),
  KHÔNG phải bản laptop `Desktop-SB-*.dc.html` tương ứng. Chỉ có nút "Sảnh game" ở panel trái là dẫn
  tới file laptop (`Desktop-Hub-w99t.dc.html`). Bấm quay về/tiếp tục từ màn laptop sẽ rớt sang layout mobile.

---

## 01 — Nhận vai (Thợ mỏ) — `01-role-laptop.png`
Nguồn: `Desktop-SB-Role.dc.html` — title: "Laptop · Saboteur — Vai thợ mỏ"

- Panel trái: eyebrow "VAI BÍ MẬT" · tiêu đề "Xem vai của bạn" · mô tả "Thợ mỏ hay Kẻ phá hoại?
  Che màn hình, đừng để ai thấy."
- Cột 520px: tiêu đề "Vai bí mật của bạn" / phụ "Đừng cho ai thấy màn hình".
  Thẻ vai gradient vàng `linear-gradient(165deg, #F5B02E, #92400E)`: mèo đội mũ thợ mỏ có đèn,
  chữ "VAI CỦA BẠN", tên vai "Thợ mỏ", 3 icon dụng cụ (cuốc, đèn, xe đẩy), pill "Đào tới vàng".
  Dưới thẻ có pill viền vàng "Thợ mỏ".
- Nút cuối (bị cắt, lấy từ DOM): **"Đã xem, bắt đầu đào"** → `SB-Table.dc.html` (mobile).
- Nút quay về "‹" trong cột → `SB-Lobby.dc.html` (mobile).
- Số trên màn: không có con số nào.

## 02 — Vai Kẻ phá hoại — `02-role-sab-laptop.png`
Nguồn: `Desktop-SB-Role-Sab.dc.html` — title: "Laptop · Saboteur — Vai kẻ phá hoại"

- Panel trái: eyebrow "KẺ PHÁ HOẠI" · tiêu đề "Bạn là Kẻ phá hoại" · mô tả "Giả làm thợ mỏ,
  làm hỏng đường hầm và không để lộ thân phận."
- Cột 520px: tiêu đề "Vai bí mật của bạn" / phụ "Đừng cho ai thấy màn hình".
  Thẻ vai gradient đỏ sẫm `linear-gradient(165deg, #7F1D1D, #111827)`: mèo đội mũ lưỡi trai đen,
  chữ "VAI CỦA BẠN", tên vai "Kẻ phá hoại", 3 icon dụng cụ (cuốc, đèn, xe đẩy — đều đỏ sẫm),
  pill "Chặn đường, giấu mặt". Dưới thẻ có pill viền đỏ "Kẻ phá hoại".
- Nút cuối (bị cắt, lấy từ DOM): **"Đã xem, bắt đầu đào"** → `SB-Table.dc.html` (mobile).
- Nút quay về "‹" trong cột → `SB-Lobby.dc.html` (mobile).
- Số trên màn: không có con số nào.

## 03 — Đặt thẻ (đặt lá đường) — `03-place-laptop.png`
Nguồn: `Desktop-SB-Place.dc.html` — title: "Laptop · Saboteur — Đặt lá đường"

- Panel trái: eyebrow "LƯỢT CỦA BẠN" · tiêu đề "Đặt thẻ đường" · mô tả "Nối đường hầm về phía
  kho vàng, hoặc cố tình bẻ hướng."
- Cột 520px: tiêu đề "Đặt lá đường" / phụ "Chạm ô sáng để đặt".
  Lưới hầm 9 cột × 5 hàng: lá bắt đầu ở cột trái (giữa), đường hầm đã nối một phần, 3 lá đích "?"
  ở cột phải (trên/giữa/dưới). 2 ô đặt được tô viền vàng nét đứt dấu "+" (1 ô trên, 1 ô dưới).
  Dưới lưới: lá trên tay (đường thẳng dọc) + nút "Xoay" (icon xoay tròn).
  Banner viền vàng: **"2 chỗ đặt được"**.
- Nút cuối (bị cắt, lấy từ DOM): **"Huỷ"** → `SB-Table.dc.html` · **"Đặt vào đây"** → `SB-Reveal.dc.html`
  (cả hai đều là file mobile).
- Nút quay về "‹" trong cột → `SB-Table.dc.html` (mobile).
- Số trên màn: **2** ("2 chỗ đặt được").

## 04 — Phá hoại (phá dụng cụ) — `04-break-laptop.png`
Nguồn: `Desktop-SB-Break.dc.html` — title: "Laptop · Saboteur — Phá dụng cụ"

- Panel trái: eyebrow "PHÁ HOẠI" · tiêu đề "Làm hỏng dụng cụ" · mô tả "Một thẻ hành động nhắm vào
  đồng đội để chặn họ đào."
- Cột 520px: tiêu đề "Phá dụng cụ" / phụ "Chọn người bị phá".
  Thẻ hành động đỏ `linear-gradient(165deg, #B91C1C, #450A0A)`: đèn bị gạch chéo, chữ "Phá đèn".
  Danh sách 4 người (avatar + tên + 3 icon dụng cụ):
  - **Mít** — xám/mờ, dụng cụ tối (không chọn được)
  - **Bơ** — đang được chọn (viền vàng), đủ 3 dụng cụ
  - **Sóc** — cuốc và xe đẩy bị gạch đỏ, chỉ còn đèn
  - **Gấu** — đủ 3 dụng cụ
  Ghi chú dưới danh sách: "Người đã hỏng đèn mới đi, không phá thêm được."
- Nút cuối (bị cắt, lấy từ DOM): **"Huỷ"** → `SB-Table.dc.html` · **"Phá đèn của Bơ"** → `SB-Table.dc.html`
  (file mobile).
- Nút quay về "‹" trong cột → `SB-Table.dc.html` (mobile).
- Số trên màn: không có con số nào.

## 05 — Bản đồ (xem bản đồ) — `05-map-laptop.png`
Nguồn: `Desktop-SB-Map.dc.html` — title: "Laptop · Saboteur — Xem bản đồ"

- Panel trái: eyebrow "BẢN ĐỒ" · tiêu đề "Soi bản đồ" · mô tả "Xem thẻ đích để biết đâu là
  kho vàng thật."
- Cột 520px: tiêu đề "Bản đồ" / phụ "Xem lén 1 lá đích".
  Lưới hầm giống màn 03 (9×5, lá bắt đầu trái, 3 lá đích "?" phải).
  Thẻ hành động xanh "Bản đồ" (hình bản đồ có dấu X đỏ).
  Hộp kết quả viền vàng: icon cục vàng + **"Lá giữa có vàng"** + "Chỉ mình bạn thấy" (icon mắt).
- Nút cuối (bị cắt, lấy từ DOM): **"Xong, úp lại"** → `SB-Table.dc.html` (mobile).
- Nút quay về "‹" trong cột → `SB-Table.dc.html` (mobile).
- Số trên màn: **1** ("Xem lén 1 lá đích").

## 06 — Lật đích / tìm thấy vàng — `06-reveal-laptop.png`
Nguồn: `Desktop-SB-Reveal.dc.html` — title: "Laptop · Saboteur — Tìm thấy vàng"

- Panel trái: eyebrow "LẬT ĐÍCH" · tiêu đề "Kho vàng đây rồi" · mô tả "Thẻ đích lật ngửa,
  quyết định phe nào thắng vòng."
- Cột 520px: tiêu đề "Đã mở lá đích" / phụ **"Vòng 1/3"**.
  Lưới hầm 9×5: lá đích giữa đã lật thành cục vàng (ô cam), 2 lá đích còn lại vẫn "?".
  Thẻ vàng lớn gradient `linear-gradient(165deg, #FDE68A, #B45309)` hình cục vàng,
  dòng chữ lớn: **"Thợ mỏ tìm thấy vàng!"** (có vài hạt vàng bay quanh).
- Nút cuối (bị cắt, lấy từ DOM): **"Chia vàng"** → `SB-GoldPick.dc.html` (mobile).
- Nút quay về "‹" trong cột → `SB-Table.dc.html` (mobile).
- Số trên màn: **1, 3** ("Vòng 1/3").

---

## Điểm bất thường tổng hợp (để audit)

1. **Cả 6 màn đều tràn viewport 800px** (scrollHeight 860px): hàng nút cuối bị cắt khỏi ảnh chụp
   laptop. Thiết kế chưa vừa đúng 1 màn hình 1280×800 — trái quy tắc "màn laptop vừa 1 viewport".
2. **Link quay về / CTA dẫn sang file mobile** (`SB-*.dc.html`) thay vì `Desktop-SB-*.dc.html`
   ở cả 6 màn (chi tiết từng màn ở trên). Chỉ nút "Sảnh game" panel trái là đúng laptop.
3. Panel trái 6 màn đều **không có tranh minh hoạ lớn** — chỉ tiêu đề + mô tả trên nền gradient nâu.
4. Không có file nào render lỗi/trống — cả 6 render đủ nội dung qua HTTP tĩnh, không cần thử file://.
5. Số liệu cần đối chiếu luật: màn 03 "2 chỗ đặt được"; màn 05 "xem lén 1 lá đích", kết quả
   "lá giữa có vàng"; màn 06 "Vòng 1/3", phe Thợ mỏ thắng vòng khi tìm thấy vàng.
