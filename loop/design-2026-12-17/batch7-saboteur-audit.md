# Saboteur — đối chiếu thiết kế p1 (SB-* + Desktop-SB-*) với live, 2026-12-18 (đợt 7)

Ảnh thiết kế: `batch7-shots/design/` (13 màn phone + 13 màn desktop).
Ảnh live sau sửa: `batch7-shots/live/` hậu tố `-new`.
Luật giữ nguyên `games/saboteur/logic.ts` (không sửa, không thấy lỗi luật
thật): AMIGO, **3–10 người, 3 vòng**, bộ vai = số người + 1, bộ bài
**67 = 40 đường + 27 hành động**, vàng **28 = 16×1, 8×2, 4×3**, lưới
9×5, đích (8,2), (8,0), (8,−2) chỉ lật khi đường mở tới, thợ mỏ thắng
chia vàng bốc úp ngược chiều kim đồng hồ từ người tìm thấy, xem bản đồ
riêng tư, đá rơi phá mọi đường trừ điểm đầu/đích, không tự phá dụng cụ
của mình, timer lobby **45/60/90/Tự do mặc định 60s**, bot tối đa 9,
solo được.
Live trước đợt này đã qua redesign theo chính bộ thiết kế này (v59) nên
bố cục phần lớn đã đúng; đợt này sửa các chỗ lệch đo được bằng probe
baseline 42/55: tràn zoom 125% phone ở landing (725>675), lobby 10
người (678>675) và màn đặt lá (758>675), tràn ngang 800×600 ở bàn 10
người (scrollWidth 809), Cách chơi cuộn trong, hero laptop lộ vai Kẻ
phá hoại, nhãn "Bài trên tay · N lá" thừa, lá trên tay bị làm xám khi
chưa tới lượt, tên chip bị cắt cụt ở bàn đông, nhãn lá sửa 2 dụng cụ
bị cắt ("Sửa Đèn/"), đường hầm vẽ mảnh hơn thiết kế, pill flash kết quả
xem bản đồ chặn chạm ô trên cùng của mỏ trong 4 giây (probe bắt được
khi bấm ô hợp lệ bị pill che — thêm pointer-events-none).

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone | Kicker "ĐÀO VÀNG · 3–10 NGƯỜI", tên, quạt 5 lá (Phá cuốc/Sửa đèn), Tạo phòng mới, mã/Vào phòng, link cách chơi | Đã giống; zoom 125% phone tràn 725>675 (ngưỡng nén 650px không bắt được chiều cao 675) | Ngưỡng nén màn thấp 650→700px toàn game → vừa; đường hầm trên lá quạt vẽ dày như thiết kế |
| Home desktop | Hero trái (quạt lá + cuốc), form phải "Xuống hầm nào!", chân "3–10 người ~30 phút 3 vòng", canvas trắng đáy | Đã giống 2 cột; không trắng đáy | Giữ; từ chối trắng đáy (dưới) |
| Lobby phone | Mã phòng + Chép link, hàng người + "Chủ phòng", pill thời gian 45/60/90/Tự do, "Chia bài, bắt đầu!" + "Cần ít nhất 3 người" | Mã + Chép link, panel Người chơi 2 cột khi >6, Thêm bot/Đuổi/Rời phòng, Luật chơi + pill đúng mặc định 60s; 10 người zoom phone tràn 678>675; dòng "Còn nhận thêm N người" trùng số đếm | Ngưỡng 700px + bỏ dòng trùng → vừa cả 5 viewport; giữ Thêm bot/Đuổi/Rời phòng vì engine có thật |
| Lobby desktop | Panel trái kicker + tên + mỏ mẫu 9×5 (thang, đường, đá, 3 đích ?), phải mã + người + thời gian + Chia bài/Cách chơi | Đã giống (LobbyMineArt) | Giữ |
| Role / Role-Sab phone | Thẻ bí mật vàng/đỏ, mèo đội mũ thợ mỏ/mũ đen, 3 dụng cụ, pill mục tiêu, "Đã xem, bắt đầu đào" | Đã giống | Giữ |
| Role desktop | Hero trái: thợ mỏ "Xem vai của bạn" trung tính, **Kẻ phá hoại "Bạn là Kẻ phá hoại" chữ lớn** | Live chép cả hero lộ thân phận | Hero trung tính giống hệt cho cả 2 vai; chỉ thẻ bí mật cột phải khác — từ chối hero lộ vai (dưới) |
| Table phone | "Vòng 1/3", Bộ rút, timer, pill vai, chip người khác (avatar + dụng cụ + số lá), mỏ 9×5 đích "?", banner "Lượt của bạn!", quạt lá, nút Bỏ lá/Đặt lá | Header + pill vai/vàng + chip đủ 10 người (viền vàng thở + mũi tên ở lượt tới, badge số lá, dụng cụ hỏng đỏ), mỏ, banner, quạt; **nhãn "Bài trên tay · 4 lá" thừa**, **lá xám khi chưa tới lượt**, tên "Hải… (Bạn)" cắt, 800×600 tràn ngang 809 (chip cuối) | Bỏ nhãn+đếm lá; lá không xám nữa; chip đông bỏ tiền tố "Bot", dòng đếm gọn "×vàng · N lá"; chip giữ layout xếp dọc tới 900px → hết tràn ngang; nút hành động chỉ hiện khi đã chọn lá (ít chạm hơn nút Đặt lá cố định) |
| Table desktop | Bàn trái (chip + mỏ + banner), rail phải "Bài trên tay" + pill vai + lưới lá + Xoay/Bỏ/Đặt, dòng gợi ý "Chạm lá, rồi chạm ô sáng" | Bàn trái + rail lá phải; tên chip cắt "Bot B…", "H (Bạn)" | Bỏ tiền tố Bot ở chip đông → tên đọc được; bỏ nhãn "Bài trên tay · N lá" cả rail; giữ gợi ý bằng hiệu ứng ô sáng + pill số chỗ, không thêm dòng chữ |
| Place | Màn riêng: mỏ ô sáng "+", lá lớn + Xoay, pill "2 chỗ đặt được", Huỷ/Đặt vào đây | Inline trên bàn: ô hợp lệ sáng nhấp nháy "+", pill đếm chỗ, Xoay/Bỏ lá/Huỷ cạnh quạt, chạm ô là đặt luôn; zoom phone tràn 758>675 | Giữ inline (ít chạm hơn màn riêng + nút xác nhận); ngưỡng 700px nén mỏ/banner, thanh chọn lá ở màn hẹp chỉ tên lá + pill → vừa; từ chối màn riêng (dưới) |
| Break | Màn riêng: lá Phá đèn lớn, danh sách người (đã hỏng mờ), Huỷ/"Phá đèn của Bơ" | Inline: chọn lá → chip đích sáng viền, mình + người đã hỏng dụng cụ đó mờ/khóa, chạm chip là phá luôn | Giữ inline ít chạm; từ chối màn riêng + nút xác nhận (dưới). Không tự phá được (chip mình khóa, mờ nhất) |
| Map | Màn riêng: mỏ đích sáng, lá Bản đồ, kết quả "Lá giữa có vàng · Chỉ mình bạn thấy", "Xong, úp lại" | Inline: chọn lá → 3 đích úp sáng, chạm đích xem lén, pill kết quả riêng tư ở lại trên đích tới hết vòng + flash | Giữ inline; kết quả chỉ máy người xem thấy (private state), người khác chỉ thấy đích vẫn "?" |
| Reveal | Mỏ đích vàng sáng, lá vàng lớn phát sáng, "Thợ mỏ tìm thấy vàng!", Chia vàng | Overlay khoảnh khắc vàng: lá vàng lớn + hạt vàng nảy + dòng vòng + "Chia vàng" | Giữ |
| GoldPick | Hàng avatar thứ tự bốc có mũi tên, lá vàng úp lưới, timer, "Vàng giữ bí mật đến hết game", chọn rồi "Lấy lá này" | Modal: thứ tự bốc avatar + tick xanh người đã bốc + viền người đang bốc, lá úp chạm là lấy luôn, timer | Giữ chạm-là-lấy (ít chạm); lá úp không lộ giá trị trong DOM; từ chối bước chọn + xác nhận |
| RoundEnd phone/desktop | Banner phe thắng vòng, hàng người pill vai + lá vàng/"—", nút Vòng 2, "Chỉ chủ phòng bắt đầu vòng mới" | Banner mèo theo phe thắng, lưới vai 2 cột khi >6, pill vai, số lá vàng nhận + hạt vàng của mình, nút vòng tiếp cho host | Giữ (số lá vàng là thông tin công khai đúng luật; hạt của mình riêng tư) |
| Results phone/desktop | Vương miện, "Hải thắng!" + "Nhiều hạt vàng nhất", xếp hạng số hạt, Chơi ván nữa/Về phòng chờ | Đã giống + confetti + khối "Số ván thắng cả buổi" | Giữ khối ván thắng (dữ liệu thật của engine, thiết kế bỏ nhưng không sai) |
| Guide phone/desktop | Hai vai, Lá đường (40), Lá hành động (27), Vàng (28) 16/8/4, chia vàng — **cuộn dài**, desktop hero trái "Hai vai, một mỏ vàng"; chữ chia phá hoại thiếu mức 4 người | Modal cuộn trong (max-h 85vh overflow-auto), nội dung đủ + mức phá hoại đúng 4/3/2 hạt | Pager 3 trang không cuộn (2 trang đo tràn ~200px ở 312×675): trang 1 hai vai + lá đường, trang 2 lá hành động, trang 3 vàng + luật nhanh, chấm trang + Tiếp/Quay lại/Đã hiểu; giữ số đúng, từ chối cuộn + chữ thiếu (dưới) |

## Từ chối thiết kế

- **Hero desktop lộ thân phận** (Desktop-SB-Role-Sab "Bạn là Kẻ phá
  hoại" + eyebrow "KẺ PHÁ HOẠI"): ai liếc màn hình cũng biết vai. Hero
  laptop trung tính giống hệt cho thợ mỏ và kẻ phá hoại, chỉ thẻ bí mật
  khác — cùng nguyên tắc đợt 6 Resistance.
- **Màn riêng Place/Break/Map + nút xác nhận** ("Đặt vào đây", "Phá đèn
  của Bơ", "Lấy lá này"): thêm chạm và thêm màn; live inline trên bàn
  (ô/chip/đích sáng lên, chạm là làm) đúng nguyên tắc hiệu ứng thay chữ,
  ít chạm. Pill "N chỗ đặt được" của thiết kế được giữ.
- **Cách chơi cuộn dài** (phone + desktop đều cắt giữa nội dung): pager
  3 trang vừa một màn hình, không cuộn trong (2 trang tràn đo được).
- **Chữ chia vàng phá hoại trong Guide** ("chia đủ 4 hạt (1 người) hoặc
  3 hạt mỗi người") thiếu mức 4 kẻ phá hoại = 2 hạt/người: live ghi đủ
  1 người 4 hạt, 2–3 người 3 hạt, 4 người 2 hạt theo AMIGO/engine.
- **Canvas desktop trắng đáy** (mọi màn Desktop-SB-*): lỗi fit của bản
  thiết kế, không chép.
- **Chip bàn chỉ vẽ người khác** (4 chip mẫu) và số lá mẫu: live hiện đủ
  10 người gồm mình (cần thấy dụng cụ hỏng của mình + lượt tới), số lá/
  vàng tính theo ván thật.
- Timer GoldPick mẫu 18s: live dùng đồng hồ bốc vàng của engine, không
  chép số mẫu.

## Ghi chú luật / bí mật

- Không UI giả: Thêm bot/Bỏ bot/Đuổi, pill thời gian 45/60/90/Tự do,
  chép link, chat/voice, Xoay/Bỏ lá, xem bản đồ, bốc vàng đều có engine
  thật. Reaction emoji trong chat là nội dung chat của platform chung,
  glyph game là SVG.
- Bí mật: DOM bàn chỉ có pill vai của chính mình (`my-role` đúng 1),
  chip người khác không chứa chữ vai; 3 đích úp chỉ hiện "?"; kết quả
  xem bản đồ chỉ ở private state của người xem (pill riêng tư); lá vàng
  úp không có giá trị trong DOM/aria; hạt vàng của người khác không hiện
  tới kết quả (chỉ số lá vàng công khai).

## Verify 2026-12-18 (đợt 7)

- `tsc -b` (client) sạch; `npm run build` pass.
- Logic 28/28, bots 16/16 (esbuild logic+bots --bundle rồi node tests,
  xoá .mjs sinh ra sau khi chạy).
- Probe Chromium thật `~/workspace/ct-harness/check/batch7-saboteur-probe.mjs`
  (serve `client/dist` 4173, broker aedes local cổng 9077): **72/72 PASS**
  trên build cuối (baseline trước sửa 42/55; các lần giữa còn tràn guide
  trang 2 ở 800×600 và pill peek chặn chạm — đã sửa hết như trên).
  - Fit 5 viewport (390×844, 1440×900, 800×600, 312×675, 1152×720) cho
    landing, guide 3 trang (modal, không cuộn trong), lobby 10 người,
    role reveal, table/place 10 người, gold reveal, roundEnd/results
    10 người — đo đáy container + phần tử sâu nhất (trừ overlay fixed)
    + không tràn ngang.
  - Ván solo 1 người + 9 bot trọn 3 vòng tới kết quả bằng click thật:
    đặt lá đường vào ô hợp lệ (pill đếm chỗ), phá dụng cụ (chip mình
    khóa/mờ), xem bản đồ lén đích thật, thợ mỏ tìm thấy vàng → chia
    vàng bốc lá úp (thứ tự 7 thợ mỏ), hết vòng lộ vai, kết quả hòa
    cùng thắng; vai Kẻ phá hoại ở vòng 2 kiểm hero laptop trung tính.
  - Không lộ bí mật: đúng 1 pill vai của mình, chip người khác không
    chữ vai, 3 đích úp chỉ "?", lá vàng úp không giá trị trong DOM,
    không chữ Diễn biến ở mọi màn đã đo.
- Ảnh live đã xem bằng mắt cạnh thiết kế: Home/Lobby/Table/Place/Break/
  Map/Reveal/GoldPick/RoundEnd/Results/Guide/Role (phone + desktop) và
  Desktop Role-Sab trong `batch7-shots/live/`.
- Chưa kiểm chứng: broker công cộng/máy thật của Hải Anh; voice thật
  (chỉ thấy nút loa/mic); màn mời qua link dùng InviteJoinPanel chung
  (không chụp riêng); EN chỉ kiểm qua chuỗi i18n, không chụp; ván nhiều
  người thật (probe solo bot — đường mạng/host migration phủ bởi test
  bots/hostEngine sẵn có).
