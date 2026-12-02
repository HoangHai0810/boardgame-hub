# Audit Ma Sói — đợt thiết kế lại 2026-12-02

Board: 9 (Home/Lobby/Role/Roles/Night/Witch/Day/Vote/Results) × phone+laptop.
Render: `renders-masoi/`. Live baseline: probe `probe-masoi-design.mjs` (12 người thật, aedes local).

## Lỗi/thiếu thật của live → sửa
1. **Thợ săn người thật không bắn được**: nhánh `amDead` (xem ván) render trước nhánh thợ săn trong màn đêm; thợ săn vừa chết nên luôn rơi vào màn xem ván, không thấy lưới bắn. Chỉ bot bắn được. → Đưa nhánh thợ săn lên trước `amDead`.
2. **Chưa có InviteJoinPanel** cho `?room=CODE` → gắn (mẫu Mèo Nổ/Love Letter).
3. **Tràn màn zoom 125% (312×675) ở bàn 12**: lobby deep=803/675, ngày 695/675, bỏ phiếu 730/675 → nén theo chiều cao ngắn (avatar nhỏ lại, bỏ dòng chữ thừa, nút gọn).
4. **Đồng bọn sói khó nhận diện trong lưới chọn đêm** khi sói có avatar tùy chọn (chỉ phân biệt bằng avatar fallback) → thêm thẻ "Sói" đỏ dưới tên đồng bọn (chỉ sói thấy, từ priv.wolfTeam).
5. Thẻ bỏ phiếu cao thừa (avatar 30 nhưng thẻ ~95px) → gọn lại, vẫn giữ tích xanh đã-bỏ-phiếu.

## Thiết kế sai → KHÔNG chép
- **Ngày: thẻ người chết ghi vai + cách chết** ("Lan · Dân làng bị sói ăn thịt", "Cải · Tiên tri bị hạ độc") — vi phạm quy tắc Hải Anh 2026-11-25 (sáng chỉ liệt kê tên). Giữ live: chỉ tên.
- **Bỏ phiếu: "Người bị loại sẽ lộ vai trước cả làng"** — sai: publicState xóa vai của người bị loại, vai chỉ lộ ở kết quả. Hai hộp chữ luật trên/dưới màn bỏ phiếu cũng là chữ thừa → không chép.
- **Bỏ phiếu: thẻ không có tích xanh** — live có tích xanh + TurnDot (yêu cầu 2026-11-25). Giữ live.
- **Đêm laptop: nút "Chốt lựa chọn"** — live chạm là chốt từ v58, thêm nút là thêm chạm. Giữ live.
- **Đêm: nhãn "Dân làng" trên thẻ người đã chết** trong lưới chọn — lộ vai trước kết quả. Không chép (chỉ thẻ "Sói" cho đồng bọn, thông tin sói đã biết).
- **Đêm phone: dòng nhắc "Quá giờ mà chưa chọn…"** — chữ giải thích; hết giờ engine tự xử lý. Bỏ.
- **Thẻ vai: dải tên lật ngược ở đáy thẻ** — đúng lỗi đã sửa 2026-12-01. Đáy thẻ giữ sạch.
- **Roles: trang cuộn riêng có nút Quay lại** — live đã có bộ vai trong modal Cách chơi kèm số lượng theo bàn; trang cuộn dài trái nguyên tắc một màn hình. Giữ modal.
- **Home laptop: tiêu đề "Vào bàn nào!" + dòng phụ** — live đã chủ động bỏ (D1). Không chép lại.
- **Lobby: thiếu nút Thêm bot + cài đặt vai** — giữ tính năng live.
- **Results phone của thiết kế tự tràn** ở 8 người (nút dưới fold) — giữ bố cục live đã vừa 12 người.

## Áp dụng từ thiết kế
- Chip vai ở lobby: đĩa glyph SVG theo vai (RoleGlyph) + tên ×số (thiết kế Lobby).
- Vương miện chủ phòng trên thẻ lobby thay dòng chữ "Chủ phòng"; nút đuổi thành ✕ góc thẻ (gọn, đủ chạm).
- Dòng vai ở kết quả kèm glyph vai.
- Nút cứu của phù thủy thêm icon tim; nhãn thuốc độc kèm glyph bình.
- Nút "Đã xem vai" thêm icon tích.
- Đêm laptop: tab bước + đồng hồ cùng hàng với tiêu đề (thiết kế Night laptop).
- Landing: nhãn tên viết hoa giãn chữ, icon trăng trên nút Tạo phòng, mã phòng giãn chữ.

## Số liệu thiết kế đối chiếu
- Lobby 8 người: Sói ×2, Tiên tri ×1, Bảo vệ ×1, Phù thủy ×1, Dân ×3 — khớp roleTable(8). Thảo luận 1:00/2:00/3:00 khớp live.
- Đêm: thứ tự tab Sói → Tiên tri → Bảo vệ → Phù thủy khớp live. Phù thủy 1 cứu + 1 độc khớp.
- Ngày: hòa phiếu không ai bị loại (đúng), nhưng lộ vai/cách chết (sai, xem trên).
