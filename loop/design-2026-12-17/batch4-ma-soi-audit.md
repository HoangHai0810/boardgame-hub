# Ma Sói — đối chiếu thiết kế p1 (MaSoi-Home/Lobby/Role/Night/Witch/Day/Vote/Results/Roles + Desktop-MaSoi-*) với live, 2026-12-17

Ảnh thiết kế: `batch4-shots/design/` (9 màn phone + 9 màn desktop).
Luật giữ nguyên `games/ma-soi/logic.ts`: 6–12 người, thứ tự đêm thợ săn
→ sói → tiên tri → bảo vệ → phù thủy, phù thủy 1 cứu 1 giết cả ván,
thông báo sáng chỉ liệt kê tên người chết, hòa phiếu không ai ra, vai
giữ bí mật tới kết quả, thợ săn bắn trước khi xét thắng thua.

| Thành phần | Thiết kế | Live trước | Sửa |
|---|---|---|---|
| Trang chủ | Hero navy trăng + sói + làng, form kem, chân "6–12 người · thảo luận 2:00 · nghe voice chat không cần mic" | Đã giống | Giữ |
| Phòng chờ | Mã phòng + Chép link, thẻ người 4 cột + ô chờ, chip "Vai trong ván này", thời gian thảo luận 1/2/3:00 | Đã giống (thêm Thêm bot, chỉnh vai cho chủ phòng) | Giữ; thêm testid cho probe |
| Nhận vai | Thẻ vai dọc + phe + mô tả, chấm sẵn sàng, "Vào đêm ngay (chủ phòng)" | Đã giống | Giữ |
| Ban đêm | Dải bí mật vai/đồng bọn, tab bước Sói/Tiên tri/Bảo vệ/Phù thủy, lưới chọn người, thẻ đã chọn đỏ, "Không ăn ai đêm nay" | Đã giống; tab thợ săn chỉ hiện khi tới bước thợ săn | Tab thợ săn hiện từ đầu đêm khi bộ vai có thợ săn — thứ tự đêm đọc đủ 5 bước như luật |
| Phù thủy | Panel nạn nhân + nút cứu xanh + lưới thuốc độc + không dùng thuốc | Đã giống | Giữ |
| Trời sáng | Đầu ngày + đồng hồ, dải bí mật, thẻ người chết, lưới làng (người chết mờ gạch tên), chat, nút xong-bỏ phiếu + đếm | Đã giống NHƯNG thẻ người chết live chỉ tên (đúng chốt) | Giữ live (xem Từ chối); thêm testid thẻ sáng |
| Bỏ phiếu | Thẻ 2 cột, trạng thái đã bỏ phiếu/đang suy nghĩ, thẻ mình "không tự bầu được" | Đã giống + tick xanh góc thẻ đã phiếu (chốt 2026-11-25) | Giữ; thêm testid |
| Kết quả | Đầu navy phe thắng, lưới vai 2 cột (sói hồng, chết xám gạch), thắng cả buổi + thành tích, chia sẻ/chơi lại | Đã giống | Giữ |
| Các lá vai | Danh sách thẻ vai dọc | Cách chơi live có đủ vai theo bàn + bảng phân vai | Giữ (thiết kế thiếu Bảo vệ/Thợ săn trong ảnh mẫu) |
| Desktop | Lobby 2 cột, đêm + chat sói rail phải, ngày + chat rail phải | Đã giống | Giữ |

## Từ chối thiết kế

- **Thông báo sáng lộ vai + cách chết** ("Lan · Dân làng — bị sói ăn
  thịt", "Cải · Tiên tri — bị hạ độc"): chốt Hải Anh 2026-11-25 —
  sáng chỉ liệt kê tên người chết, không lộ cách chết, vai giữ bí mật
  tới kết quả. Giữ live chỉ tên.
- **"Người bị loại sẽ lộ vai trước cả làng"** (màn bỏ phiếu): sai chốt
  trên — người bị loại không lộ vai. Không ghi, không lộ.
- **Tab đêm thiếu thợ săn**: thứ tự đêm thật là thợ săn → sói → tiên
  tri → bảo vệ → phù thủy. Tab đủ 5 bước khi có thợ săn (sửa ở trên).
- **Chữ luật dài giữa ván** ("Bỏ phiếu kín. Không được bầu cho chính
  mình…", "Hòa phiếu thì không ai bị loại…", "Quá giờ mà chưa chọn…"):
  hiệu ứng thay chữ; luật trong Cách chơi.
- Danh sách vai mẫu thiếu Bảo vệ + Thợ săn: Cách chơi live liệt kê đủ
  theo bộ vai thật của bàn, không sao chép danh sách thiếu.

## Ghi chú luật / số liệu

- Thiết kế đúng: 6–12 người, chip vai bàn 8 người (Sói ×2, Tiên tri,
  Bảo vệ, Phù thủy, Dân ×3) khớp bảng live; phù thủy 1 cứu 1 độc;
  sói được bỏ ăn ("Không ăn ai đêm nay") khớp engine.
- Không UI giả: Thêm bot, chat sói riêng, chỉnh vai đều có engine thật.

## Verify 2026-12-17 (đợt 4)
- tsc -b sạch, build pass. Logic 26/26, bots 11/11, host 12/12. Toàn bộ 53 suite xanh.
- Probe Chromium thật: 29/29 — fit 4 viewport ở bàn 12 người (landing/lobby/day/voting 800×600 từng tràn, đã sửa: landing+lobby 2 cột từ md, lưới vote/day 4–5 cột từ md, ẩn chữ phụ ở màn thấp), ván solo 12 người tới kết quả, tab đêm đủ Thợ săn→Sói→Tiên tri→Bảo vệ→Phù thủy, trạng thái đã bỏ phiếu nhìn rõ (data-voted).
- Thông báo sáng: một lần chạy bắt được thẻ thật "Sáng nay, người ta phát hiện: Bot Phúc" — chỉ tên, không vai/cách chết. Lần chạy cuối thẻ trống (đêm bình yên) nên bằng chứng dựa lần chạy trước cùng code.
- Chưa kiểm chứng: broker công cộng/máy thật; phù thủy/thợ săn bắn trong ván solo probe không chắc đã kích hoạt (logic/host test có phủ).
