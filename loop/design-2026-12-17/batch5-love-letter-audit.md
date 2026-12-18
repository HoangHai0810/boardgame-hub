# Love Letter — đối chiếu thiết kế p1 (LL-Home/Lobby/Table/Guess/Guide/Results + Desktop-LL-*) với live, 2026-12-18 (đợt 5)

Ảnh thiết kế: `batch5-shots/design/` (6 màn phone + 6 màn desktop).
Ảnh live sau sửa: `batch5-shots/live/` hậu tố `-new` (thêm LL-RoundEnd).
Luật giữ nguyên `games/love-letter/logic.ts` (không sửa, không thấy lỗi
luật thật): **Z-Man 2019, 21 lá, 2–6 người, 10 loại** — Spy 0 ×2,
Guard 1 ×6, Priest 2 ×2, Baron 3 ×2, Handmaid 4 ×2, Prince 5 ×2,
Chancellor 6 ×2, King 7 ×1, Countess 8 ×1, Princess 9 ×1. Tim thắng
2 người 6 / 3 người 5 / 4 người 4 / 5–6 người 3 (ván nhanh 3). Live
trước đợt này đã qua redesign 2026-12-02 + v57/v58.1/v60 nên phần lớn
màn đã đúng ngôn ngữ thiết kế; đợt này sửa các chỗ lệch đo được bằng
probe (tràn màn thấp, chữ lá bị cắt, flip bài cuối quá chậm).

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone | Hero plum, kicker "2–4 NGƯỜI", "Chỉ với 16 lá", quạt 4 lá 8/6/1/2, form tên + Tạo phòng + mã/Vào phòng, "Xem 8 lá bài" | Đã giống bố cục, số đúng 2019 (2–6, 21 lá, quạt Spy/Guard/Princess/Chancellor/King 0/1/9/6/7, "Xem 10 lá bài"); 800×600 tràn 715 | Giữ số live; nén màn thấp (tiêu đề/quạt/form nhỏ lại, ẩn dòng chân lặp kicker) → vừa 600; chân thêm "· Một lá trên tay" như Desktop-Home |
| Home desktop | Hero trái quạt 5 lá, form phải "Vào bàn nào!", chân "2–6 người ~20 phút Một lá trên tay" (số đúng 2019) | Đã giống + dải 10 lá đáy màn; zoom 125% quạt tràn đáy 22px sau khi ẩn strip | Quạt `origin-bottom`, strip ẩn ở màn ≤760px cao; giữ còn lại |
| Lobby phone | Mã phòng + Chép link, thẻ người kèm "Sẵn sàng/Đang chờ", ô mời/Bot nét đứt, "Luật cho 4 người: Thắng 4 tim · 16 lá · 1 lá úp", Bắt đầu ván | Mã + Chép link, người chơi 6/6 + Thêm bot/BOT/Bỏ bot, "Luật cho 6 người: Thắng 3 tim · 21 lá · 1 lá úp bỏ ra", cài đặt 30/60/90s + Ván nhanh; 800×600 tràn 679 | Nén màn thấp (ẩn tiêu đề Cài đặt/nhãn Mỗi lượt, pill/nút/panel gọn) → 597; từ chối trạng thái Sẵn sàng (dưới) |
| Lobby desktop | Hero trái, mã + người phải, nút Bắt đầu khổng lồ chiếm nửa cột phải | Hero trái, mã + người + Rời phòng phải, cài đặt + Bắt đầu trái dưới hero; zoom 125% tràn 744 | Strip ẩn màn thấp, hero/quạt nén, chờ-chủ-phòng ẩn màn thấp → vừa 720; từ chối nút khổng lồ |
| Table phone | "Lượt của bạn / Bạn vừa bốc Hoàng tử", chồng 7, 3 thẻ đối thủ (bỏ 1·3 / bảo vệ 4 / loại 2·5, tim), banner hiệu ứng + diễn biến 1 dòng, 2 lá to, nút Giữ/Đánh | Chấm vàng thở + mũi tên, tick xanh khi xong lượt, thẻ đối thủ viền vàng khi tới lượt, khiên + sáng vàng khi bảo vệ, mờ khi bị loại, chip bài đã đánh, chồng bài + số lá, banner 1 dòng lá vừa đánh, chạm lá để đánh (lá bay vào giữa); 800×600 tràn 643; chữ hiệu ứng trên lá bị cắt "…" | Chồng bài md phone / sm màn thấp (laptop giữ lg), chip Priest gộp hàng banner, chat-preview ẩn màn thấp + khi đang xem tiếp → vừa cả 4 viewport kể cả có banner; lá in hiệu ứng ngắn đủ chữ (dưới); giữ hiệu ứng thay chữ, từ chối nút Giữ/Đánh |
| Table desktop | Bàn trái + rail "Diễn biến" phải, "Xem 8 lá bài" | Bàn trái + rail Chat phải, lá tay lg | Lá tay lên xl (116×168) ở laptop cao; từ chối Diễn biến + số 8 (dưới) |
| Guess phone/desktop | "Đánh Lính gác", bước 1 chọn người (bảo vệ/loại mờ), bước 2 danh sách dọc 2–8 kèm "còn N", nút "Đoán: Hầu gái cho Mít" | "Đánh Guard", bước 1 lưới người (số lá đã bỏ, khiên bảo vệ, mờ khi loại/bảo vệ), bước 2 lưới 3×3 đủ 9 loại đoán được kèm art + "còn N" tính thật, chạm người + chạm lá là gửi ngay (nút Xác nhận dự phòng); 800×600 modal tràn trong 626>562, nút xác nhận bị cắt | Ô đoán xếp hàng ngang ở màn thấp → modal 525, vừa, không scroll trong; giữ lưới + gửi ngay |
| Guide phone/desktop | "8 lá bài · 16 lá", danh sách dọc cuộn (phone cắt ở lá 5, desktop cắt ở Hoàng tử), Guard ×5, King 6/Countess 7/Princess 8 | Modal "10 lá bài · 21 lá": phone lật 5+5, laptop lưới 2 cột đủ 10, mỗi lá art + tên + ×count + công năng đầy đủ + số | Giữ nguyên (đã vừa 4 viewport, không scroll trong); từ chối toàn bộ số 2012 |
| Results phone | "KẾT THÚC VÁN 4 / Bơ nhận bức thư!", lá Công chúa 8 to, BÀI CUỐI CÙNG, lưới tim thắng 4, nút bị cắt đáy ảnh | Kết quả cả ván: người nhận thư + đạt N tim, bài cuối cùng 6 người, tim cả buổi + cúp, Chơi ván tiếp/Về phòng chờ; hết vòng là màn riêng (bài cuối + tim + Ván tiếp theo); 800×600 tràn 767 | Màn rộng-thấp xếp 2 cột, ẩn lá hero trùng hàng thắng + thành tích ở màn thấp → 411; flip bài cuối stagger 300→110ms/lá; "+1 tim" hết dính chữ |
| Results desktop | Người thắng + lá to trái, bài cuối phải, 2 nút | Hero giữa + bài cuối trái / tim phải + thành tích | Giữ |

## Từ chối thiết kế

- **Toàn bộ bản 2012** (phone mọi màn + Guide desktop): 2–4 người,
  16 lá, 8 loại, Guard ×5, King 6 / Countess 7 / Princess 8, không có
  Spy/Chancellor, "Xem 8 lá bài". Live là Z-Man 2019: 2–6 người,
  21 lá, 10 loại, Guard ×6, Chancellor 6 / King 7 / Countess 8 /
  Princess 9, Spy 0 ×2. Desktop-Home ghi đúng 2–6/21 nhưng quạt lá
  vẫn số 2012 — chỉ lấy bố cục, không lấy số.
- **Tên lá tiếng Việt** (Lính gác/Giáo sĩ/Nam tước/Hầu gái/Hoàng tử/
  Quốc vương/Nữ bá tước/Công chúa): tên lá giữ tiếng Anh gốc
  (Spy/Guard/Priest/Baron/Handmaid/Prince/Chancellor/King/Countess/
  Princess) như live đã chốt; công năng tiếng Việt.
- **Panel "Diễn biến"** (Desktop-Table, và sau modal Desktop-Guess):
  bỏ panel Diễn biến ở mọi game (2026-11-29). Sự kiện đọc bằng hiệu
  ứng + banner 1 dòng lá vừa đánh (kèm dấu SVG đúng/sai/hòa/đổi/bốc
  lại), tim vỡ khi bị loại, Baron hai lá lao vào nhau, lá bay khi
  đánh/bốc, Chancellor 2 lá bay xuống chồng bài.
- **Nút "Giữ Nam tước / Đánh Hoàng tử"** và banner chữ "Bạn vừa bốc…":
  chạm thẳng lá để đánh (ít chạm), lá vừa bốc có chấm vàng nhấp nháy,
  viền vàng quanh lá đánh được; Countess bắt buộc thì lá kia xám +
  dòng cảnh báo ngắn.
- **Trạng thái "Sẵn sàng/Đang chờ" + "Cần ít nhất 2 người sẵn sàng"**
  ở Lobby: live không có bước sẵn sàng — chủ phòng bấm Bắt đầu khi
  đủ ≥2 người kết nối; thêm toggle sẵn sàng là thêm chạm, không có
  engine tương ứng.
- **Nút Bắt đầu khổng lồ** Desktop-Lobby và **guide cuộn/cắt đáy,
  results cắt nút** trong chính ảnh thiết kế: không chép lỗi fit;
  live vừa một màn hình ở 4 viewport (dưới).
- **Danh sách đoán dọc 7 loại** của Guess: lưới 3×3 đủ 9 loại đoán
  được (thêm Spy 0 + Chancellor 6, không bao giờ đoán Guard), số
  "còn N" trừ bài đã đánh + lá loại ngửa + bài trên tay mình.

## Ghi chú luật / số liệu

- Spy đánh ngay không mục tiêu (không mở picker); cuối vòng chỉ một
  người còn trong vòng đã chơi/bỏ Spy thì +1 tim (kể cả cộng dồn với
  thắng vòng, có thể chạm mốc thắng). Chancellor rút 2, giữ 1 trong
  3, 2 lá còn lại xuống **đáy** chồng bài; Countess không bắt buộc
  khi rút nhờ Chancellor. Prince chọn được chính mình, bỏ trúng
  Princess bị loại, hết chồng thì bốc lá úp bỏ ra. Hòa showdown: lá
  tay cao nhất → tổng giá trị bài đã đánh → hòa tuyệt đối cùng thắng.
  Hết giờ tự đánh lá hợp lệ ngẫu nhiên, **không bao giờ tự đánh
  Princess** (Prince tự động cũng tránh tự nhắm khi cầm Princess).
  2 người lật thêm 3 lá ra ngoài. Tất cả đã có trong logic + test,
  đợt này không sửa `games/love-letter/logic.ts`.
- Số trong thiết kế đúng một phần: Desktop-Home 2–6/21; Lobby phone
  "Thắng 4 tim" đúng cho 4 người và "1 lá úp bỏ ra" đúng; Table
  chồng 7 / Prince 5 / Baron 3 đúng giá trị; Results "thắng 4 tim"
  đúng cho bàn 4. Còn lại là 2012 (trên).
- Mặt lá: thêm công năng ngắn (`effShort*` VI/EN) in đủ 3 dòng,
  hết dấu "…" cắt chữ; công năng đầy đủ vẫn ở Guide. Tên Chancellor
  hết bị cắt chữ (font nhỏ lại), phần bị lá kề che trong quạt là
  chồng quạt như thiết kế.
- Không UI giả: Thêm bot/Bỏ bot, cài đặt 30/60/90s, Ván nhanh
  (3 tim), chép link, chat/voice đều có engine thật. Bài đối thủ
  không lộ trong DOM (thẻ đối thủ chỉ avatar/tên/số lá/tim/chip bài
  đã đánh công khai; probe kiểm).

## Verify 2026-12-18 (đợt 5)

- `tsc -b` (client) sạch; `npm run build` pass (build cuối sau sửa
  tràn ngang landing).
- Logic 44/44, bots 20/20 (esbuild logic/bots rồi node tests, xoá
  .mjs sinh ra sau khi chạy).
- Probe Chromium thật `~/workspace/ct-harness/check/batch5-love-letter-probe.mjs
  full` (serve `client/dist` 4173, broker aedes local cổng 9062):
  **41/41 PASS**; chạy lại `pre` trên build cuối **25/25 PASS**.
  - Fit 4 viewport (390×844, 1440×900, 800×600, 1152×720) cho
    landing, guide (modal, không scroll trong), lobby 6 người, bàn
    6 người, picker Guard 6 người (modal, không scroll trong),
    hết vòng 6 người, kết quả 6 người — đo đáy container + phần tử
    sâu nhất (trừ overlay fixed) + không tràn ngang. Trước sửa tràn:
    landing 800×600 = 715, lobby 800×600 = 679 + zoom = 744, bàn
    800×600 = 643, picker Guard 800×600 nội dung 626 > 562, kết quả
    800×600 = 767; sau sửa lần lượt 600 / 597 + 720 / 598 / 525 / 411.
  - Ván solo mình + 5 bot trọn vẹn tới kết quả, **ván nhanh bật**
    (3 tim — bằng mốc thường ở bàn 6 người nên không rút ngắn luật);
    qua các lần chạy đã thấy banner Spy đánh ra, picker Guard mở
    thật (9 ô đoán gồm Spy + Chancellor, không có Guard), hết vòng
    → Ván tiếp theo, kết quả nêu người nhận thư.
  - Không lộ bài đối thủ trong DOM, không Diễn biến ở
    landing/lobby/bàn/guide/kết quả, không số 2012 (16 lá / 2–4 /
    8 lá bài / tên lá tiếng Việt) ở các màn đã đo, guide đúng 10
    loại + count ×2 Spy / ×6 Guard / ×2 Chancellor / ×1 Princess,
    lobby 6/6 "Thắng 3 tim · 21 lá · 1 lá úp bỏ ra", toggle Ván
    nhanh bật thật (aria-pressed + núm gạt sang phải).
- Ảnh live đã xem bằng mắt cạnh thiết kế: Home/Lobby/Table/Guess/
  Guide/RoundEnd/Results (phone + desktop) trong `batch5-shots/live/`.
- Chưa kiểm chứng: picker Chancellor chưa xuất hiện trong 3 ván
  probe full (probe đã ưu tiên đánh Chancellor khi cầm được nhưng
  không bốc trúng lượt đánh được) — đường rút 2/giữ 1/trả đáy đã phủ
  bởi logic test, modal giữ nguyên code cũ chỉ đổi mặt lá; broker
  công cộng/máy thật của Hải Anh; voice; màn mời qua link `?room=`
  (InviteJoinPanel dùng chung, không đổi); bàn 2 người (3 lá loại
  ngửa) không chụp riêng đợt này.
