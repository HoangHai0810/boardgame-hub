# Poker Gián — đối chiếu thiết kế p1 (PG-* + Desktop-PG-*) với live, 2026-12-18 (đợt 7)

Ảnh thiết kế: `batch7-shots/design/` (17 màn phone + 17 màn desktop).
Ảnh live sau sửa: `batch7-shots/live/` hậu tố `-new`.
Luật giữ nguyên `games/cockroach-poker/logic.ts` + `bots.ts` (không sửa,
không thấy lỗi luật thật): Kakerlakenpoker (Jacques Zeimet, Drei Magier
2004), **2–6 người, 64 lá 8 loài × 8** (Gián, Dơi, Ruồi, Cóc, Chuột,
Bọ cạp, Nhện, Bọ xít); chia hết, tay lệch nhau là bình thường; **2 người
bỏ 10 lá úp không xem, chia 27 mỗi người**; chuyền 1 lá úp kèm tuyên bố
loài thật hoặc dối; người nhận phán Đúng/Sai **trước khi xem**, hoặc xem
lén rồi chuyền cho người chưa thấy lá kèm tuyên bố mới; phán đúng → lá
ngửa về người chuyền cuối, phán sai → người nhận giữ ngửa; người cuối
chưa thấy bắt buộc phán; người nhận lá bắt đầu vòng sau; thua ngay khi
ngửa **4 lá cùng loài**, hoặc tới lượt mình bắt đầu mà hết bài trên tay
(đánh lá cuối không thua ngay); 1 lá mỗi loài **không** thua (luật
Royal). Bot tối đa 5, solo được, giữ hành vi chống ping-pong
2026-12-09. Timer lobby 30/60/90/Tự do, mặc định Tự do.
Live trước đợt này là bản xanh rêu trầm, dải chip lá ngửa cuộn ngang +
thẻ giữa bàn + panel tay riêng + panel hành động + dải avatar dưới
(trùng thông tin 3 chỗ), art cùng màu nền lá nên mờ; probe baseline
**52/71**: tràn landing 800×600 + zoom phone, Cách chơi cuộn trong,
lobby/decide/pass/offer/offer-claim tràn zoom phone (offer-claim cả
800×600), kết quả tràn **mọi** viewport (recap 17 hàng cuộn trong, đáy
1123>844 phone, tràn ngang zoom), banner reveal chỉ là pill chữ. Đợt
này áp bố cục + bảng màu thiết kế (xanh lá sẫm, lá loài màu sáng art
kem có tên, hàng người chơi full-width, panel hành động chứa mọi quyết
định).

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone | Kicker "NÓI DỐI · 2–6 NGƯỜI", Poker Gián, "Chuyền lá úp, nói thật hay nói dối. Đủ 4 con giống nhau là thua!", 3 lá Dơi–Gián–Nhện có tên, TÊN CỦA BẠN, Tạo phòng mới, HOẶC VÀO PHÒNG, mã/Vào phòng, chân "2–6 người · ~15 phút · Chơi được với bot" | Kicker "BLUFF THUẦN TÚY", phụ đề dài 3 dòng, quạt 4 lá + chip "ĐÂY LÀ GIÁN!", chân ~20 phút, tràn 800×600 + zoom | Kicker/phụ đề/chân theo thiết kế, 3 lá lớn có tên đúng thiết kế, 2 cột từ md, nén màn thấp → vừa 5 viewport; giữ nút âm thanh/VI-EN/Cách chơi của platform |
| Home desktop | Hero trái (kicker, tên lớn, 3 lá lớn), form phải "Vào cuộc nào!", chân 2–6/~15 phút/Có bot, canvas trắng đáy | 2 cột tương tự, lá nhỏ + chip tuyên bố | Lá hero lớn 104–122px có tên, giữ form; từ chối trắng đáy (dưới) |
| Lobby phone | Phòng chờ/Poker Gián · 2–6 người, thẻ mã navy viền vàng + Chép link, "NGƯỜI CHƠI · 5/6" + Thêm bot pill viền vàng, hàng người (avatar, tên, BOT, vương miện, ×), Cài đặt ván + pill 30/60/90/Tự do, Bắt đầu ván vàng tách dưới, dòng 64 lá dưới nút | Thẻ mã xanh, panel người chơi + dòng gợi ý solo, nút bắt đầu trong panel cài đặt, tràn zoom 718>675 | Thẻ mã navy, hàng rời panel, Thêm bot pill viền vàng, bắt đầu tách dưới cài đặt + dòng 64 lá dưới nút, bỏ dòng gợi ý solo thừa, nén zoom → vừa |
| Lobby desktop / Solo | Panel hero trái (ĐANG CHỜ BẠN BÈ, Poker Gián, 3 lá, thẻ mã), phải Phòng chờ · n/6 + hàng + cài đặt + Bắt đầu | Hero trái tương tự, lá nhỏ | Hero lá lớn có tên + thẻ mã navy; Lobby-Solo (1+2 bot) cùng bố cục, chụp riêng |
| Hàng người chơi (mọi màn bàn) | Hàng full-width: avatar, tên · N lá, chip lá ngửa màu loài ×n (hoặc "chưa có lá ngửa"), BOT pill, trạng thái phải (lượt bạn/chuyền cho bạn/đang chuyền…/đang quyết…), nguy hiểm viền đỏ + "3 lá cùng loại!" | Chip lá ngửa cuộn ngang trên cùng + dải avatar dưới (phone) / rail phải (desktop), trạng thái chỉ chấm lượt | Hàng full-width đúng thiết kế, lượt tới viền vàng thở + mũi tên ▶ + chữ trạng thái, đã thấy lá tick xanh + "đã thấy", nguy hiểm viền đỏ + chữ đỏ, tên bot bỏ tiền tố "Bot" + pill BOT |
| Header bàn | "Lá 7 · Chuyền lá/Quyết định/Phải đoán/Chờ đoán/Chờ chuyền" + "Đủ 4 lá ngửa cùng loại là thua" | Tiêu đề hành động + "Lá N · X nói: Y" (N đếm từ 0) | Header theo thiết kế, số lá = vòng đang chơi (rounds+1), tuyên bố nằm trong panel |
| Offer (3 bước) | Panel "Chuyền lá đi" + Bước 1/3 + cọc bài trên tay (tên ×n); "Chuyền cho ai?" + lá đã chọn + avatar người nhận; "Nói đó là con gì?" + lưới 8 ô tối + nút "Chuyền lá" | Panel tay riêng (mờ khi không phải lượt) + panel chọn chồng nhau, chạm tuyên bố là gửi | Panel chứa cả 3 bước tuần tự đúng thiết kế (cọc bài to có tên ×n, avatar người nhận, lưới 8 loài), chạm lá đã chọn/người nhận để quay lại bước trước; **từ chối nút "Chuyền lá" xác nhận** (dưới) |
| Offer-Wait | Hàng người chuyền viền vàng "đang chuyền…", panel "Gấu đang chuyền lá…" + câu phụ | Panel chờ 1 dòng + tay mờ + dải avatar | Panel chờ theo thiết kế, trạng thái trên hàng |
| Decide | Panel "Đoán hay chuyền?", bong bóng lá úp + "Gấu chuyền cho bạn / nói: Dơi", câu nhắc, Đúng vàng/Sai tối, "Xem lá rồi chuyền" full-width | Đúng xanh/Sai đỏ/Xem xếp ngang 3 nút, thẻ giữa bàn riêng | Panel đúng thiết kế (Đúng vàng, Sai tối, Xem full-width dưới) |
| Must | Tiêu đề đỏ "Bạn là người cuối chưa thấy lá — phải đoán!", bong bóng tuyên bố, chỉ Đúng/Sai | Câu đỏ nhỏ trên 2 nút | Tiêu đề đỏ theo thiết kế, không nút Xem (engine chặn), chụp ở ván 2 người (luôn phải đoán) |
| Decide-Wait | Hàng người quyết "đang quyết…", panel "Mít đang quyết…" + "Gấu chuyền cho Mít nói: Dơi" + câu phụ | Panel chờ 1 dòng | Panel chờ + bong bóng tuyên bố theo thiết kế |
| Pass | Lá đã xem lén to có tên + "CHỈ MÌNH BẠN THẤY" + "Gấu nói: Dơi", avatar mọi người (đã thấy mờ + nhãn), lưới 8 loài, nút "Chuyền lá" | Thẻ giữa bàn + chữ "Chỉ mình bạn thấy: X", chỉ hiện người chưa thấy, chạm tuyên bố là gửi | Lá lén + nhãn theo thiết kế, hiện cả người đã thấy (mờ, không chạm được) như thiết kế, chọn người rồi lưới loài hiện ra, chạm loài là gửi (từ chối nút xác nhận) |
| Pass-Wait | Panel "Mít đang chuyền tiếp…" + "Lá này đã qua tay Gấu và Mít. Còn Hải và Sóc chưa thấy." | Panel chờ 1 dòng | Panel chờ + câu chuỗi chuyền theo thiết kế (tính từ seenBy/unseen thật) |
| Reveal Right/Wrong | Thẻ khoảnh khắc giữa màn: ĐOÁN ĐÚNG xanh/ĐOÁN SAI đỏ, lá thật có tên + tick/×, "Lá thật là Dơi", "Bạn đoán Đúng — Gấu đã nói thật", "Gấu nhận lá phạt (đặt ngửa trước mặt)", nút "Lá tiếp theo" | Pill banner chữ + thẻ giữa bàn 3,6 giây | Thẻ khoảnh khắc đúng thiết kế (câu phán theo người phán thật, không chỉ góc nhìn mình), tự tắt 2,4 giây, không chặn chạm; **từ chối nút "Lá tiếp theo"** (dưới) |
| Results / Results-Empty | Thẻ NGƯỜI THUA đỏ nâu (avatar, "Gấu thua!", "Đủ 4 con Dơi trước mặt!", 4 lá Dơi), pill xanh "Những người còn lại cùng thắng!", TỪNG LÁ ĐÃ XỬ LÝ hàng "Hải→Gấu / Nói: Dơi · Lá thật: Dơi · Gấu nhận / Đoán đúng", Chơi ván tiếp/Về phòng chờ ngang; hết bài: "Hết bài khi phải bắt đầu lượt! Tay không còn lá nào" | Thẻ thua + chip người thắng + panel lá ngửa từng người + dải avatar + recap cuộn trong (tràn mọi viewport) | Thẻ thua + 4 lá (hoặc dòng hết bài) + pill thắng kèm chip tên người thắng, recap 4 lá cuối + dòng "+ N lá trước đó" (màn thấp hiện 3), nút ngang; bỏ panel lá ngửa trùng + dải avatar |
| Guide phone/desktop | Cách chơi cuộn dài: 8 loại bài (lưới lá có tên), bộ bài 64 lá, Mỗi lượt 3 bước, Thắng thua, Mẹo bluff (cắt cụt) | Modal cuộn trong, đủ luật nhưng không có lưới 8 loài | Pager 3 trang không cuộn: trang 1 lưới 8 loài + bộ bài + bước 1, trang 2 bước 2–3, trang 3 thắng thua + mẹo; chấm trang + Quay lại/Xem tiếp/Đóng; giữ chữ luật đầy đủ của live (dưới) |
| Desktop bàn | Hàng người trái ~57%, panel hành động phải, khoảng trống lớn trên + canvas trắng đáy, không chat | Rail người + chat phải, cột chính trái | Hàng trái + panel phải đúng thiết kế, chat dưới panel (tính năng platform thật), từ chối khoảng trống/trắng đáy |

## Từ chối thiết kế

- **Nút "Lá tiếp theo"** ở Reveal-Right/Wrong: engine mở vòng mới ngay
  khi lá được xử lý, không có hành động chờ xác nhận — nút đó là UI giả
  + thêm chạm. Thẻ khoảnh khắc tự tắt 2,4 giây, không chặn chạm vào bàn
  vòng mới.
- **Nút "Chuyền lá" xác nhận** ở Offer-Claim/Pass (chọn loài rồi bấm
  thêm nút mới gửi): thêm 1 chạm thừa; chạm loài là gửi ngay như live
  cũ, chọn nhầm vẫn sửa được ở bước trước (chạm lá/người đã chọn quay
  lại).
- **Cách chơi cuộn dài** (cắt giữa nội dung): pager 3 trang vừa một màn
  hình. Chữ luật giữ bản đầy đủ của live: đánh lá cuối không thua ngay,
  đủ 8 loại khác nhau không thua (Royal), 2 người bỏ 10 lá chia 27,
  người bắt đầu ngẫu nhiên — thiết kế thiếu các điểm này.
- **Canvas trắng đáy + khoảng trống trên** mọi màn desktop và đáy phone
  (nội dung kết thúc ~730/844): lỗi fit của bản thiết kế, không chép.
- **Số mẫu trên hàng** (5 người, 13 lá, ×3…): live tính theo ván thật,
  đủ 6 người; tên bot bỏ tiền tố "Bot" + pill BOT như thiết kế.
- Recap kết quả thiết kế vẽ 3–4 hàng mẫu: ván thật có thể 16+ lá, hiện
  4 cuối + đếm số trước đó thay vì cuộn trong.
- Câu reveal thiết kế viết theo góc nhìn người phán ("Bạn đoán…"):
  live viết theo người phán thật để cả bàn đọc đúng khi bot/người khác
  phán.

## Ghi chú luật / bí mật

- Không UI giả: Thêm bot/Bỏ bot/Đuổi, pill thời gian 30/60/90/Tự do,
  chép link, chat/voice, chuyền/phán/xem lén/chuyền tiếp đều có engine
  thật. Reaction emoji trong chat là nội dung chat platform, glyph game
  là SVG.
- Bí mật: lá úp đang chuyền không có `data-kind` trong DOM (mặt sau
  giống hệt nhau); `data-kind` chỉ ở cọc bài trên tay của chính mình,
  lưới tuyên bố (8 loài công khai), chip lá ngửa công khai, lá đã xem
  lén của chính mình (kèm marker peeked), thẻ khoảnh khắc và recap (đều
  sau khi lật), art hero/guide. Bài trên tay người khác chỉ hiện số lá.
  Probe kiểm leak liên tục trong ván + ở kết quả.

## Verify 2026-12-18 (đợt 7)

- `tsc -b` (client) sạch; `npm run build` pass.
- Logic 23/23, bots 16/16 (esbuild logic+bots --bundle rồi node tests,
  xoá .mjs sinh ra sau khi chạy).
- Probe Chromium thật `~/workspace/ct-harness/check/batch7-cockroach-poker-probe.mjs`
  (serve `client/dist` 4173, broker aedes local cổng 9081):
  **77/77 PASS** trên build cuối (baseline trước sửa 52/71; các lần giữa còn
  tràn zoom phone ở decide/pass/offer/claim và kết quả phone/zoom — đã
  sửa hết như trên).
  - Fit 5 viewport (390×844, 1440×900, 800×600, 312×675, 1152×720)
    cho landing, guide 3 trang (modal, không cuộn trong), lobby 6
    người, offer/offer-claim/decide/pass/wait 6 người, kết quả 6 người,
    must-judge ván 2 người — đo đáy container + phần tử sâu nhất (trừ
    overlay fixed) + không tràn ngang.
  - Ván solo 1 người + 5 bot trọn vẹn tới kết quả bằng click thật
    (23 lá, chuyền 11, phán 2, xem lén 1, chuyền tiếp 1): chuyền lá
    3 bước, xem lén chuyền tiếp, chờ bot chuyền/quyết, thẻ khoảnh
    khắc đoán đúng + đoán sai (không nút giả), kết quả hết bài
    (Results-Empty thật); rồi về
    phòng chờ, tỉa còn 2 người, ván 2 người tay 27 lá và người nhận
    bắt buộc đoán (không nút Xem).
  - Không lộ bí mật: lá úp không `data-kind` trong DOM, không chữ
    Diễn biến ở mọi màn đã đo.
- Ảnh live đã xem bằng mắt cạnh thiết kế: Home/Lobby/Lobby-Solo/Offer/
  Offer-Target/Offer-Claim/Offer-Wait/Decide/Decide-Wait/Must/Pass/
  Reveal-Right/Reveal-Wrong/Results/Guide (phone + desktop) trong
  `batch7-shots/live/`.
- Chưa kiểm chứng: broker công cộng/máy thật của Hải Anh; voice thật
  (chỉ thấy nút loa/mic); màn mời qua link dùng InviteJoinPanel chung
  (không chụp riêng); EN chỉ kiểm qua chuỗi i18n, không chụp; ván
  nhiều người thật (probe solo bot — đường mạng/host migration phủ bởi
  test bots/hostEngine sẵn có); màn Pass-Wait không gặp trong các ván
  probe (bot chuyền tiếp nhanh, panel chờ chuyền cùng mẫu
  Decide-Wait/Offer-Wait đã chụp và fit).
