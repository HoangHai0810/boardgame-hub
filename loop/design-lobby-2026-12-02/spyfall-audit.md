# Audit thiết kế Gián Điệp (SP-*, 2026-12-02) vs live

Render: `renders-spyfall/` (16 ảnh). Live baseline: `live-spyfall/` (probe-sp-design.mjs, 8 người, 3 khổ).
Baseline live: phone 390×844 + laptop 1280×800 vừa một màn hình mọi màn; **zoom 312×675 tràn ở cả 7 màn** (lobby 750, reveal 801, questioning 769/819, vote 782, roundEnd 882, results 790 — nút chính nằm dưới màn hình).

## Thiết kế SAI → không chép
1. **Danh sách địa điểm bịa**: board ghi Tàu ngầm, Ngân hàng, Trạm vũ trụ; thiếu Ga tàu, Văn phòng, Phòng tập gym. Giữ 12 địa điểm chính thức đang chạy.
2. **SP-Vote sai luồng luật**: board là bỏ phiếu đếm phiếu công khai (Mít 1 phiếu, Bơ 3 phiếu…) + nút "Chốt phiếu/Hủy". Luật chính thức: một người tố cáo một người, còn lại bỏ phiếu kín Đúng/Không, nhất trí mới kết tội. Giữ luồng live; chỉ lấy trình bày (sheet trên laptop, pill giờ đỏ khi sắp hết).
3. **SP-Results sai điểm**: mọi người làng +2. Luật: người tố cáo đúng +2, người làng còn lại +1. Giữ dòng lý do của live.
4. **SP-Round phone thiếu ô người chơi** (không có chỗ chọn người để hỏi) — board laptop có. Giữ ô người chơi (tương tác cốt lõi).
5. **SP-Spy laptop lộ bí mật**: panel trái in to "Bạn là gián điệp" — người ngồi cạnh nhìn thấy. Panel hero giữ trung tính cho cả hai vai.
6. **Pill "Sẵn sàng/Đang chờ" ở lobby**: engine không có trạng thái sẵn sàng trong phòng chờ → UI giả, bỏ.
7. **Lobby board thiếu điều khiển của chủ phòng** (phút/vòng/toggle/thêm bot) → giữ điều khiển live.
8. Board tràn: SP-Results phone h=1000, SP-SpyRound laptop h=860 → nén khi áp dụng.
9. Câu giải thích luật giữa ván trong thanh hỏi gần nhất ("Bơ trả lời xong thì được hỏi người kế tiếp") → bỏ, TurnDot đã nói.
10. Nhãn chữ "ĐANG HỎI/ĐANG ĐƯỢC HỎI" trên ô → live v60 đã thay bằng TurnDot + mũi tên (hiệu ứng thay chữ), giữ live.
11. Dòng "Đừng cho ai thấy màn hình" → v60 đã bỏ có chủ đích (mặt sau thẻ có icon mắt), giữ bỏ.
12. Lưới gián điệp "chạm để gạch": live chạm = chọn ứng viên đoán (nút Đoán xác nhận ở sheet) — giữ ngữ nghĩa live, đổi tiêu đề lưới theo vai.

## Lỗi/thiếu thật của live → sửa
1. **Zoom 125% tràn mọi màn** (số liệu trên) → biến thể nén `max-height:700px` cho lobby/reveal/questioning/vote/roundEnd/results/landing.
2. Zoom lobby: nhãn "Thời gian mỗi vòngSố vòng chơi" dính nhau, chữ pill bị cắt ("12 phú…") → xếp dọc 2 nhóm pill ở khổ hẹp, ẩn hàng chip tóm tắt khi zoom.
3. Ảnh hero kết vòng bị cắt mũ (h-104 object-cover giữa) → cao hơn + object-top.
4. Màn hỏi đáp thừa ~180px trống ở đáy (phone + laptop) → ghim hàng nút hành động xuống đáy (mt-auto), ô người chơi laptop to hơn.
5. Thanh bí mật: "Phòng tập gym · Huấn luyện viên" xuống 2 dòng làm thanh phình → thanh 2 dòng kiểu design (ảnh thu nhỏ + tên truncate + dòng gợi ý "Chạm giữ để ẩn thẻ" + icon mắt).
6. Kết vòng zoom: "(Bạn)" vỡ giữa chữ ("(Bạ n)") → truncate ở chiều cao ngắn.
7. **Chưa có InviteJoinPanel** cho `?room=CODE` (link mời + ô mã phòng ở sảnh đều rơi vào landing thường) → gắn panel dùng chung.
8. Lưới địa điểm không có tiêu đề mục → thêm eyebrow "ĐỊA ĐIỂM CÓ THỂ · CHẠM ĐỂ GẠCH/CHỌN".
9. Bỏ phiếu laptop chiếm toàn màn → sheet giữa màn trên nền mờ (design).
10. Pill đồng hồ không đổi màu khi sắp hết giờ → đỏ khi ≤10s.
11. Thẻ vai: tiêu đề giữa "ĐỊA ĐIỂM · Vòng 2/5" → tách 2 đầu (eyebrow trái, vòng phải) theo design; tiêu đề màn "Thẻ của bạn" → "Thẻ bí mật của bạn".
12. Panel trái laptop màn nhận vai: tip theo vai (dấu hiệu lộ vai nhỏ) → panel hero trung tính (ảnh + eyebrow + tiêu đề + dòng trung tính), tip chuyển xuống dưới thẻ.
13. Hàng gián điệp kết vòng: chữ "Gián điệp" + điểm "—" → pill đỏ "Gián điệp" + số 0 (design).
14. Kết vòng laptop hàng 2 cột chật → 1 cột trên laptop (design), phone giữ 2 cột cho vừa màn.
15. Lobby thiếu dòng phụ dưới "Phòng chờ" → thêm "Ai là Gián Điệp? · 3–8 người"; nút Bắt đầu tách thành khối riêng dưới thẻ cài đặt.
16. Landing laptop thiếu tiêu đề form → "Vào bàn nào!" (bỏ dòng giải thích của design); ô mã phòng giãn chữ.
17. Rail "Câu hỏi gần đây": đổi sang bullet + trích câu hỏi (design).
18. Kết quả chung cuộc: thêm huy chương avatar người thắng (màn kết quả sinh động); nén zoom.

## Giữ nguyên live (tốt hơn design)
Thẻ lật úp/mở 5s (riêng tư), chạm-giữ ẩn thẻ, cung hỏi, TurnDot, gõ câu hỏi, trạng thái từng người bỏ phiếu, dòng lý do điểm đúng luật, lưới lobby 2 cột, điều khiển cài đặt, rail chat, TopBar, dòng nameFirst/landingFoot (nhất quán Coup/Sushi Go! sau redesign).
