# Skull — đối chiếu thiết kế p1 (SK-* + Desktop-SK-*) với live, 2026-12-18 (đợt 7)

Ảnh thiết kế: `batch7-shots/design/` (20 màn phone + 20 màn desktop).
Ảnh live sau sửa: `batch7-shots/live/` hậu tố `-new`.
Luật giữ nguyên `games/skull/logic.ts` (không sửa, không thấy lỗi luật
thật): Hervé Marly/Lui-même, **3–6 người, 4 đĩa mỗi người (3 hoa hồng
+ 1 đầu lâu)**; mọi người úp 1 đĩa mở màn cùng lúc, rồi lần lượt đặt
thêm hoặc mở thách đấu; đấu giá tố 1..tổng đĩa trên bàn, tố cao hơn
hoặc bỏ (đĩa người bỏ vẫn tính), tố chạm tổng thì dừng ngay; người
thách đấu lật đúng số đã tố, **chồng mình trước từ trên xuống** rồi
chồng đối thủ bất kỳ; toàn hoa hồng +1 điểm, **2 điểm vô địch**; gặp
đầu lâu thua ngay và mất 1 đĩa vĩnh viễn — đầu lâu đối thủ thì đối thủ
đó chọn mù (engine bốc ngẫu nhiên, loại đĩa không lộ cho ai ngoài
người thua), đầu lâu của mình thì mình tự chọn đĩa mất; hết đĩa bị
loại, người cuối còn đĩa thắng; vòng sau người thách đấu đi đầu (bị
loại bởi đầu lâu đối thủ thì chủ đầu lâu đi đầu, bởi đầu lâu của mình
thì người kế tiếp). Timer lobby **30/60/90/Tự do, mặc định Tự do**,
bot tối đa 5, solo được.
Live trước đợt này là bản nâu da/đĩa kem, lưới thảm 3 cột + hàng điểm
+ dải avatar dưới + panel tay riêng; probe baseline **42/62**: tràn
zoom 125% phone ở landing (685>675), lobby 6 người (706>675), ante
(687>675), bid/bid-turn/choose-lose (751/685/755>675), tràn 800×600 ở
landing/bid/bid-turn/choose-lose, Cách chơi cuộn trong (phone/800×600/
zoom), kết quả tràn mọi viewport (recap 22 vòng cuộn trong + đáy
1063>844 phone), banner kết quả vòng chỉ là pill chữ nhỏ. Đợt này áp
bố cục + bảng màu thiết kế (mận sẫm, đĩa hoa hồng hồng, đĩa đầu lâu
đen, hàng người chơi full-width, panel hành động chứa đĩa trên tay).

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone | Kicker "BLUFF THUẦN TÚY · 3–6 NGƯỜI", Skull, "Úp đĩa, bluff và tố. Lật phải đầu lâu là thua!", 3 đĩa hoa–đầu lâu–hoa, tên, Tạo phòng mới, HOẶC VÀO PHÒNG, mã/Vào phòng, chân "3–6 người · ~15 phút · Chơi được với bot" | Nâu da, quạt đĩa úp/hoa/đầu lâu + chip "TỐ 2 ĐĨA", phụ đề dài, tràn zoom + 800×600 | Bảng màu mận + 3 đĩa lớn đúng thiết kế, phụ đề/chân theo thiết kế, nén màn thấp ≤700px → vừa 5 viewport; giữ nút âm thanh/VI-EN/link Cách chơi của platform |
| Home desktop | Hero trái (kicker, tên, 3 đĩa lớn), form phải "Vào cuộc nào!", chân 3–6/~15 phút/Có bot, canvas trắng đáy | 2 cột tương tự nhưng đĩa nhỏ + chip tố | Đĩa hero lớn 132–148px, giữ form; từ chối trắng đáy (dưới) |
| Lobby phone | Phòng chờ/Skull · 3–6 người, thẻ mã navy + Chép link, "NGƯỜI CHƠI · 5/6" + Thêm bot, hàng người (avatar, tên, BOT, vương miện, ×), Cài đặt ván + pill 30/60/90/Tự do, Bắt đầu ván vàng, dòng 4 đĩa dưới nút | Thẻ mã nâu, panel người chơi + dòng gợi ý solo, nút bắt đầu trong panel cài đặt, tràn zoom 706>675 | Thẻ mã navy viền vàng, hàng người rời panel, Thêm bot pill viền vàng, bắt đầu tách dưới cài đặt + dòng 4 đĩa dưới nút, bỏ dòng gợi ý solo thừa, nén zoom → vừa |
| Lobby desktop / Solo | Panel hero trái (ĐANG CHỜ BẠN BÈ, Skull, 3 đĩa, thẻ mã), phải Phòng chờ · n/6 + hàng + cài đặt + Bắt đầu | Hero trái tương tự, đĩa nhỏ | Hero đĩa lớn + thẻ mã navy; Lobby-Solo (1+2 bot) cùng bố cục, chụp riêng |
| Ante / Ante-Wait | "Vòng 3 · Úp đĩa" + "Thắng 2 thử thách là vô địch", hàng người (điểm chấm + còn 4 + chưa đặt), panel "Úp 1 đĩa mở màn" + 4 đĩa lớn có nhãn; chờ: "Đã úp xong — còn Sóc đang úp đĩa (4/5)" + đĩa còn lại | Header khác, lưới thảm 3 cột, hàng điểm riêng, tay đĩa riêng dưới, chữ chờ liệt kê từng người | Hàng người full-width (chấm điểm + còn N + trạng thái phải, tick xanh khi đã úp, viền vàng thở + mũi tên lượt tới), panel chứa đĩa lớn chạm-là-úp; chờ hiện đúng câu đếm (done/total) |
| Place / Place-Wait / Place-Must | Hàng người, lượt bạn viền vàng, panel "Đặt thêm hay thách đấu?" + đĩa lớn + nút Thách đấu viền; chờ "Gấu đang chọn…"; hết đĩa "Hết đĩa — bạn phải thách đấu!" + nút vàng | Panel chữ + nút Thách đấu đỏ cạnh, tay riêng, tràn zoom/800×600 | Panel đúng thiết kế (đĩa lớn trong panel, Thách đấu full-width), chờ/hết đĩa theo thiết kế, bàn 2 cột từ md để 800×600 vừa |
| Bid (mở tố) | Panel "Bạn tố được bao nhiêu?", stepper − 3 + "trên 8 đĩa trên bàn", Tố 3 đĩa vàng / Hủy | Stepper "Tố N đĩa" chữ, gợi ý dài, nút xếp dọc | Stepper số lớn + "trên N đĩa trên bàn", Tố N đĩa/Hủy ngang hàng |
| Bid-Turn | Panel "Lượt bạn tố — tố cao hơn hay bỏ?", "Đang tố: 4 · Gấu đang giữ", stepper sẵn 5, Tố 5/Bỏ | Hai nút Tố/Bỏ, bấm Tố mới mở stepper (thêm 1 chạm), tràn zoom/800×600 | Stepper inline ngay trong panel như thiết kế (bớt 1 chạm), Tố N/Bỏ ngang |
| Bid-Wait | Hàng: đã bỏ mờ, giữ tố 4, đang quyết…; panel "Mít đang quyết định… Gấu đang giữ tố 4" | Chữ chờ gọn trong panel nhỏ | Trạng thái trên từng hàng (giữ tố/đã bỏ/đang quyết) + panel chờ theo thiết kế |
| Flip / Flip-Wait | Hàng thách đấu viền vàng "thách đấu · tố 4", đĩa đã lật ngửa trên hàng, panel "Lật đĩa! Còn 3 đĩa" + "Đã lật 1/4"; chờ "Gấu đang lật… Đã lật 3/4 · toàn hoa hồng" | Thảm sáng khi lật được, pill đếm lật ở hàng điểm | Hàng thách đấu viền vàng thở, chồng lật được sáng + chạm hàng là lật, đĩa đã lật ngửa chồng lên hàng, panel còn N đĩa + Đã lật a/b |
| Win / Fail / Lost / Elim | Thẻ khoảnh khắc giữa màn: tick xanh THẮNG THỬ THÁCH "Gấu thắng!" + đĩa hoa + "+1 điểm"; × đỏ GẶP ĐẦU LÂU "Đầu lâu của Sóc"; MẤT 1 ĐĨA; BỊ LOẠI "Bạn đã hết đĩa" — đều có nút "Vòng tiếp theo" | Pill banner chữ nhỏ 2,6 giây trên bàn | Thẻ khoảnh khắc đúng thiết kế (icon, eyebrow, đĩa đã lật, dòng phụ), tự tắt 2,4 giây, không chặn chạm; **từ chối nút Vòng tiếp theo** (dưới). Mất đĩa do đầu lâu của mình chỉ hiện sau khi chọn đĩa xong |
| Lose (chọn đĩa mất) | "Gặp đầu lâu của chính bạn!" đỏ + 4 đĩa lớn trong panel | Panel chữ + tay đĩa riêng, tràn zoom/800×600 | Panel đỏ + đĩa lớn chạm-là-mất như thiết kế |
| Results phone/desktop | Thẻ VÔ ĐỊCH mận viền vàng (avatar, "Gấu vô địch!", Thắng 2 thử thách), TỪNG THỬ THÁCH hàng "Hải · tố 3 / Đầu lâu của Gấu — × Thua", Chơi ván tiếp/Về phòng chờ ngang | Thẻ vàng nâu + panel người chơi + dải avatar + recap cuộn trong (22 vòng tràn mọi viewport) | Thẻ vô địch mận + avatar, recap hàng theo thiết kế hiện 4 thử thách cuối + dòng "+ N thử thách trước đó" (không cuộn trong), chip xếp hạng gọn giữ điểm/bị loại (thiết kế bỏ nhưng là thông tin thật), nút ngang |
| Guide phone/desktop | Cách chơi cuộn dài: Mỗi người có 4 đĩa (Hoa hồng ×3, Đầu lâu ×1), Mỗi vòng 4 bước, Thắng thua, Mẹo bluff (cắt cụt) | Modal cuộn trong, đủ luật nhưng không có hàng đĩa ×3/×1 | Pager 3 trang không cuộn: trang 1 đĩa ×3/×1 + bước 1–2, trang 2 bước 3–4, trang 3 thắng thua + mẹo; chấm trang + Quay lại/Xem tiếp/Đóng; giữ chữ luật đầy đủ của live (dưới) |

## Từ chối thiết kế

- **Nút "Vòng tiếp theo"** ở Win/Fail/Lost/Elim: engine tự mở vòng
  mới ngay khi thử thách kết thúc, không có hành động chờ xác nhận —
  nút đó là UI giả + thêm chạm. Thẻ khoảnh khắc tự tắt, không chặn
  chạm vào bàn vòng mới.
- **Đĩa trên tay hiện hai lần** (đĩa lớn trong panel + chân "Đĩa trên
  tay:" đĩa nhỏ cùng lúc ở Ante/Place/Lose): trùng lặp. Đĩa lớn trong
  panel khi cần chạm; chân đĩa nhỏ chỉ hiện khi chờ/đấu giá/lật.
- **Nhãn "Hoa hồng" lặp dưới từng đĩa** trong panel: nhãn giống hệt
  lặp lại là nhiễu; đĩa hồng/đen tự phân biệt. Nhãn chỉ giữ ở Guide
  (×3/×1) nơi nó dạy luật.
- **Cách chơi cuộn dài** (cắt giữa nội dung, mẹo bluff cụt): pager 3
  trang vừa một màn hình. Chữ luật giữ bản đầy đủ của live: hết đĩa
  bắt buộc thách đấu, đĩa người bỏ vẫn tính, tố chạm tổng dừng ngay,
  chọn đĩa mất theo chủ đầu lâu, người đi đầu vòng sau cả trường hợp
  tự loại bằng đầu lâu của mình (thiết kế chỉ ghi "chủ đầu lâu đi
  trước", thiếu trường hợp này).
- **Canvas trắng đáy** mọi màn desktop + phone (nội dung kết thúc
  ~730/844): lỗi fit của bản thiết kế, không chép.
- **Số mẫu trên hàng** (5 người, còn 4, tố 4…): live tính theo ván
  thật, đủ 6 người; tên bot bỏ tiền tố "Bot" + pill BOT như thiết kế.
- Recap kết quả thiết kế vẽ 5 hàng mẫu: ván thật có thể 22 vòng, hiện
  4 cuối + đếm số trước đó thay vì cuộn trong.

## Ghi chú luật / bí mật

- Không UI giả: Thêm bot/Bỏ bot/Đuổi, pill thời gian 30/60/90/Tự do,
  chép link, chat/voice, thách đấu/tố/bỏ/lật/chọn đĩa mất đều có
  engine thật. Reaction emoji trong chat là nội dung chat platform,
  glyph game là SVG.
- Bí mật: đĩa úp trên hàng không có `data-kind`/aria (mặt sau giống hệt
  nhau); `data-kind` trong DOM chỉ ở đĩa trên tay của chính mình, đĩa
  đã lật công khai, thẻ khoảnh khắc và recap (đều sau khi lật). Loại
  đĩa bị mất không hiện ở đâu ngoài tay người thua. Probe kiểm leak
  trong lúc lật và ở kết quả.

## Verify 2026-12-18 (đợt 7)

- `tsc -b` (client) sạch; `npm run build` pass.
- Logic 27/27, bots 9/9 (esbuild logic+bots --bundle rồi node tests,
  xoá .mjs sinh ra sau khi chạy).
- Probe Chromium thật `~/workspace/ct-harness/check/batch7-skull-probe.mjs`
  (serve `client/dist` 4173, broker aedes local cổng 9078):
  **72/72 PASS** trên build cuối (baseline trước sửa 42/62; các lần giữa còn tràn
  800×600 một cột, tràn ngang zoom ở hàng người chơi và kết quả zoom
  — đã sửa hết như trên).
  - Fit 5 viewport (390×844, 1440×900, 800×600, 312×675, 1152×720)
    cho landing, guide 3 trang (modal, không cuộn trong), lobby 6
    người, ante/place/bid/bid-turn/flip/choose-lose 6 người, kết quả
    6 người — đo đáy container + phần tử sâu nhất (trừ overlay fixed)
    + không tràn ngang.
  - Ván solo 1 người + 5 bot trọn vẹn tới kết quả bằng click thật:
    úp đĩa, đặt thêm, thách đấu (lần đầu tố cả bàn để làm người thách
    đấu lật chồng mình trước), tố cao hơn, bỏ, lật, gặp đầu lâu đối
    thủ, gặp đầu lâu của mình → chọn đĩa mất, thắng thử thách, bị
    loại, kết quả; thẻ khoảnh khắc win/fail/lost ở ván cuối (elim + place-must đã
    chụp ở lần chạy trước cùng build bố cục) và không có nút giả.
  - Không lộ bí mật: đĩa úp không `data-kind` trong DOM, không chữ
    Diễn biến ở mọi màn đã đo.
- Ảnh live đã xem bằng mắt cạnh thiết kế: Home/Lobby/Lobby-Solo/Ante/
  Ante-Wait/Place/Place-Wait/Place-Must/Bid/Bid-Turn/Bid-Wait/Flip/
  Flip-Wait/Win/Fail/Lose/Lost/Elim/Results/Guide (phone + desktop)
  trong `batch7-shots/live/`.
- Chưa kiểm chứng: broker công cộng/máy thật của Hải Anh; voice thật
  (chỉ thấy nút loa/mic); màn mời qua link dùng InviteJoinPanel chung
  (không chụp riêng); EN chỉ kiểm qua chuỗi i18n, không chụp; ván
  nhiều người thật (probe solo bot — đường mạng/host migration phủ
  bởi test bots/hostEngine sẵn có).
