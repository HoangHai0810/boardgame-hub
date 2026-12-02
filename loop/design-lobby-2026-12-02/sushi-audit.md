# Audit thiết kế Sushi Go! (2026-12-02) — 9 board SG vs live

Render: `renders-sushi/` (17 ảnh; SG-Table chỉ có bản Desktop).
Live "trước": `live-sushi/before-*.png`, probe `probe-sushi-design.mjs`
(TAG=before: **25/31 PASS**; 6 FAIL đều là fit thật).

## Lỗi/thiếu thật của live → sửa

1. **Màn kết quả 5 người tràn màn hình ngay ở khổ thường** (bottom=1015/844,
   zoom 1059/675): khối người thắng + 5 hàng + standings + nút quá cao.
   → nén toàn bộ (avatar người thắng nhỏ lại, hàng gọn, standings gọn,
   nén thêm ở `max-height:700px`).
2. **Tràn zoom 125% (312×675)** ở landing (812), lobby 5p (775), kết vòng
   (802), tay 10 lá (741). → nén `max-height:700px` từng màn; tay bài ở
   zoom dùng cỡ thẻ xs 64px (4 cột vừa 288px nội dung).
3. **Hàng đối thủ cuộn ngang** ở điện thoại bàn 5 người: đối thủ thứ 3–4 bị
   cắt, phải cuộn mới thấy bài của họ. → lưới 2×2 (điện thoại) / 4 cột
   (laptop), ô đối thủ dùng mini-card chân dung + badge ×N/×3 như design.
4. **Chưa có InviteJoinPanel** cho `?room=CODE` → gắn (mẫu Coup/Wavelength).
5. **Kết vòng thiếu dòng Maki** ("Maki: X nhất (+6)… Pudding được giữ lại…"):
   chuỗi `makiFoot` có trong i18n nhưng không bao giờ render. → tính từ
   số biểu tượng maki thật + render sau khi lộ đủ 6 loại. Kèm dòng
   "Pudding giữ: N" dưới tên theo design (thay chip pudding trong hàng chip).
6. **Chờ mọi người**: design là màn sân khấu (thẻ đã chọn to ở giữa, số
   người chưa chọn, hàng avatar). Live là panel trong luồng bàn. → màn
   sân khấu (điện thoại toàn màn, laptop sheet trên bàn mờ), thêm số
   người chưa chọn (`stillPicking`), thẻ nigiri sắp chấm wasabi hiện
   badge ×3 (design "2đ · ×3 wasabi").
7. **Dùng đũa**: design là màn sân khấu riêng (tiêu đề "Dùng đũa", thẻ
   thông tin, lưới bài, Chọn 2 lá / Hủy). Live inline banner + toggle.
   → màn sân khấu khi bật đũa; nút "Dùng đũa" ở bàn mở sân khấu.
8. **Đầu bàn chơi** thiếu số người chưa chọn (design có "Còn 1 người chưa
   chọn") → thêm dưới tiêu đề vòng (số thật).
9. **Rail laptop chỉ hiện 1 lá đang chọn** khi chọn 2 lá bằng đũa → hiện
   cả 2 lá.
10. **Guide cuộn nội bộ** (modal overflow-auto, 12 thẻ + 5 bước) → pager
    2 trang không cuộn (trang 1: cách chơi; trang 2: lưới 12 lá), vừa
    cả zoom.
11. Glyph "＋" ở link tạo phòng khi đã nhập mã → icon SVG Plus; nhãn tên
    viết hoa + giãn chữ mã phòng theo design; hint wasabi dùng tên ngắn
    ("Cá hồi") + phép tính rõ hơn.

## Thiết kế sai → KHÔNG chép

- **Footnote Maki mẫu tự mâu thuẫn**: chip ghi Hải "Maki +3", Mít "Maki +6"
  nhưng dòng chữ ghi "Hải nhất (+6), Mít nhì (+3)" — ngược nhau. Triển
  khai động từ dữ liệu thật.
- **Pill "Sẵn sàng/Đang chờ" ở lobby**: engine không có trạng thái sẵn
  sàng (chủ phòng bắt đầu khi ≥2 người kết nối) → UI giả, không chép.
  Dòng "Cần ít nhất 2 người sẵn sàng" cũng vậy → giữ "Cần ít nhất 2 người".
- **Chữ "Đã chọn/Đang chọn..." trên ô đối thủ** → giữ TurnDot (chuẩn hub,
  hiệu ứng thay chữ).
- **Chữ hướng chuyền** ("Chuyển sang phải →") → giữ mũi tên chuyển động
  PassArrow.
- **"6 lá · 11 điểm" ở Món đã gom**: điểm vòng hiện tại không tính độc
  lập được (Maki là so sánh cả bàn) → giữ điểm đã bank + số lá thật.
- **Board laptop Pick/Chopsticks/Wait cao 860px** → nén ≤800 (sân khấu
  laptop là sheet trong viewport).
- **Quạt bài landing laptop bị cắt đáy** trong board → giữ quạt nguyên vẹn.
- **Guide dạng trang cuộn 1480px** → pager 2 trang (không cuộn).
- **Dòng phụ luật** ("Luật chính thức: vòng 1 và 3 chuyền trái") → giữ
  nhãn trần (v60 B-05, ít chữ).
- **"Chỉ chủ phòng chia bài vòng tiếp" hiện cả cho chủ phòng** → giữ:
  chủ phòng thấy nút, người khác thấy dòng chờ.

## Giữ nguyên live (tốt hơn/bằng design)

- Thẻ bài có dải công năng ngắn (design điện thoại bỏ dải; dải là tag
  điểm số trên thẻ — giữ theo chuẩn thẻ bài).
- Card "Số ván thắng cả buổi" + thanh pudding + confetti ở kết quả
  (design không có; brief yêu cầu giữ standings).
- Chia bài úp mặt + lật, thẻ bay xuống bàn khi chọn (ngoài sân khấu đũa),
  lộ điểm từng loại ở kết vòng, huy hiệu Maki, điểm cuộn.
- TopBar hub (voice/lang/help) ở bàn chơi; panel trái laptop chỉ tiêu đề
  + gradient + quạt bài (không bịa tranh).
- Bí mật: wasabi cùng lượt KHÔNG chấm nigiri cùng lượt (logic.ts:138 —
  "already have a wasabi card in front of you"); badge ×3 chỉ khi wasabi
  từ lượt trước còn trống.

## Quyết định tự chốt

- Sân khấu đũa/chờ: điện thoại toàn màn, laptop sheet 520px viền vàng
  trên bàn mờ (mẫu Resistance). Trong sân khấu đũa không bay thẻ (bàn bị
  che) — thẻ đã chọn nảy vào ở sân khấu chờ.
- Thêm bot: hàng đứt nét "+ Thêm bot" dưới danh sách người chơi (chủ
  phòng, còn chỗ) thay chip nhỏ ở tiêu đề; nhãn không gộp "mời thêm"
  (nút chỉ làm một việc: thêm bot).
- Thẻ tay: laptop cỡ md 100px, điện thoại grid 86px, zoom xs 64px
  (hook matchMedia) — thẻ to rõ hơn ở laptop theo design.
- Guide trang 2: lưới thẻ sm + công năng đầy đủ dưới mỗi thẻ (hướng dẫn
  5 bước ở trang 1 đã phủ mọi luật).
