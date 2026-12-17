# Secret Hitler — đối chiếu thiết kế p2 (SH-*/Desktop-SH-*) với live, 2026-12-17

Ảnh thiết kế: `batch3-shots/design/` (37 màn phone + 37 màn desktop).
Luật giữ nguyên `games/secret-hitler/logic.ts`: Goat, Wolf & Cabbage 2016,
5–10 người, 6 Tự do + 11 Phát xít, kiến thức đêm theo số người
(5–6: Hitler biết Phát xít; 7+: Hitler mù), bầu đa số tuyệt đối người
còn sống, 3 bầu trượt → hỗn loạn, quyền Peek/Investigate/Special/Execute
theo bảng số người, veto sau 5 Phát xít, thắng 5 Tự do / xử Hitler /
6 Phát xít / bầu Hitler làm Thủ tướng khi F≥3, tối đa 9 bot.

| Thành phần | Thiết kế | Live trước | Sửa |
|---|---|---|---|
| Nền / bảng màu | Đen xanh navy, panel navy, Tự do xanh sao, Phát xít đỏ đầu lâu, vàng hành động | Gần giống, cánh Phát xít thay đầu lâu | Đầu lâu SVG cho Phát xít như thiết kế (glyph SVG, không emoji) |
| Trang chủ | Phụ đề ngắn, hero 3 thẻ Tự do / Phát xít / Hitler úp mặt tối, chân “5–10 người · ~30 phút · Có bot” | Hero 4 thẻ + 3 badge thắng | Hero 3 thẻ như thiết kế, bỏ badge, phụ đề/chân ngắn |
| Phòng chờ | “NGƯỜI CHƠI · n/10”, + Thêm bot viền vàng, cài đặt thời gian + dòng phân vai theo số người, dòng 17 lá dưới nút | Gần giống, thêm mẹo solo | Tiêu đề đếm, bỏ mẹo solo, giữ phân vai + dòng 17 lá |
| Đầu bàn | “Vòng 5 · Bỏ phiếu”, phụ “Thắng: 5 Tự do hoặc 6 Phát xít” | Tiêu đề giai đoạn + Tổng thống/Thủ tướng | Đầu bàn như thiết kế; Tổng thống/Thủ tướng hiện trên ghế + panel |
| Đường chính sách | Hai đường thẻ lớn, ô trống nét đứt, ô thắng có sao/vương miện + nhãn “Thắng”, nhãn quyền dưới ô Phát xít, “Bầu thất bại” chấm + Bài rút/Bài bỏ | Đường thẻ nhỏ, icon quyền trong ô, nhãn chính sách bên phải | Thẻ đường lớn hơn, ô trống nét đứt, nhãn quyền dưới ô theo bảng thật của số người, chấm bầu thất bại + rút/bỏ như thiết kế |
| Ghế người chơi | Thẻ ghế 2 cột: avatar + tên + vai trò ghế (Tổng thống/Thủ tướng/Ứng viên/Không đề cử/Chạm để chọn/đã phiếu) | Lưới avatar 5 cột + badge nhỏ dưới tên | Thẻ ghế 2 cột (3 cột desktop) với dòng trạng thái; ghế chạm được viền vàng thở + mũi tên, đã phiếu tick xanh |
| Vai bí mật | Thẻ vai dọc lớn (Tự do xanh sao / Phát xít đỏ đầu lâu / Hitler đỏ sẫm vương miện), đồng đội avatar + nhãn vai, nút Đã rõ! đáy màn | Thẻ ngang rộng + avatar mình + watermark | Thẻ dọc như thiết kế, đồng đội kèm nhãn Phát xít/Hitler, giữ nút Đã rõ! |
| Đề cử / quyền | Ghế đủ điều kiện sáng “Chạm để chọn”, ghế bị giới hạn mờ “Không đề cử”, panel tên quyền + một dòng gợi ý | Ghế chạm được sáng, khóa nhiệm kỳ icon ổ khóa | Dòng trạng thái ghế như thiết kế; giữ ổ khóa SVG |
| Bỏ phiếu | Panel Tổng thống/Ứng viên + Ja! vàng / Nein tối; chờ: ghế “đã phiếu” tick + “Đã bỏ phiếu 5/7” | Ja! xanh / Nein đỏ có icon, chờ chỉ đếm phiếu | Ja!/Nein như thiết kế (vàng/tối), ghế đã phiếu tick xanh, panel chờ đếm + tên người còn thiếu |
| Kết quả bầu | Overlay Ja!/Nein từng người + lý do + nút Tiếp tục | Badge Ja!/Nein trên ghế, không overlay | Overlay kết quả bầu tự tắt ~2,2 giây, chạm tắt; badge ghế giữ |
| Bỏ lá / ban hành | Thẻ chính sách lớn, nhãn “Chạm để bỏ”, thẻ đầu sáng “Bỏ lá này”; chờ: thẻ úp + “2 lá đã đưa. Chỉ Thủ tướng được xem.” | Thẻ nghiêng, chạm là bỏ; chờ chỉ chữ | Thẻ lớn thẳng + nhãn chạm để bỏ; chờ hiện thẻ úp đúng số lá |
| Ban hành / hỗn loạn | Overlay thẻ to + đếm “Phát xít: 4/6 · Tổng thống được quyền Xử tử” + Tiếp tục | Không overlay, đường chính sách tự cập nhật | Overlay ban hành/hỗn loạn tự tắt, chạm tắt; ghi quyền sắp dùng khi có |
| Phủ quyết | Xin: thẻ 2 lá + nút Phủ quyết / Ban hành 1 lá. Trả lời: Đồng ý vàng / Từ chối tối. Chờ: panel người trả lời. Thành công: overlay 2 lá **ngửa** + Tiếp tục | Xin bằng nút dưới thẻ; trả lời Đồng ý đỏ / Từ chối xanh kèm 2 lá của Tổng thống; không overlay thành công | Panel phủ quyết như thiết kế; overlay thành công chỉ hiện 2 lá **úp** (xem Từ chối) |
| Điều tra / Xem 3 lá | Kết quả overlay riêng “chỉ mình bạn thấy”, thẻ phe / 3 lá đánh số thứ tự + nút Tiếp tục/Xong | Modal kết quả riêng, 3 lá nghiêng đánh số | Overlay như thiết kế, thẻ thẳng; kết quả điều tra vẫn chỉ trong privateState |
| Xử tử | Ghế chạm để chọn → overlay xác nhận avatar + Xử tử/Huỷ → overlay Đã xử tử + Tiếp tục | Xác nhận inline trong panel, ghế xám + đầu lâu | Overlay xác nhận như thiết kế; overlay đã xử tử tự tắt, chạm tắt |
| Kết quả | Đầu phe thắng màu phe + lý do, lưới vai trò 2 cột nhãn phe, từng vòng có nhãn Thông qua/Thất bại/Hỗn loạn/Phủ quyết | Cúp + đếm chính sách, vai trò + recap chữ | Đầu kết quả màu phe + lý do, nhãn kết quả từng vòng như thiết kế |
| Cách chơi | Mục Vai trò: 2 thẻ phe + bảng phân vai 5–10 người, rồi Một vòng chơi 1–4 | Chỉ các bước + thắng thua + mẹo | Thêm mục Vai trò + bảng phân vai như thiết kế |
| Desktop | Đường + ghế trái, panel hành động phải | Bàn trái, rail người + chat phải | Ghế 3 cột trên lg, rail giữ người + sổ tay + chat thật |

## Từ chối thiết kế

- **Nhãn quyền trên đường Phát xít vẽ sai vị trí**: màn mẫu 7 người ghi
  Điều tra ở ô 3, Bầu ĐB ở ô 4, Xử tử ở ô 5–6 (màn Peek còn ghi “Xem 3 lá”
  ở ô 3). Bảng thật 7–8 người: ô 2 Điều tra, ô 3 Bầu đặc biệt, ô 4–5 Xử tử;
  5–6 người ô 3 mới là Xem 3 lá. Nhãn lấy từ `powerFor(playerCount, n)`
  của logic, không sao chép vị trí trong thiết kế.
- **Overlay phủ quyết thành công lật ngửa 2 lá** (`SH-Veto-Passed`): lá bị
  phủ quyết bỏ úp, chỉ Tổng thống/Thủ tướng biết mặt lá. Hiện ngửa cho cả
  bàn là lộ thông tin bí mật và sai luật. Overlay giữ 2 lá úp.
- **Nút “Tiếp tục” bắt buộc** ở overlay bầu cử, ban hành, hỗn loạn, xử tử,
  phủ quyết: thay bằng tự tắt + chạm để tắt. Riêng kết quả điều tra/xem
  3 lá giữ nút đóng vì là thông tin bí mật người chơi cần thời gian đọc
  (và chạm nền cũng đóng).
- Chữ “Chạm để chọn” lặp trên mọi ghế đủ điều kiện: giữ ngắn như thiết kế
  nhưng dấu chính là viền vàng thở + mũi tên; không thêm câu dài giữa ván.
- Thiết kế vẽ bàn 7 người; live phải vừa bàn 10 người — thẻ ghế và đường
  chính sách thu gọn ở bàn đông/màn thấp, không sao chép kích thước 7 người.

## Ghi chú luật / số liệu

- Bảng phân vai trong Cách chơi đúng luật (5: 3/1/1 … 10: 6/3/1); kiến
  thức đêm đúng (Hitler biết Phát xít ở 5–6, mù ở 7+); veto chỉ sau 5 lá
  Phát xít. Hai lỗi thiết kế phải từ chối là nhãn quyền lệch ô và lật lá
  phủ quyết, ghi trên.
- Không UI giả: Thêm bot, veto, quyền, sổ tay điều tra đều có engine thật.

## Verify

- `tsc -b` sạch, `npm run build` pass (bundle local `index-CAWJt2mY.js`).
- Logic 27/27, bots 5/5. Toàn bộ `tests/*.test.mjs`: 53/53 suite xanh
  (51 trong lượt chạy chung; `mqtt.transport` chạy lại đúng header 14/14,
  `saboteur.bots` chạy lại riêng 16/16). File `.mjs` sinh ra đã xóa hết.
- Probe Chromium thật ván solo 1 người + 9 bot (`batch3-probe.mjs sh`,
  aedes local, dist 4173): **23/23 PASS** — landing/lobby 10 người/bàn
  10 người/kết quả 10 người fit phone, laptop, 800×600, zoom 125%
  (≈1152×720); nhãn quyền ô Phát xít 1 ở bàn 10 người = Điều tra đúng bảng
  thật; ghế không lộ vai bí mật trong DOM; ván trọn tới kết quả.
- **Veto bấm thật** (`batch3-sh-veto-probe.mjs`): 5 trang Chromium người
  thật (không bot), chiến lược bỏ lá Tự do đẩy Phát xít tới 5, tránh bầu
  Hitler làm Thủ tướng khi F≥3: **7/7 PASS** — Thủ tướng bấm
  `request-veto` 2 lần, Tổng thống bấm `veto-agree` 1 lần và
  `veto-refuse` 1 lần, overlay phủ quyết thành công giữ 2 lá úp
  (không `data-policy` nào trong overlay), overlay ban hành + bầu cử đều thấy.
- Ảnh live `batch3-shots/live/SH-*-new.png` (Home, Lobby, Role, Nominate,
  Vote, Vote-Wait, Vote-Passed, President/Chancellor-Discard, Enacted,
  Power, Power-Result, Veto-Ask/Answer/Passed, Results, Guide + Desktop
  Home/Lobby/Vote/Results), đã xem bằng mắt cạnh thiết kế.
- Chưa kiểm chứng: overlay hỗn loạn/xử tử không gặp trong các ván probe
  cuối (đường overlay dùng chung feed với ban hành/bầu cử đã chụp; logic
  chaos/execute có test); vai Hitler/Hitler-known không chụp riêng (cùng
  thẻ vai dọc đã chụp ở Tự do/Phát xít); voice/mic trên máy thật.
