# Chuột Phô Mai — đối chiếu thiết kế p1 (Main/Lobby/Role/Night/Recruit/Day/Vote/Results + Desktop-*) với live, 2026-12-17

Ảnh thiết kế: `batch4-shots/design/` (8 màn phone + 8 màn desktop).
Luật giữ nguyên `games/cheese-thief/logic.ts`: 4–8 người, đêm giờ 1–6,
trộm tự động khi tới giờ của kẻ trộm, thức một mình được nhìn trộm 1 xúc
xắc, chiêu mộ đồng minh sau giờ 6 (6 người: 1, 7–8 người: 2), Fall Mouse
6–8 người thắng một mình khi nhiều phiếu nhất, bỏ phiếu bí mật không tự
bầu, hòa mà có kẻ trộm trong nhóm đầu = kẻ trộm bị bắt.

| Thành phần | Thiết kế | Live trước | Sửa |
|---|---|---|---|
| Trang chủ | Hero navy, trăng, 4 chuột sau bàn, miếng phô mai LỚN giữa bàn, form kem | Gần giống, phô mai nhỏ (56px) chìm giữa chuột | Phô mai to như thiết kế (~104px) đặt trên mặt bàn |
| Phòng chờ | Mã phòng ô chữ + Chép link, thẻ người 2 cột + ô chờ nét đứt, "Thắng n ván", thời gian thảo luận 1/2/3:00, chat preview, nút bắt đầu | Đã giống (thêm Thêm bot thật, vương miện chủ phòng, ✕ mời ra) | Giữ; thêm testid cho probe |
| Nhận vai | Thẻ vai dọc đỏ/xanh + thẻ xúc xắc, chấm sẵn sàng, "Vào đêm ngay (chủ phòng)" | Đã giống | Giữ |
| Ban đêm | Dải bí mật vai + xúc xắc, chấm giờ 1–6, thanh tiến giờ, banner phô mai còn/mất, ghế ngủ "z", thẻ thức một mình chọn người nhìn trộm | Đã giống; ghế mình thức chỉ nền vàng | Ghế thức thêm viền vàng thở + mũi tên TurnDot (chuẩn lượt tới) |
| Chiêu mộ | Thẻ kem danh sách + nút "+ Mời", đếm đã chọn 0/1 | Đã giống (đếm đúng số cần theo người: 1 hoặc 2) | Giữ |
| Ban ngày | Tiêu đề + dòng đỏ "Phô mai đã biến mất! Ai là kẻ trộm?", dải bí mật + đã nhìn trộm, hàng avatar (badge xúc xắc đã trộm), chat bong bóng + câu nhanh, nút xong-bỏ phiếu + đếm | Thiếu dòng đỏ dưới tiêu đề; còn lại giống | Thêm dòng đỏ như thiết kế (i18n daySub) |
| Bỏ phiếu | Thẻ 2 cột lớn, trạng thái đã bỏ phiếu/đang suy nghĩ, badge "Xúc xắc 4" trên người đã nhìn trộm, thẻ mình mờ "không tự bầu được" | Thẻ 3 cột (vừa bàn 8 người), tick xanh + TurnDot đã có, badge xúc xắc đã có | Giữ 3 cột (thiết kế vẽ 6 người; 2 cột ở 8 người tràn màn); thêm testid |
| Kết quả | Đầu navy "Chuột Làng thắng!" chữ lớn, thẻ kẻ trộm, hàng vai + phiếu + xúc xắc, thắng cả buổi + thành tích, chia sẻ/chơi lại | Đã giống nhưng tiêu đề phone nhỏ (18px) | Tiêu đề to hơn như thiết kế (26px phone), kiểm fit 8 người |
| Desktop | Hero trái + form phải; đêm/ban ngày chat rail phải; kết quả 2 cột | Đã giống | Giữ |

## Từ chối thiết kế

- **Panel "Diễn biến đêm qua" ở màn kết quả** (Results/Desktop-Results):
  Hải Anh bỏ panel Diễn biến ở mọi game (2026-11-29). Không dựng lại;
  dữ liệu recap vẫn trong state nhưng không render.
- **Chữ hướng dẫn dài giữa ván** ("Chạm vào người bạn nghĩ là…", dòng
  luật hòa phiếu dưới lưới bỏ phiếu, "Những người khác vẫn đang ngủ…"):
  hiệu ứng thay chữ — trạng thái đã hiện bằng tick/màu/đếm phiếu; luật
  nằm trong Cách chơi.
- **Thẻ bỏ phiếu 2 cột**: thiết kế vẽ bàn 6 người; live bàn 8 người,
  2 cột = 4 hàng thẻ lớn tràn một màn hình. Giữ 3 cột.
- Badge "Xúc xắc 4" chỉ hiện cho người đã nhìn trộm (privateState) —
  không hiện công khai như ảnh mẫu có thể hiểu nhầm.

## Ghi chú luật / số liệu

- Thiết kế đúng: 4–8 người, giờ 1–6, chiêu mộ 1 đồng minh ở bàn 6
  người (live: 7–8 người chiêu mộ 2 — thiết kế không vẽ trường hợp này,
  đếm "đã chọn x/y" lấy từ engine), hòa gồm kẻ trộm = bắt được.
- Không UI giả: Thêm bot, mời ra, thời gian thảo luận đều có engine thật.

## Verify 2026-12-17 (đợt 4)
- tsc -b sạch, npm run build pass. Logic 32/32, bots 19/19.
- Probe Chromium thật (broker aedes local, dist 4173): 29/29 — fit phone/laptop/800×600/zoom125% ở bàn 8 người mọi pha (roleReveal→night→recruit→day→voting→results), ván solo trọn tới kết quả, không panel Diễn biến, phụ đề ngày đúng thiết kế.
- Toàn bộ 53 suite tests/ xanh (14 suite đầu fail do compile sai header, compile lại đúng header thì xanh hết; saboteur.bots cần timeout dài hơn 180s).
- Chưa kiểm chứng: broker công cộng/máy thật của Hải Anh; deepest element ở results laptop vượt vh do confetti tuyệt đối (bottom nội dung vẫn trong màn hình, ảnh mắt thường ổn).
