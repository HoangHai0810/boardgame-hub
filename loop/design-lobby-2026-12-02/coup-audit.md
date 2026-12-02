# Audit Coup — thiết kế 2026-12-02 (11 board × phone/laptop) vs live

Render thiết kế: `renders-coup/`. Chụp live: `live-coup/` (probe-coup-design.mjs, 31/35 trên bản live trước sửa).

## Lỗi/thiếu thật của live → sửa
1. **Chưa có InviteJoinPanel** cho link mời `?room=CODE` (sảnh mới điều hướng `?game=coup&room=CODE`) → gắn panel dùng chung, hero tím Coup.
2. **Landing zoom 125% (312×675) tràn**: nội dung 761px > 675, ngang 347 > 312 (quạt 5 lá tràn) → nén ở chiều cao ngắn + quạt co theo bề rộng.
3. **Sheet phản ứng zoom cuộn trong 16px** → nút Thách thức/Bỏ qua xếp hàng ngang (theo design), nén khi màn thấp.
4. **Modal chọn mục tiêu zoom tràn 24px** (699 > 675) → hàng mục tiêu gọn hơn khi màn thấp.
5. **Glyph emoji còn đóng vai icon**: ⇄ (chip đổi bài), 👥 (chip lobby), ⚖️ (dòng chờ + tiêu đề lật bài), ⏳ (dòng chờ), 📜 (banner sự kiện), 🎯/🤥 (chip thống kê kết quả), ＋ (link tạo phòng) → SVG (IcoSwap dùng chung + icon local).
6. **Kho bạc + xu của tôi hiển thị trùng 2 nơi** (pill trên cùng và hộp trong bàn); hộp ví trong bàn không có nhãn → sân khấu giữa bàn theo design: lá Triều đình lớn + số kho bạc lớn (laptop); điểm bay xu chuyển lên pill trên cùng.
7. **Timer nằm trong bàn** → hàng trạng thái dưới TopBar: "Bàn N người · bộ bài X lá" + pill đếm giờ bên phải (design); lượt vẫn do TurnDot + bàn phát sáng nói, không chữ.
8. **Lá tuyên bố trong sheet phản ứng nhỏ** (80×112) → lá lớn có hào quang (đỏ khi mình bị Ám sát nhắm), theo design.
9. **Lật bài thách thức thiếu dòng phán quyết lớn** → thêm "Mít thật sự có Duke!" / "Mít không có Duke!" + lá lớn hơn.
10. **Modal mất ảnh hưởng / trao đổi: lá nhỏ** → lá lớn; trao đổi: lá trả về mờ đi, lá giữ viền vàng nâng lên (design).
11. **Modal chọn mục tiêu**: hàng chọn nhuộm màu theo hành động, dòng hệ quả nêu tên mục tiêu ("Bơ sẽ chọn lá để lật"), pill xu của tôi, nút xác nhận/hủy xếp dọc full-width (design).
12. **Kết quả**: vương miện trên đầu avatar, dòng thắng ngắn ("Hải thắng!"), hàng xếp hạng: xu lớn bên phải + trạng thái dưới tên, người thắng hiện lá úp còn lại ×N (không lộ mặt lá — engine không công bố).
13. **Lobby**: bỏ tiêu đề "Cài đặt ván" (gộp panel như design), nhãn "Thời gian mỗi lượt", hero laptop có khung, nút Cách chơi cạnh Bắt đầu ván (laptop), hàng "còn chỗ trống" hiện cả phone.
14. **Landing laptop**: cột phải thêm tiêu đề "Vào bàn nào!" + 1 dòng phụ (design).
15. **Nút hành động phone ẩn tên nhân vật** → hiện tên nhân vật cả phone (thông tin quyết định thật; chân dung 24px khó đọc).

## Thiết kế sai → KHÔNG chép
- "Kho 41" ở bàn 4 người (thật: 50 − (2+4+7+1) = 36) — live tính đúng 50−Σ.
- Pill "Sẵn sàng/Đang chờ" ở lobby — engine không có trạng thái sẵn sàng (UI giả).
- "+ Mời thêm người hoặc thêm Bot" — Coup chưa có bot (build 04/12); hàng đứt nét giữ dạng "còn N chỗ trống".
- "Cần ít nhất 2 người sẵn sàng" — sai chữ (không có ready); giữ "Cần ít nhất 2 người để bắt đầu".
- Chữ lượt ("Lượt của bạn", "Mít đang chơi", "chờ lượt Bơ") — TurnDot + bàn phát sáng đã nói.
- "Bài của bạn · 2 lá / chỉ mình bạn thấy" — nhãn thừa (Hải Anh 2026-11-29).
- Banner "Chọn 1 hành động. Bạn có thể nói dối…" — chữ hướng dẫn bước hiển nhiên; live đã bỏ từ v58.1.
- Câu hệ quả dài trong sheet phản ứng — chip icon Sai/Đúng của live tốt hơn.
- Panel "Diễn biến" laptop — cấm; giữ chat rail + banner 1 dòng.
- Guide dạng trang cuộn (phone 1700px, laptop cắt Contessa) — giữ modal Cách chơi chuẩn hub (nút OK cố định).
- Board laptop cao 860px — nén ≤800.
- Sheet laptop lặp lại thẻ đối thủ trong sheet — bàn phía sau đã hiện; không lặp.
- Gợi ý cuối modal ("Chạm vào lá bài khác nếu muốn đổi") — bước hiển nhiên, bỏ.
- Câu giải thích dài ở modal mục tiêu — rút thành chip chi phí + ghi chú Đảo chính không chặn/thách được.

## Giữ nguyên live (tốt hơn hoặc bằng design)
TopBar + voice + chat rail, chip hệ quả Sai/Đúng, vòng đếm giờ, dải bài của tôi trong sheet phản ứng, hệ TurnDot, xu bay, ẩn phán quyết thách thức khi đang phải chọn bắt buộc, phán quyết bị loại, thống kê kết quả, nút đuổi người, nút loa ở landing, thẻ đối thủ gọn (vừa bàn 6 người ở zoom — thẻ đối thủ cao kiểu design sẽ tràn zoom).
