# Coup — 3 màn laptop mới (render 2026-12-01)

Render bằng Playwright (chromium-1254), viewport **1280×800**, script
`~/workspace/ct-harness/check/coup-laptop-render.mjs`.
Ảnh chỉ chụp **viewport đầu** (không full-page).

## Chiều cao thật — lưu ý chung cho cả 3 màn

Cả 3 file đều có chiều cao thật **860px** (`documentElement.scrollHeight = 860`,
`bodyScrollHeight = 860`, `scrollWidth = 1280`, không tràn ngang). Tức là ở
viewport laptop 800px cao thì **thừa 60px** — hàng nút dưới cùng bị cắt một
phần hoặc nằm hẳn dưới fold (xem từng màn). Đây là thiết kế cố định 860px
trong file `.dc.html`, không phải lỗi render.

## Pattern layout chung (quan sát từ ảnh)

- Chia đôi màn hình 50/50 (~640px / ~640px), **không phải** cột nội dung 520px
  + panel trái như pattern ghi chú: panel trái và cột nội dung rộng ngang nhau,
  đường phân cách dọc ở giữa màn hình.
- Panel trái: nền gradient tím đậm (tím sẫm trên → tím sáng hơn dưới), nút
  "‹ Sảnh game" góc trên-trái, eyebrow vàng nhỏ + tiêu đề lớn màu kem + 1 câu
  mô tả ngắn, và dãy 5 lá bài xòe quạt ở mép dưới (DUKE / ASSASSIN / CAPTAIN /
  AMBASSADOR / CONTESSA — lá CAPTAIN ở giữa được viền/highlight). Dãy lá này
  bị cắt nửa ở mép dưới trong cả 3 màn (trang trí, tràn có chủ ý).
- Cột phải: nền tím-navy đậm, nội dung màn chơi.
- Theme: tím đậm + vàng gold + chữ kem/trắng; font tiêu đề tròn, đậm.

---

## 01 — Bị ám sát: chặn hay không (`01-block-laptop.png`)

Nguồn: `Desktop-CP-Block.dc.html` — title "Laptop · Coup — Chặn hành động".
Kích thước ảnh 1280×800, chiều cao thật của trang **860px**.

- Panel trái: eyebrow "CHẶN", tiêu đề "Có chặn không?", mô tả "Một số nhân
  vật có thể chặn hành động của người khác."
- Cột phải, trên cùng: "Mít đang chơi / Bàn 4 người" và 3 thẻ người chơi mini:
  Mít 4 xu, Bơ 7 xu, Sóc 1 xu, mỗi người 2 lá úp mini.
- Giữa cột phải: lá ASSASSIN lớn, viền đỏ — "Ám sát −3 xu / Giết 1 ảnh hưởng".
- Panel cảnh báo: "BẠN BỊ NHẮM — Bơ trả 3 xu để Ám sát bạn", kèm thanh timer
  vàng (không thấy số giây đếm ngược), và dòng chữ nhỏ: "Nếu không phản ứng,
  bạn mất 1 ảnh hưởng. Chặn bằng Contessa: Bơ có thể thách thức bạn."
- Các nút (dưới cùng): nút vàng "Chặn — tôi là Contessa" (thấy trọn vẹn);
  nút đỏ "Thách thức Bơ" chỉ thấy nửa trên, bị cắt ở mép dưới viewport;
  nút tối "Chấp nhận" nằm hẳn dưới fold (xác nhận qua source, link tới màn Lose).
- Điểm lạ: 2 trong 3 lựa chọn chính bị cắt/khuất ở viewport 800px — màn này
  cần cuộn 60px mới thấy đủ nút.

## 02 — Trao đổi bài: Ambassador (`02-exchange-laptop.png`)

Nguồn: `Desktop-CP-Exchange.dc.html` — title "Laptop · Coup — Trao đổi bài".
Kích thước ảnh 1280×800, chiều cao thật của trang **860px**.

- Panel trái: eyebrow "ĐỔI BÀI", tiêu đề "Đại sứ đổi bài", mô tả "Rút thêm lá,
  giữ lại những lá bạn muốn."
- Cột phải, trên cùng: "Trao đổi bài / Ambassador · rút 2 lá" và hướng dẫn
  "Chọn 2 lá để giữ lại. 2 lá còn lại trả về bộ bài và được xáo."
- Lưới 2×2 lá bài, mỗi lá có nhãn trạng thái bên dưới:
  - DUKE — "Thu thuế +3 / Chặn Viện trợ", viền vàng, nhãn "Lá của bạn · giữ"
  - CONTESSA — "Không hành động / Chặn Ám sát", nhãn "Lá của bạn · trả"
  - CAPTAIN — "Trộm 2 xu / Chặn Trộm", viền vàng, nhãn "Lá mới · giữ"
  - ASSASSIN — "Ám sát −3 xu / Giết 1 ảnh hưởng", xám/mờ, nhãn "Lá mới · trả"
- Dòng gợi ý dưới lưới: "Đã chọn 2/2. Chạm vào lá để đổi lựa chọn."
- Nút vàng dưới cùng "Giữ 2 lá đã chọn" — thấy được nhưng mép dưới của nút
  chạm đúng mép viewport (bị cắt nhẹ ở 800px).
- Điểm lạ: lá được chọn dùng viền vàng, lá trả về thì CONTESSA nền đỏ sẫm còn
  ASSASSIN bị xám hẳn — 2 trạng thái "trả" trông không giống nhau.

## 03 — Chọn mục tiêu (`03-target-laptop.png`)

Nguồn: `Desktop-CP-Target.dc.html` — title "Laptop · Coup — Chọn mục tiêu đảo chính".
Kích thước ảnh 1280×800, chiều cao thật của trang **860px**.

- Panel trái: eyebrow "CHỌN MỤC TIÊU", tiêu đề "Nhắm vào ai?", mô tả "Ám sát
  hoặc đảo chính cần một mục tiêu."
- Cột phải, header: nút quay lại "‹" + "Đảo chính / Chọn mục tiêu"; dòng luật
  "Trả 7 xu để buộc 1 người mất 1 ảnh hưởng. Không ai chặn hay thách thức
  được." và pill xu vàng "8" góc phải.
- Danh sách 3 mục tiêu (mỗi hàng: avatar + tên + xu + số ảnh hưởng còn lại):
  - Mít — 4 xu · còn 2 ảnh hưởng
  - Bơ — 7 xu · còn 2 ảnh hưởng — **đang chọn**, viền đỏ + tick trắng
  - Sóc — 1 xu · còn 1 ảnh hưởng
- Thanh thông tin dưới danh sách: "Sau khi đảo chính, bạn còn 1 xu. Bơ sẽ
  chọn lá để lật."
- Nút đỏ dưới cùng "Đảo chính Bơ" thấy trọn vẹn; nút "Hủy" nằm hẳn dưới fold
  (xác nhận qua source, link về màn Table).
- Điểm lạ: khoảng trống lớn giữa thanh thông tin và nút dưới cùng (cột phải
  trống ~250px) — bố cục lệch, nội dung dồn lên nửa trên; và nút "Hủy" bị
  giấu dưới fold trong khi đây là thao tác thoát duy nhất.
