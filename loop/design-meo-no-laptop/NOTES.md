# NOTES — Render 4 màn laptop Mèo Nổ (thiết kế .dc.html)

Render bằng `ct-harness/check/render-meo-no-design.mjs` (Chromium headless,
viewport 1280×800, serve `loop/design-project` ở cổng 4181).
Ảnh: `01-explode-laptop.png`, `02-future-laptop.png`, `03-insert-laptop.png`,
`04-nope-laptop.png`. Toàn văn mỗi màn ở `design-text.json`.

## Điểm chung cả 4 màn

- **Bố cục:** 2 cột. Trái ~50% là panel giải thích (eyebrow vàng chữ hoa +
  tựa lớn màu kem + 1 dòng mô tả + quạt 5 lá trang trí tràn xuống mép dưới).
  Phải ~50% là nội dung trạng thái (thẻ bài / danh sách chọn / nút).
  Góc trên-trái có nút "‹ Sảnh game". Không có header vòng, chip người chơi,
  chồng bài, quạt bài thật, hay chat — toàn bộ là takeover toàn màn.
- **Màu chủ đạo:** nền navy rất tối (#15122B / #0B0918) với quầng đỏ rượu vang
  ở giữa-trái; chữ kem #FFF3CF; vàng #F5B02E; nút xanh lá #065F46; tím NOPE
  #4C1D95; đỏ nguy hiểm #B83C0B; mặt lá kem #FFFDF6. Font Baloo 2 (tựa) +
  Nunito (nội dung).
- **Quạt bài trang trí (giống hệt nhau ở cả 4 màn, tràn xuống mép dưới):**
  KHÔNG! — "Chặn 1 lá hành động khi cửa sổ Không! đang mở." · BỎ LƯỢT —
  "Kết thúc lượt mà không cần bốc bài." · MÈO NỔ — "Bốc trúng là bị loại,
  trừ khi bạn có Gỡ bom." · GỠ BOM — "Huỷ mèo nổ vừa bốc, rồi nhét nó lại
  chồng bài." · TẤN CÔNG — "Kết thúc lượt. Người kế tiếp phải bốc 2 lần."
- **Tràn viewport: CẢ 4 MÀN ĐỀU TRÀN.** `documentElement.scrollHeight` =
  860, `innerBottom` = 860, so với viewport 800 → thừa 60px, không tràn ngang
  (scrollW = 1280). Nút cuối bị cắt ở màn 01, 02, 04 (xem từng màn).

## 01 — Trúng bom (`Desktop-Meo-Explode.dc.html`, tựa "Laptop · Mèo Nổ — Trúng mèo nổ")

- Trái: "TRÚNG BOM / Mèo nổ! / Không có Gỡ bom là bị loại khỏi ván."
- Phải: "BẠN VỪA BỐC ĐƯỢC / MÈO NỔ!" + lá bom lớn ("MÈO NỔ / TIẾNG TÍCH
  TẮC CUỐI CÙNG / Bốc trúng là bị loại, trừ khi bạn có Gỡ bom.") +
  "Không gỡ được thì bạn bị loại khỏi ván. Nhưng bạn đang có lá Gỡ bom." +
  "Dùng Gỡ bom, rồi nhét mèo nổ lại chồng bài ở chỗ bạn muốn." + nút xanh
  "Gỡ bom!" + nút thứ hai "Không có Gỡ bom — xem cảnh bị loại".
- **Tràn:** nút "Gỡ bom!" vừa chạm mép dưới (y ~710–760); nút thứ hai chỉ
  còn một vệt ở mép dưới, phải scroll mới thấy/bấm được.

## 02 — Xem trước 3 lá (`Desktop-Meo-Future.dc.html`, tựa "Laptop · Mèo Nổ — Xem trước")

- Trái: "NHÌN TRƯỚC / Xem 3 lá tiếp theo / Chỉ bạn thấy chồng bài sắp bốc."
- Phải: "CHỈ MÌNH BẠN THẤY / 3 lá trên cùng / Lá bên trái là lá sẽ được bốc
  đầu tiên." + 3 lá: TẤN CÔNG ("Kết thúc lượt. Người kế tiếp phải bốc 2
  lần." — nhãn "Lá 1"), MÈO NỔ ("Bốc trúng là bị loại, trừ khi bạn có Gỡ
  bom." — nhãn "Lá 2 · nguy hiểm"), MÈO THƯỜNG ("Không có tác dụng riêng.
  Chỉ để giữ trên tay." — nhãn "Lá 3") + banner đỏ "Lá thứ 2 là mèo nổ.
  Hãy cân nhắc Bỏ lượt hoặc Xáo bài." + dòng "Màn này không tự đóng. Đọc
  xong rồi bấm; bạn xem lại được trong Nhật ký." + nút vàng "Đã rõ, quay
  lại bàn".
- **Tràn:** nút "Đã rõ, quay lại bàn" chỉ còn vệt vàng ở mép dưới, phải
  scroll mới thấy/bấm được.

## 03 — Nhét bom lại (`Desktop-Meo-Insert.dc.html`, tựa "Laptop · Mèo Nổ — Nhét mèo nổ lại")

- Trái: "GỠ BOM / Nhét mèo nổ lại / Chọn vị trí giấu mèo nổ trong chồng bài."
- Phải: banner xanh "✓ Gỡ bom thành công / Gỡ bom đã dùng · bạn vẫn còn
  trong ván" + "Nhét mèo nổ vào đâu? / Chỉ bạn thấy lựa chọn này. Người
  khác sẽ không biết nó nằm ở đâu." + 5 lựa chọn: "1 Trên cùng — Người kế
  tiếp bốc trúng ngay", "2 Lá thứ 2 — Nổ sau một lượt", "3 Lá thứ 3 — Nổ
  sau hai lượt", "9 Giữa chồng — Khó đoán nhất", "17 Dưới đáy — An toàn lâu
  nhất" + dòng cuối "Chồng đang có 17 lá. Màn này ở lại đến khi bạn chọn
  xong, rồi lượt chuyển cho người kế."
- **Tràn:** vẫn 860/800, nhưng nội dung phải kết thúc ở ~y520 — không nút
  nào bị cắt; phần tràn chỉ là quạt bài trang trí bên trái.

## 04 — Lá NOPE được đánh ra (`Desktop-Meo-Nope.dc.html`, tựa "Laptop · Mèo Nổ — Cửa sổ Không!")

- Trái: "KHÔNG! / Hủy hành động / Một lá Không! có thể chặn bất kỳ lá nào."
- Phải: "MÍT VỪA ĐÁNH BÀI / Xin bài từ bạn / Xin bài: Mít chọn một người,
  người đó phải đưa một lá do chính họ chọn. Nếu bạn không chặn, bạn phải
  đưa Mít một lá." + lá XIN BÀI ("Chọn một người, họ phải đưa bạn 1 lá tuỳ
  họ chọn.") + hộp "Chặn lại? / Còn 8 giây" + thanh tiến trình vàng +
  "Bạn đang có 1 lá Không!. Đánh ra để huỷ lá Xin bài của Mít. Người khác
  vẫn có thể Không! lại lá của bạn." + nút tím "⊘ KHÔNG!" + nút "Để nó qua"
  + dòng "Cửa sổ giữ mở 8 giây và sự kiện này lưu trong Nhật ký." +
  "Luật các lá".
- **Tràn:** nút "Để nó qua" vừa chạm mép dưới (y ~735–775); "Luật các lá"
  bị cắt ở mép dưới.
