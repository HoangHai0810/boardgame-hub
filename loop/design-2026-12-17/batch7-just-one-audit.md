# Just One — đối chiếu thiết kế p1 (JO-* + Desktop-JO-*) với live, 2026-12-18 (đợt 7)

Ảnh thiết kế: `batch7-shots/design/` (18 màn phone + 18 màn desktop).
Ảnh live sau sửa: `batch7-shots/live/` hậu tố `-new` (baseline trước sửa
hậu tố `-base`). Chữ thiết kế: `batch7-just-one-design-text.txt`.
Luật giữ nguyên `games/just-one/logic.ts` (không sửa, không thấy lỗi
luật thật): hợp tác 3–7 người, điểm chung cả đội, bộ 13 thẻ × 5 từ;
người đoán chọn số 1–5, từ bí mật chỉ người viết gợi ý thấy
(privateState, không bao giờ vào DOM người đoán); mỗi người viết 1 gợi
ý (2 gợi ý khi 3–4 người); gợi ý trùng kể cả khác dấu tiếng Việt bị
hủy trước khi người đoán thấy; hủy hết = mất thẻ ngay; đoán đúng +1;
đoán sai mất thẻ hiện tại + thẻ trên cùng còn lại (bộ hết thì mất 1
thẻ đã thắng); bỏ qua chỉ mất thẻ hiện tại; hết bộ kết thúc, điểm =
số thẻ thắng; người đoán tiếp theo là người bên trái. Hết giờ: quên
chọn số → ngẫu nhiên, quên gợi ý → ô trống/so phần đã có, quên đoán
→ bỏ qua, người đoán mất mạng → bỏ qua. Thẻ rút từ ngân hàng 400 từ
VI/EN của Codenames (giới hạn đã công bố, giữ nguyên). **Không có
bot** (gợi ý liên tưởng cần người thật), tối thiểu 3 người thật.
Live trước đợt này là bản xanh teal, 3 panel chồng bài riêng, thẻ từ
tối chữ nhỏ, banner kết lượt chỉ là pill chữ, Cách chơi cuộn trong,
recap kết quả cuộn trong; probe baseline **129/165**: landing tràn
800×600 + zoom phone, Cách chơi cuộn trong (phone/800×600/zoom),
lobby 7 người tràn zoom phone, bàn tràn ngang zoom phone (sw 369>312
mọi pha), kết quả tràn phone/800×600/zoom phone/zoom laptop (recap
cuộn trong, đáy sâu 1315>844), không dải tiến trình, không thẻ khoảnh
khắc kết lượt. Đợt này áp bảng màu + bố cục thiết kế (navy sâu, thẻ
kem chữ to, dải 13 ô tiến trình, panel hành động phải ở desktop,
thẻ khoảnh khắc kết lượt).

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone | Kicker "MỘT TỪ BÍ MẬT · 3–7 NGƯỜI", Just One, "Cả bàn cùng đoán một từ. Gợi ý trùng nhau là bị hủy!", quạt 3 thẻ kem (dòng kẻ + 1 dòng vàng), TÊN CỦA BẠN, Tạo phòng mới, HOẶC VÀO PHÒNG, mã/Vào phòng, chân "3–7 người · ~20 phút · Hợp tác toàn bàn" | Kicker đúng, phụ đề dài hơn, 1 thẻ từ + chip gợi ý, tràn 800×600 + zoom | Phụ đề + nhãn theo thiết kế, quạt 3 thẻ (thẻ trước hiện 5 từ mẫu + chip gợi ý, 1 chip đã hủy), 2 cột từ md, nén màn thấp → vừa 5 viewport; giữ nút âm thanh/VI-EN/Cách chơi của platform |
| Home desktop | Hero trái (kicker, tên, quạt thẻ), form phải "Vào cuộc nào!", chân 3–7/~20 phút/Hợp tác, canvas trắng đáy | 2 cột tương tự | Giữ 2 cột + quạt thẻ lớn; từ chối trắng đáy (dưới) |
| Lobby phone | Phòng chờ/Just One · 3–7 người, thẻ mã viền vàng + Chép link, "NGƯỜI CHƠI · 6/7", hàng người navy (avatar, tên, vương miện), Cài đặt ván: Ngôn ngữ từ trên thẻ rồi Thời gian mỗi pha, Bắt đầu ván tách dưới + dòng bộ 13 thẻ dưới nút | Thẻ mã xanh teal, hàng viền vàng, cài đặt thời gian trước ngôn ngữ, nút bắt đầu trong panel, tràn zoom 760>675 | Thẻ mã viền vàng, hàng navy, nhãn "NGƯỜI CHƠI · n/7", thứ tự cài đặt theo thiết kế, bắt đầu tách dưới + dòng 13 thẻ dưới nút, nén zoom → vừa; không nút Thêm bot (thiết kế cũng không vẽ, engine không có bot) |
| Lobby desktop | Hero trái (ĐANG CHỜ BẠN BÈ, Just One, thẻ, mã), phải Phòng chờ · n/7 + hàng + cài đặt + Bắt đầu | Hero trái tương tự | Hero quạt thẻ + mã viền vàng, phải theo thiết kế |
| Header bàn | "Lượt 9 · Chọn số/Viết gợi ý/So gợi ý/Đoán" + "Sóc đang đoán" + pill 38s; dải 13 ô (✓ xanh, × đỏ, ★ thẻ đang chơi, ô trống) + "✓ 6 thắng × 2 mất còn 4 thẻ" | "Người đoán: X / Lượt N" + 3 panel chồng bài (còn/thắng/mất) | Header + dải 13 ô đúng thiết kế (ô đỏ thêm cho thẻ mất do đoán sai không có lượt riêng), dòng đếm + điểm cuộn bên phải |
| Hàng người chơi | Phone: avatar + tên + trạng thái dưới (✓ xong xanh / đang viết… / mắt + đoán vàng); desktop rail phải: hàng + trạng thái phải (xong/đang viết…/người đoán), người đoán viền vàng | Avatar + chấm lượt, không chữ trạng thái | Trạng thái chữ + màu đúng thiết kế, người đoán viền vàng thở, xong tick xanh nảy; 7 người vừa zoom phone (trước tràn ngang) |
| Pick (người đoán) | Thẻ mặt sau 5 hàng số + thanh che, panel "Bạn là người đoán!" + câu nhắc + 5 nút số + nút "Chốt số 3" | Thẻ "?????" + 5 nút số vàng trong thẻ, panel 1 dòng | Mặt sau 5 hàng che + panel đúng thiết kế, chạm số là chọn ngay; **từ chối nút "Chốt số"** (dưới) |
| Pick-Wait | Thẻ 5 từ kem, panel "Sóc đang chọn số…" + câu giữ thẻ | Thẻ tối + panel chờ 1 dòng | Thẻ kem chữ to, panel chờ + câu nhắc theo thiết kế |
| Clue | Thẻ kem, hàng từ bí mật vàng + "★ TỪ BÍ MẬT", panel "Viết gợi ý của bạn" + ô nhập viền vàng + "Một từ thôi, không dùng chính từ bí mật." + Gửi gợi ý full-width | Thẻ tối, hàng bí mật vàng + tick, ô nhập + nút Gửi ngang | Thẻ kem + nhãn sao, panel đúng thiết kế |
| Clue2 (3–4 người) | 2 ô nhập + "3–4 người: viết 2 gợi ý khác nhau." + 1 nút Gửi gợi ý | 2 hàng ô nhập + nút Gửi riêng từng gợi ý | 2 ô + 1 nút gửi cả hai (ít chạm hơn live cũ), kiểm trùng nhau trước khi gửi |
| Clue-Err | Ô nhập chứa từ bí mật, lỗi đỏ "Gợi ý không được là từ bí mật" | Lỗi đỏ dưới ô nhập | Giữ kiểm tra client + host; lỗi đỏ + rung ô nhập |
| Clue-Sent | Panel "Đã gửi!" + chip gợi ý của mình + "Chờ mọi người viết xong — 4/5 người." | 1 dòng "Đã gửi! · Đang chờ gợi ý…" | Panel đúng thiết kế, đếm người đã xong thật |
| Eyes | 2 panel chồng: "Thẻ đang được che" + "Nhắm mắt lại… / Mọi người đang viết và so gợi ý. Đừng nhìn màn hình!" | Panel đen 1 mắt nhắm + chữ | 1 panel mắt nhắm (gộp 2 panel trùng ý), tiêu đề vàng + câu nhắc thiết kế; dùng cả pha viết lẫn pha so |
| Compare | Lưới thẻ gợi ý 2 cột: trùng = tối, viền đỏ đứt, gạch ngang, "× Trùng · đã hủy"; còn lại = kem "✓ Còn lại"; panel "Đang so gợi ý… / Gợi ý trùng nhau sẽ bị hủy. Sóc vẫn nhắm mắt." | Chip gợi ý nhỏ trong panel + chữ "Đang so gợi ý…" | Lưới thẻ gợi ý đúng thiết kế (3 cột khi >4 gợi ý để vừa màn), panel so theo thiết kế; mẫu thiết kế hủy cả "Lấp lánh" không trùng — engine quyết, không chép |
| Guess (người đoán) | "GỢI Ý CÒN LẠI" lưới thẻ + "× 3 gợi ý bị hủy vì trùng", panel "Lượt bạn đoán!" + ô nhập (mẫu điền sẵn từ bí mật) + "Chỉ được đoán một lần duy nhất." + Đoán vàng/Bỏ qua ngang | Chip gợi ý + ô nhập/nút ngang + câu nhắc dài | Lưới + dòng đếm hủy (suy từ số gợi ý đã gửi công khai, không lộ nội dung) + panel đúng thiết kế; **ô nhập trống** — từ chối mẫu điền sẵn (dưới) |
| Guess-Wait | Thẻ 5 từ + gợi ý còn lại + panel "Sóc đang đoán… / Bạn thấy từ bí mật. Đừng gợi ý thêm nhé!" | Chỉ chip gợi ý + panel chờ (không thẻ) | Thẻ (bản gọn) + gợi ý + panel theo thiết kế |
| Correct/Wrong/Pass/Cancelled | Thẻ khoảnh khắc giữa màn: vòng tròn ✓/×, ĐOÁN ĐÚNG/ĐOÁN SAI/ĐÃ BỎ QUA/MỌI GỢI Ý BỊ HỦY, TỪ BÍ MẬT + từ to, "Sóc đoán "Kim cương"/"Ngọc"", hệ quả (+1 điểm / mất thẻ này và 1 thẻ trên cùng / chỉ mất thẻ này / mất thẻ, không ai được đoán), nút "Lượt tiếp theo" | Pill banner chữ 2,6 giây | Thẻ khoảnh khắc đúng thiết kế, tự tắt 2,6 giây, không chặn chạm; **từ chối nút "Lượt tiếp theo"** và **không hiện từ bí mật khi sai/bỏ qua/hủy hết** (dưới) |
| Results | Thẻ điểm navy viền vàng "11 / 13" + xếp hạng, dải 13 ô + đếm, TỪNG LƯỢT 5 hàng "Sóc · "Kim cương" ✓ Đúng" + "… và 8 lượt nữa", Chơi ván tiếp/Về phòng chờ ngang, khoảng trống lớn | Thẻ điểm + panel thẻ đã thắng + strip + recap cuộn trong (tràn 4/5 viewport) | Thẻ điểm + dải ô + strip + nút ngang theo thiết kế, recap **đủ mọi lượt** 2 cột phone/1 cột desktop không cuộn trong (từ chối cắt 5 hàng + "…và N lượt nữa"), bỏ panel thẻ đã thắng trùng recap; mẫu thiết kế 11/13 mà "10 thắng 3 mất" tự mâu thuẫn — live tính thật |
| Guide phone/desktop | Cách chơi cuộn dài cắt giữa Thang điểm: 5 bước, Gợi ý hợp lệ, Thang điểm | Modal cuộn trong, đủ luật | Pager 3 trang không cuộn: bước 1–3, bước 4–5 + gợi ý hợp lệ, thang điểm; chấm trang + Quay lại/Xem tiếp/Đóng; giữ chữ luật đầy đủ của live (dưới) |
| Desktop bàn | Focus trái, panel hành động + NGƯỜI CHƠI phải, khoảng trống lớn + canvas trắng đáy, không chat | Focus + panel trái, rail + chat phải | Panel hành động phải trên, người chơi + chat dưới (chat là tính năng platform thật), từ chối khoảng trống/trắng đáy; bố cục 2 cột từ md để 800×600 vừa |

## Từ chối thiết kế

- **Nút "Chốt số 3"** ở Pick và **nút "Lượt tiếp theo"** ở 4 thẻ khoảnh
  khắc: engine chuyển pha ngay khi chạm số / kết lượt, không có hành
  động chờ xác nhận — nút đó là UI giả + thêm chạm. Chạm số là chọn;
  thẻ khoảnh khắc tự tắt 2,6 giây, không chặn chạm vào lượt mới.
- **Ô nhập đoán điền sẵn "Kim cương"** ở Guess: đó là từ bí mật của
  mẫu — điền sẵn vào máy người đoán là lộ từ. Ô nhập luôn trống,
  placeholder "Từ bí mật là…".
- **Hiện từ bí mật trên thẻ Wrong/Pass/Cancelled**: luật live giữ từ
  bí mật của lượt thua/bỏ qua/hủy hết kín tới kết quả (publicState
  chỉ mở từ khi đoán đúng hoặc hết ván) — hiện lên là đổi luật bí mật
  đã chốt, không phải lỗi luật. Thẻ khoảnh khắc các trường hợp này
  hiện kết quả + hệ quả, không hiện từ; đoán đúng thì hiện từ như
  thiết kế. Câu "Sóc đoán "Ngọc"" cũng không có dữ liệu (engine
  không lưu chữ đoán sai) nên viết "Sóc đoán sai".
- **Recap cắt 5 hàng + "… và N lượt nữa"** và khoảng trống dưới kết
  quả: hiện đủ mọi lượt (tối đa 13) gọn 2 cột, vừa một màn hình.
- **Cách chơi cuộn dài** (cắt giữa nội dung): pager 3 trang. Chữ luật
  giữ bản đầy đủ của live: hủy cả khác dấu/số nhiều/lỗi chính tả, hủy
  hết mất thẻ ngay, sai mất thêm thẻ trên cùng, thang điểm đầy đủ,
  luật tinh thần gợi ý + cảnh báo đừng gõ từ bí mật vào chat — thiết
  kế rút gọn thiếu các điểm này.
- **Canvas trắng đáy + khoảng trống** mọi màn desktop và đáy phone:
  lỗi fit của bản thiết kế, không chép.
- **Số mẫu tự mâu thuẫn**: Results 11/13 nhưng 10 thắng + 3 mất;
  Compare hủy "Lấp lánh" dù không trùng; Cancelled ghi "5 gợi ý đều
  trùng nhau" trên nền Compare còn 2 gợi ý sống; "Ván 1" ở Results
  (engine không đếm ván). Live tính theo ván thật.
- 2 panel Eyes chồng nhau nói cùng một ý: gộp một panel.

## Ghi chú luật / bí mật

- Không UI giả: chép link, đuổi, pill ngôn ngữ từ/thời gian, chọn số,
  gửi gợi ý (1 nút gửi cả 2 gợi ý ở bàn 3–4 người), đoán/bỏ qua,
  chat/voice đều có engine thật. Không bot, không nút Thêm bot, không
  trạng thái Sẵn sàng. Reaction emoji trong chat là nội dung chat
  platform, glyph game là SVG.
- Bí mật: từ bí mật + 5 từ trên thẻ chỉ ở privateState của người viết
  gợi ý; DOM người đoán không có `card-word`, không có từ bí mật,
  không có gợi ý bị hủy ở mọi pha (chọn số/viết/so/đoán/sau kết lượt)
  — probe kiểm từng lượt. Dòng "N gợi ý bị hủy vì trùng" ở màn đoán
  chỉ là số đếm suy từ tổng gợi ý đã gửi công khai trừ gợi ý còn lại,
  không lộ nội dung. Hero trang chủ dùng từ mẫu cố định, không phải
  thẻ thật.

## Verify 2026-12-18 (đợt 7)

- `tsc -b` (client) sạch; `npm run build` pass.
- Logic 27/27 (esbuild `games/just-one/logic.ts` --bundle rồi node
  `tests/just-one.logic.test.mjs`, xoá `logic.mjs` sinh ra sau khi
  chạy; không sửa logic).
- Probe Chromium thật `~/workspace/ct-harness/check/batch7-just-one-probe.mjs`
  (serve `client/dist` 4173, broker aedes local cổng 9082):
  **165/165 PASS** trên build cuối (baseline trước sửa 129/165; các
  lần giữa còn tràn cột phải desktop/800×600, zoom phone ở
  clue/guess-wait/clue2/lobby và recap kết quả — đã sửa hết như trên).
  - Fit 5 viewport (390×844, 1440×900, 800×600, 312×675, 1152×720)
    cho landing, guide 3 trang (modal, không cuộn trong), lobby 7
    người, pick/pick-wait/clue/eyes/guess/guess-wait 7 người, kết quả
    7 người, clue2/clue-sent 3 người — đo đáy container + phần tử sâu
    nhất (trừ overlay fixed) + không tràn ngang.
  - Ván 7 trang người thật trọn vẹn tới kết quả bằng click/gõ thật
    (12 lượt, điểm 9/13, recap 12 hàng, dải 13 ô): lượt 1 cặp gợi ý
    trùng bị hủy + đoán đúng, lượt 2 bỏ qua, lượt 3 đoán sai, lượt 4
    hủy hết, còn lại đoán đúng; thẻ khoảnh khắc đủ 4 loại; lỗi gợi ý
    bằng từ bí mật bị chặn kèm thông báo. Rồi phòng 3 người: 2 ô gợi
    ý, 1 nút gửi cả hai, trạng thái đã gửi.
  - Không lộ bí mật: 38 kiểm tra DOM người đoán (mọi lượt, các pha
    viết/so/đoán và sau kết lượt sai/bỏ qua/hủy hết) — không từ bí
    mật, không `card-word`, không gợi ý bị hủy; không chữ Diễn biến
    ở mọi màn đã đo; lobby không nút bot.
- Ảnh live đã xem bằng mắt cạnh thiết kế: Home/Lobby/Pick/Pick-Wait/
  Clue/Clue2/Clue-Err/Clue-Sent/Eyes/Compare/Guess/Guess-Wait/
  Correct/Wrong/Pass/Cancelled/Results/Guide (phone + desktop) trong
  `batch7-shots/live/`.
- Chưa kiểm chứng: broker công cộng/máy thật của Hải Anh; voice thật
  (chỉ thấy nút loa/mic); màn mời qua link dùng InviteJoinPanel chung
  (không chụp riêng, chỉ đổi màu nền hero); EN chỉ kiểm qua chuỗi
  i18n + type, không chụp; hết giờ/mất mạng dựa vào logic test sẵn
  có, probe không dựng; ván 13 lượt thắng hết (recap 13 hàng) chưa
  dựng thật — probe kết thúc 12 lượt, hàng recap cùng mẫu đã fit.
