# Audit Love Letter — đợt thiết kế lại 2026-12-02

Đối chiếu 6 board LL (Home/Lobby/Table/Guess/Results/Guide, phone + laptop)
với bản live trước khi sửa. Render thiết kế: `renders-loveletter/`.
Ảnh live sau sửa: `live-loveletter/` (probe-loveletter-design.mjs).

## Lỗi/thiếu thật của live → đã sửa

1. **Chưa có InviteJoinPanel** cho `?room=CODE` (kể cả ô nhập mã ở sảnh mới)
   → đã gắn panel dùng chung; không tên → lỗi đỏ đúng trạng thái, nhập tên
   → vào phòng được (probe PASS).
2. **Luật hòa khi hết bài sai**: live cho mọi người hòa lá trên tay cùng
   thắng, không tính tổng bài đã đánh. Đã sửa logic: hòa lá → tổng giá trị
   bài đã đánh cao hơn thắng; hòa tuyệt đối mới cùng thắng. Kèm test mới
   (tiebreak + exact tie) và dòng lý do `showdown-tiebreak` trên màn kết vòng.
3. **Hàng đối thủ cuộn ngang** ở bàn 6 người (strip `overflow-x-auto`) →
   lưới căn giữa 3 cột phone / 5 cột laptop, không cuộn.
4. **Ảnh thu nhỏ bài cuối bị cắt thành viên thuốc** (size `xxs` vẫn render
   dải tên/hiệu ứng) → `xxs` chỉ tranh + huy hiệu số như `sm`/`xs`.
5. **Modal Cách chơi cuộn nội bộ** (tutorial dài + danh sách 1 cột,
   `overflow-auto`) → laptop lưới 2 cột đủ 10 lá, điện thoại/zoom lật
   2 trang 5+5 với chữ hiệu ứng đầy đủ, không cuộn ở cả zoom 125%.
6. **Picker đoán cuộn tiềm ẩn** (`overflow-auto`) và hàng đoán chỉ màu +
   chữ → lưới 3×3 có tranh lá, `overflow-hidden`, vừa zoom 125%.
7. **Tràn màn zoom 125% (312×675)** ở lobby 6p (+168px), bàn 6p (+105px,
   giữa ván +53px sau nén vòng 1), kết vòng (+103px), kết quả (+73px),
   picker (+7px), guide (+90px) → nén toàn bộ bằng biến thể
   `max-height:700px` (lưới bài cuối 2 cột, chip bài đã đánh gộp vào hàng
   điểm, pill vòng/đếm giờ nổi góc bàn, lá bài `md` ở zoom, ẩn hộp luật
   trùng ở lobby zoom). Probe cuối: mọi màn maxB = 675/675.
8. **Lá vừa bốc bị nhân đôi** ở giữa bàn (một bản ở trung tâm, một bản
   trên tay) → bỏ bản trung tâm, lá trên tay có chấm vàng nhấp nháy.
9. **Chữ trùng**: "cần ít nhất 2" ở tiêu đề người chơi (đã có dòng cảnh
   báo khi thiếu người) và dòng "Cần N tim" dưới công tắc ván nhanh (chip
   luật đã hiện) → bỏ cả hai.
10. **Glyph "＋"** ở link tạo phòng khi đang joinMode → bỏ, chỉ chữ.

## Thiết kế sai → KHÔNG chép

- **LL-Home phone**: "2–4 người", "Chỉ với 16 lá bài", "Xem 8 lá bài" —
  bản cổ 2012. Live giữ 2019: 2–6 người, 21 lá, 10 loại lá. (Bản laptop
  của chính thiết kế ghi đúng 2–6/21.)
- **LL-Lobby**: chip "16 lá", pill "Sẵn sàng/Đang chờ" (engine không có
  trạng thái sẵn sàng — UI giả), dòng "Cần ít nhất 2 người sẵn sàng",
  hàng đứt nét "Mời thêm người hoặc thêm Bot" (nút Thêm bot thật đã có ở
  tiêu đề danh sách), nút Bắt đầu laptop là khối vàng khổng lồ trống.
  Giữ live: chip luật từ engine (thắng N tim theo số người, 21 lá, 1 lá
  úp), nút Thêm bot/đuổi, cài đặt thời gian + ván nhanh.
- **LL-Table**: panel "Diễn biến" laptop (cấm ở mọi game), chữ "ĐƯỢC BẢO
  VỆ"/"BỊ LOẠI" (live dùng hiệu ứng: avatar phát sáng + huy hiệu khiên,
  chip mờ), đoạn chữ hiệu ứng Hoàng tử + dòng diễn biến trong hộp trung
  tâm (lá bài trên tay đã in hiệu ứng; banner 1 dòng dưới bàn giữ vai trò
  feed), luồng 2 nút "Giữ Nam tước"/"Đánh Hoàng tử" (live đánh 1 chạm
  vào lá, ít chạm hơn), "Lượt của bạn / Bạn vừa bốc Hoàng tử" chữ (live:
  viền vàng thở + chấm vàng trên lá vừa bốc).
- **LL-Guess**: chỉ 7 loại lá đoán được (thiếu Spy 0 và Chancellor 6 của
  bản 2019), số "còn 2/còn 1" tĩnh, bản laptop cao 860px tràn. Giữ live:
  9 loại đoán được, số còn lại tính từ bài đã bỏ + lá loại + bài trên tay
  mình, lưới 3×3.
- **LL-Results**: bản phone cao 1000px tràn; tiêu đề "KẾT THÚC VÁN 4" +
  "Bơ nhận bức thư!" là kết vòng nhưng nút laptop là kết quả chung cuộc.
  Áp dụng phần đúng: tiêu đề "X nhận bức thư!" + eyebrow kèm số vòng cho
  màn kết quả; kết vòng giữ tiêu đề riêng. Dòng "Bị loại ở lượt 2" không
  có trong dữ liệu (engine không lưu lượt bị loại) → không bịa; hàng người
  bị loại hiện lá cuối đã lộ như live.
- **LL-Guide**: "8 lá bài / 16 lá", Lính gác ×5, thiếu Spy/Chancellor,
  trang cuộn 1560px. Giữ nội dung 2019 của live (10 lá, số lượng đúng),
  chỉ đổi bố cục thành lưới không cuộn.

## Giữ nguyên live (tốt hơn hoặc bằng thiết kế)

- Tranh nhân vật từng lá + hiệu ứng in trên lá; đánh lá 1 chạm; chọn mục
  tiêu/đoán tự gửi khi chọn đủ (bớt 1 chạm xác nhận so với thiết kế).
- Dấu kết quả trong banner là SVG (playMark), HeartBreak khi bị loại,
  Baron clash 2 lá trượt vào nhau, Chancellor 2 lá úp bay về chồng bài.
- Lobby: hero laptop + quạt lá, panel người chơi kéo giãn, fan mặt sau ở
  ít người.
- Hết giờ tự đánh không bao giờ đánh Princess (logic, có test).

## Quyết định tự chốt theo nguyên tắc (không hỏi)

- Chọn đủ mục tiêu (+ lá đoán với Guard) là gửi ngay, không chờ nút xác
  nhận; nút xác nhận vẫn còn làm dự phòng khi mở lại picker.
- Ở zoom 125%: hộp chip luật ở lobby ẩn (thông tin trùng với cài đặt),
  dòng "X đi trước ván sau" ẩn ở kết vòng (chấm lượt ván sau tự nói),
  chip bài đã đánh của đối thủ cắt 1 hàng (hàng đầy đủ ở khổ thường).
- Tiêu đề kết quả dùng "X nhận bức thư!" của thiết kế thay cho "X thắng
  cả ván!".

## Chưa kiểm chứng được tại đây

- Multiplayer/voice qua broker công cộng trên thiết bị thật (sandbox
  không chạm broker công cộng; đã kiểm bằng aedes local + Chromium thật,
  6 người thật). Mic Hải Anh đã xác nhận chạy tốt 2026-12-02.
- Hòa tuyệt đối khi hết bài (cùng thắng) chỉ có test logic, không dựng
  được trong ván trình duyệt ngẫu nhiên của probe.
- `?server=` vẫn chỉ hỗ trợ Chuột Phô Mai (giới hạn đã biết của hub).
