# 6 Nimmt! — đối chiếu thiết kế p2 (NM-*/Desktop-NM-*) với live, 2026-12-17

Ảnh thiết kế: `batch3-shots/design/` (16 màn phone + 16 màn desktop).
Luật giữ nguyên `games/6-nimmt/logic.ts`: AMIGO 1994, 2–10 người, lá 1–104,
4 hàng tối đa 5 lá, lá thứ 6 ôm hàng, lá quá thấp chọn hàng, đầu bò
55=7 / bội 11=5 / bội 10=3 / tận 5=2 / còn lại 1, mốc 33/66/100
(mặc định 66), tối đa 9 bot.

| Thành phần | Thiết kế | Live trước | Sửa |
|---|---|---|---|
| Nền / bảng màu | Nâu đen ấm, panel nâu, hàng xanh lá đậm, thẻ kem, vàng hành động, đỏ đầu bò | Xanh lá sáng toàn trang, panel xanh | Đổi sang nền nâu đen + panel nâu; giữ xanh cho 4 hàng |
| Trang chủ | Phụ đề ngắn, hero 3 lá 23 / 55 / 6, chân “2–10 người · ~45 phút · Chơi được với bot” | Hero 5 lá + badge “55 = 7 ĐẦU BÒ”, phụ đề dài | Hero 3 lá như thiết kế, phụ đề/chân ngắn |
| Phòng chờ | “NGƯỜI CHƠI · n/10”, + Thêm bot viền vàng, Cài đặt: Mốc điểm trước, Thời gian sau, dòng luật ngắn dưới nút | Gần giống nhưng Thời gian trước Mốc, tiêu đề đếm khác, mẹo solo | Đảo thứ tự cài đặt, tiêu đề đếm, bỏ mẹo solo lặp |
| Đầu bàn | “Lượt 4/10 · Úp lá”, phụ “Vòng 2 · mốc 66 điểm · ít đầu bò nhất thắng” | “Úp 1 lá xuống”, phụ “Vòng · Lượt”, thêm hàng chip điểm trùng | Đầu bàn như thiết kế; bỏ chip điểm trùng, điểm nằm ở dải người chơi |
| 4 hàng | Mỗi hàng là phiến xanh: “Hàng n”, tổng đầu bò, “x/5 lá” hoặc “Đầy!”, 5 ô (thẻ hoặc ô trống nét đứt), thẻ ghi ×N | Hàng gọn, chỉ số thứ tự + thẻ + tổng đầu bò, không ô trống/nhãn | Phiến hàng + nhãn + ô trống nét đứt + ×N như thiết kế |
| Dải người chơi | Avatar, tên, điểm, trạng thái “đang chọn” / tick “xong” | Strip avatar + điểm + TurnDot, chỉ hiện lúc chọn lá (phone) | Dải trạng thái mọi giai đoạn; tick xanh khi đã úp, viền vàng thở + mũi tên cho người phải chọn hàng |
| Lá trên tay | Thẻ kem tách nhau, số to, đầu bò ×N, nhãn “LÁ CỦA BẠN” | Quạt chồng nhau, số căn trái, icon + số | Thẻ ×N như thiết kế; vẫn chồng nhẹ ở tay 10 lá để vừa phone và số không bị che |
| Chọn lá / chờ | Panel “Úp 1 lá xuống”; chờ: thẻ úp + “còn Hải và Mít (3/5)” | Panel gợi ý; chờ chỉ chữ “Đã úp xong” | Panel chờ có thẻ úp, số người xong và tên người còn thiếu |
| Xác nhận úp lá | Chọn lá → panel “Úp lá 44? Lá này sẽ vào Hàng 2” + nút xác nhận | Chạm là úp ngay | **Từ chối** (xem dưới) |
| Xử lý | Panel “Đang xử lý…” + “LÁ VỪA ĐÁNH”, thẻ đã đặt có tick, thẻ hiện tại sáng | Dải lá vừa đánh + panel chữ | Giữ dải, thêm tick đã đặt và sáng thẻ đang xử lý rõ hơn |
| Chọn hàng | Panel thẻ quá thấp + nút “Lấy Hàng 1 · +3 đầu bò”; hàng sáng viền vàng | Chạm hàng để lấy, panel chữ | Thêm thẻ pending trong panel + nút lấy hàng rẻ nhất; hàng vẫn chạm trực tiếp được |
| Chờ chọn hàng | Panel người đang chọn + thẻ thấp của họ | Chữ chờ + avatar | Thêm thẻ thấp công khai của người đang chọn |
| Lá thứ 6 / lấy hàng thấp | Overlay thẻ đã lấy + “+17 đầu bò” + nút Tiếp tục | Banner chữ 2,6 giây | Overlay như thiết kế nhưng tự tắt ~1,9 giây, chạm để tắt; không bắt bấm Tiếp tục |
| Hết vòng | Màn riêng: điểm cộng vòng này + tổng + thanh tiến tới mốc + nút “Vòng 3” | Vòng mới bắt đầu ngay, không màn tổng kết vòng | Overlay hết vòng tự tắt ~2,4 giây (chạm tắt): +điểm vòng, tổng, thanh mốc; không chặn vòng mới bằng nút bắt buộc |
| Kết quả | “KẾT QUẢ · MỐC 66”, lý do “Sóc chạm mốc 66 · Gấu ít đầu bò nhất”, bảng xếp hạng có số thứ tự + sao thắng, chip từng vòng của mình | Cúp + điểm thắng, danh sách người, recap mọi người từng vòng | Đầu kết quả theo mốc + người chạm mốc, xếp hạng đánh số, chip từng vòng của mình; giữ recap đầy đủ ở desktop/khi vừa |
| Cách chơi | Mục “Đầu bò trên lá” với 5 thẻ ví dụ 42×1 / 25×2 / 40×3 / 33×5 / 55×7 rồi mới tới các bước | Chỉ bước chơi + đoạn văn điểm | Thêm hàng thẻ ví dụ đầu bò như thiết kế |
| Desktop | Hàng + tay trái rộng, panel hành động + dải người phải | Bàn trái, rail người + chat phải | Hàng/tay to hơn trên lg, rail giữ người chơi + chat thật; panel hành động vẫn ở cột bàn để không trùng testid |

## Từ chối thiết kế

- **Xác nhận úp lá + dự đoán hàng đích** (`NM-Choose-Sel`): thêm một chạm cho
  mọi lượt (trái nguyên tắc ít chạm), và dự đoán “sẽ vào Hàng 2” có thể sai
  vì lá thấp hơn của người khác đặt trước làm đổi hàng đích — UI hứa điều
  engine không bảo đảm. Giữ chạm-là-úp.
- **Nút “Tiếp tục” / “Vòng 3” bắt buộc** ở overlay lá thứ 6, lấy hàng thấp,
  hết vòng: thay bằng overlay tự tắt + chạm để tắt (hiệu ứng vào ≤600ms),
  ván không đứng chờ một cú bấm.
- Chữ trạng thái dài lặp lại trên mọi ghế: giữ “đang chọn/xong” ngắn như
  thiết kế nhưng tick xanh là dấu chính; không thêm câu hướng dẫn giữa ván
  ngoài một dòng trong panel hành động.
- Thiết kế vẽ bàn 5 người; live phải vừa bàn 10 người — dải người chơi và
  tay 10 lá thu gọn theo số người, không sao chép kích thước 5 người.

## Ghi chú luật / số liệu

- Thiết kế đúng luật ở các màn mẫu: hàng 3 đầy 5 lá tổng 17 đầu bò
  (7+3+1+1+5), lá 44 vào sau 38, mốc 33/66/100, hòa thấp nhất cùng thắng.
  Không có số sai phải sửa; chỉ dự đoán hàng đích ở Choose-Sel là không
  bảo đảm như ghi trên.
- Không UI giả: mọi nút trong thiết kế (Thêm bot, mốc, thời gian, lấy hàng)
  đều có engine thật phía sau.

## Verify

- `tsc -b` sạch, `npm run build` pass (bundle local `index-CAWJt2mY.js`).
- Logic 23/23, bots 9/9. Toàn bộ `tests/*.test.mjs`: 53/53 suite xanh
  (51 trong lượt chạy chung; `mqtt.transport` chạy lại đúng header 14/14,
  `saboteur.bots` chạy lại riêng 16/16 vì mô phỏng dài quá timeout lượt chung).
  File `.mjs` sinh ra đã xóa hết.
- Probe Chromium thật (`ct-harness/check/batch3-probe.mjs nm`, aedes local,
  dist 4173): **28/28 PASS** — landing/lobby 10 người/bàn chọn lá/kết quả
  10 người fit phone 390×844, laptop 1440×900, 800×600, zoom 125%
  (≈1152×720); resolve/choose-row/overlay lấy hàng/overlay hết vòng fit
  phone; ván solo 1 người + 9 bot mốc 33 trọn tới kết quả, thêm vòng mốc 66
  để chụp overlay hết vòng; DOM tay mình không lộ lá đối thủ (leakBad=[]).
- Ảnh live `batch3-shots/live/NM-*-new.png` (Home, Lobby, Choose,
  Choose-Wait, Resolve, Choose-Row, Choose-Row-Wait, Sixth, Round, Results,
  Guide + Desktop Home/Lobby/Choose/Results), đã xem bằng mắt cạnh thiết kế.
- Chưa kiểm chứng: màn hòa kết quả (Results-Tie) và mốc 100 không chụp riêng
  (cùng layout kết quả mốc 33 đã chụp); voice/mic trên máy thật của Hải Anh.
