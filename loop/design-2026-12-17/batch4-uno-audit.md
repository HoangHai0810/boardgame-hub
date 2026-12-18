# Uno — đối chiếu thiết kế p1 (Uno-Home/Lobby/Table/Color/Results + Desktop-Uno-*) với live, 2026-12-17

Ảnh thiết kế: `batch4-shots/design/` (5 màn phone + 5 màn desktop).
Luật giữ nguyên `games/uno/logic.ts`: 108 lá chia 7, 2–10 người,
stacking/mustCallUno/drawUntilPlayable theo toggle lobby như live,
thách Wild Draw 4, gọi UNO bằng chuông (gọi được trước khi đánh lá áp
chót), lá cuối thấy được đánh ra trước kết quả.

| Thành phần | Thiết kế | Live trước | Sửa |
|---|---|---|---|
| Trang chủ | Hero navy, quạt 5 lá 5/9/7/+2/+4, form kem, chân "2–10 người · ván khoảng 15 phút" | Đã giống | Giữ |
| Phòng chờ | Mã phòng + Sao chép, thẻ người 5 cột + ô chờ nét đứt, Luật chơi 3 toggle kèm mô tả, nút "Chia bài, bắt đầu!" | Đã giống (thêm Thêm bot, vương miện, pill BOT) | Giữ; thêm testid cho probe |
| Bàn chơi | Thẻ đối thủ kem + badge số lá, chồng bốc 42 + lá ngửa, quạt bài tay lá to, nút Bốc bài + Hô UNO! | Đối thủ/bàn/quạt đã giống; bốc bài = chạm chồng bài (không nút riêng); chuông UNO thay nút chữ; 2 mũi tên chiều + badge người tiếp theo (thiết kế chỉ ghi chữ "Chiều: thuận") | Giữ live (xem Từ chối); thêm testid thẻ đối thủ |
| Chọn màu | Eyebrow "BẠN VỪA ĐÁNH LÁ ĐA SẮC", "Chọn màu tiếp theo", vòng màu nhỏ + 4 nút màu 2×2 | Eyebrow/tiêu đề đã giống; vòng màu LỚN bấm trực tiếp từng phần tư | Giữ vòng lớn (quyết định đợt 2026-12-02: một chạm, đích chạm to hơn 4 nút) |
| Kết quả | "HẾT VÁN / Mít hết bài!", hàng hạng kem, người thắng +điểm, thắng cả buổi, chia sẻ/chơi ván nữa | Đã giống (2 cột khi >6 người để vừa bàn 10) | Giữ |
| Desktop | Hero trái + form phải; bàn + rail chat phải | Đã giống | Giữ |

## Từ chối thiết kế

- **Nút chữ "Hô UNO!"**: chốt Hải Anh — gọi UNO bằng chuông, không nút
  chữ; chuông bấm được khi còn 2 lá tới lượt mình (trước lá áp chót)
  và khi còn 1 lá. Giữ chuông.
- **Panel "Diễn biến" desktop** (Desktop-Uno-Table): bỏ ở mọi game
  (2026-11-29). Không dựng.
- **Chiều vòng chơi bằng chữ** ("Màu hiện tại: Đỏ · Chiều: thuận"):
  giữ 2 mũi tên SVG hai bên bàn quay đúng hướng thật + badge người
  tiếp theo + viền sáng màu hiện tại quanh chồng bài ngửa — hướng đọc
  bằng không gian, đã kiểm khớp lượt thật từ đợt sửa hướng 2026-12-03.
- **Banner chữ giữa ván** ("Bơ chỉ còn 1 lá! Nếu Bơ quên hô UNO…",
  hộp luật "+2 — người kế tiếp bốc 2 lá…", "Đánh một lá đỏ hoặc số 7"):
  hiệu ứng thay chữ — badge đỏ "1" + viền vàng thở trên thẻ người đó +
  dải bắt UNO; lá đánh được viền vàng nhấc lên; luật trong Cách chơi.
- **Nút "Bốc bài" riêng**: chạm chồng bài để bốc (đích chạm là chính
  chồng bài, sáng vàng khi không còn lá đánh được).

## Ghi chú luật / số liệu

- Thiết kế đúng: 2–10 người, toggle cộng dồn/bắt buộc hô UNO/rút đến
  khi có lá đánh được khớp config live; hạng kết quả theo số lá còn
  lại rồi điểm — khớp live. Mẹo chọn màu ("nên chọn màu Bơ khó đánh")
  là chữ thừa, bỏ.
- Không UI giả: Thêm bot, thách +4, bắt UNO đều có engine thật.

## Verify 2026-12-17 (đợt 4)
- tsc -b sạch, build pass. Logic 42/42, bots 13/13. Toàn bộ 53 suite xanh.
- Probe Chromium thật: 20/20 — fit 4 viewport ở bàn 10 người (lobby/results 800×600 từng tràn 641/623, đã sửa: lobby 2 cột từ md, ẩn dòng phụ kết quả ở màn thấp), ván solo 10 người tới kết quả, mũi tên chiều hiện cả 2 hướng (dir 1 và -1) khớp chuỗi lượt quan sát.
- Chuông UNO: probe bell riêng — bấm chuông muộn xóa foul thật (bell ẩn, glow tắt). Điểm chưa đạt của probe cũ: "fan thở vàng khi 1 lá" không quan sát được (fanGlow=false) — chưa khẳng định, cần mắt Hải Anh.
- Chưa kiểm chứng: broker công cộng/máy thật; catch-UNO và thách +4 không xuất hiện trong ván probe này (logic test có phủ).
