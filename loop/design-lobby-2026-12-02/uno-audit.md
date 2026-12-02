# Audit Uno — đợt thiết kế lại 2026-12-02

Board: Uno-Home / Uno-Lobby / Uno-Table / Uno-Color / Uno-Results (phone + Desktop).
Render thiết kế: `renders-uno/`; ảnh live trước sửa: `live-uno/` (lượt probe đầu).
Live trước sửa: bundle index-B90HpZdy.js. Probe trước sửa: `probe-uno-design.mjs` lượt 1.

## Lỗi/thiếu thật của live → đã sửa

1. **Chưa có InviteJoinPanel** cho `?room=CODE` (kể cả điều hướng từ ô mã phòng của sảnh mới). Live cũ dùng joinMode ẩn nút tạo phòng; tên trống hiện hint ngay từ đầu, không có trạng thái lỗi đỏ sau lần thử đầu. → Gắn InviteJoinPanel (mẫu Ma Sói/Mèo Nổ): trung tính tới lần bấm đầu, rồi viền đỏ + dòng lỗi + focus.
2. **Bàn 10 người điện thoại/zoom: dải đối thủ cuộn ngang** (`overflow-x-auto`, chip min 68px) — ở 312px chỉ thấy ~3,5/9 đối thủ; số lá, vòng lượt, trạng thái còn-1-lá của phần còn lại nằm ngoài màn hình. → Chip cố định 64/76px, wrap 2–3 hàng, thấy đủ 9 đối thủ.
3. **Tràn một màn hình ở zoom 125%**: lobby 10p +71px, bàn 10p +61px (probe lượt 1); landing zoom +110px (đo deepest). Phone/laptop vừa khít 0px dư ở bàn 10p — chuông UNO hiện ra (+80px trong luồng) là tràn. → Nén shortH (<700px): fan bỏ 20px khoảng trên, bàn minHeight 264→196, bỏ ô trống 92px (mục 4), gộp nút về-sảnh vào hàng TopBar (−28px), lobby nén thẻ/chữ.
4. **Ô trống cố định 92px dưới bàn** (chứa panel +4) lãng phí chiều cao mọi lượt và vẫn nhảy layout khi panel cao hơn 92px. → Quyết định +4 thành lớp phủ trên bàn (như vùng lá vừa bốc); dòng "X đánh +4!" cho người ngoài thành pill trên bàn.
5. **Chuông UNO + thanh bắt UNO xuất hiện làm nhảy quạt bài** (khối trong luồng, cao 0→80px). → Ô dự trữ cố định 84px (64px ở shortH) chứa cả hai; quạt không nhảy.
6. **Chat điện thoại không mở được khi chưa có tin nhắn** (thanh preview chỉ render khi `lastChat` tồn tại — cùng lớp lỗi Wavelength đã sửa). Laptop ở lobby cũng không có lối vào chat. → Thanh chat luôn hiện ở điện thoại (icon + preview khi có tin); lobby gộp nút chat vào hàng Rời phòng (0px thêm).
7. **Thẻ người chơi lobby ở zoom**: tên bot bị cắt "Bot …", nhãn "Chủ phò…" cắt, mỗi thẻ 4–5 dòng chữ. → Vương miện SVG cho chủ phòng, pill BOT ở góc avatar, thẻ bot bỏ tiền tố "Bot " (pill đã nói), "(bạn)" inline.
8. **Nhãn lặp**: ô trống lobby lặp "Đang chờ…" tới 9 lần; dòng phụ "Đang chờ chủ phòng bắt đầu…" hiện cả cho chủ phòng (sai) và lặp lại ở cuối màn cho khách; landing có 2 lối "Cách chơi" (nút trên + link gạch chân dưới); đầu mục Người chơi "9/10 · cần ít nhất 2" trùng dòng need2 dưới nút bắt đầu. → Bỏ hết các lặp trên; ô trống để trống đứt nét như board phone.
9. **Xếp hạng kết quả hòa số lá** xếp theo điểm tích lũy cả buổi (không liên quan) → hòa thì ít điểm còn lại hơn xếp trên.
10. **Guide cuộn nội bộ** (modal max-h-85vh overflow-auto, 5 đoạn chữ). → Guide 2 trang có hình lá bài thật, không cuộn.
11. **Vòng chọn màu 288px cố định** tràn ngang ở viewport 312px (p-6 + 288 > 312). → `min(288px, 84vw)`, vẫn là điều khiển bấm được cỡ lớn.
12. **Glyph chữ còn sót**: "+ Tạo Phòng" và "＋ Tạo phòng" → icon SVG Plus; ô nhập mã thêm giãn chữ 0,3em như thiết kế.

## Thiết kế sai / xung đột nguyên tắc → KHÔNG chép

- **Nút chữ "Hô UNO!"** (Uno-Table phone + desktop): luật đã chốt là chuông vàng tròn, gọi được trước lá áp chót. Giữ chuông.
- **Vòng màu trang trí ~110px + 4 nút màu 2×2** (Uno-Color): vòng màu live là điều khiển bấm được 288px (quyết định đã chốt sau đợt laptop từng thu nhỏ nó). Giữ vòng bấm được; bỏ đoạn giải thích +4 và dòng mẹo chiến thuật ("nên chọn màu Bơ khó đánh") — chữ dạy chơi giữa ván.
- **Panel "Diễn biến"** (Uno-Table/Color desktop): panel nhật ký đã bỏ ở mọi game. Laptop giữ rail chat.
- **Banner chữ "Bơ chỉ còn 1 lá! Nếu Bơ quên hô UNO…" + nút "Đã hiểu"**: trạng thái đã nói bằng chip phát sáng + huy hiệu đỏ "1" + thanh bắt UNO (hotfix 30/11). Không chép banner chữ + thêm một chạm.
- **Dòng "Đánh một lá đỏ hoặc số 7"** và **"Màu hiện tại: Đỏ · Chiều: thuận"**: lá đánh được có vòng vàng + nâng lên; màu hiện tại = hào quang quanh chồng bài đánh (thêm ở đợt này, mạnh hơn sau lá Đổi màu) + mũi tên nhuộm màu; chiều = mũi tên. Không chép chữ.
- **Dải chú thích lá đặc biệt giữa ván** ("+2 — người kế tiếp bốc 2 lá… Cấm… Đảo…"): luật nằm sau nút Cách chơi; lá hiệu ứng đã có hiệu ứng khi đánh (số +2/+4 bay tới người nợ, dấu cấm đập xuống avatar, mũi tên quay). Không chép.
- **Nút "Bốc bài" riêng**: chạm chồng bài rút là điều khiển bốc (đã chốt v58). Không thêm nút.
- **Board tràn**: Uno-Table desktop cao 951px (quạt bài bị cắt), Uno-Results phone 960 / desktop 900, Uno-Color desktop 860 → nén ≤800/844 theo chuẩn một màn hình.
- **Lobby thiết kế không có Thêm bot / đuổi / Rời phòng**: Uno có bot thật → giữ đủ; ô trống desktop ghi "Đang chờ..." lặp 5 lần → để trống (nguyên tắc nhãn lặp = nhiễu thắng thiết kế).
- **Dòng trạng thái lobby mẫu** "Đang chờ thêm người... cần tối thiểu 2 người" ở bàn 5 người (tự mâu thuẫn) → không chép; live hiện need2 chỉ khi thật sự <2 người online.
- **Kết quả mẫu**: thứ hạng Bơ "Còn 1 lá" thiếu điểm trong khi người khác có điểm — live hiện điểm cho mọi người còn bài (nhất quán). Tổng +62 của mẫu đúng (18+29+15).

## Giữ nguyên live (tốt hơn hoặc bằng thiết kế)

- Chuông UNO 64px (gọi trước lá áp chót, armed = xanh + ✓, pop ✓ 600ms), bắt UNO bằng thanh tên + nút, banner kết quả thách thức/bắt UNO tự ẩn 6s.
- Hiệu ứng lá đặc biệt: +2/+4 số bay + chồng rút rung, Cấm đập dấu cấm + rung avatar, Đảo mũi tên quay 360°, lá bay có độ nghiêng ngẫu nhiên, bốc bài bay từng lá + đếm số lá nhích từng lá.
- Lá vừa bốc nằm to trên bàn (chạm để đánh / Giữ lại bay về tay).
- Quạt bài cong: lá đánh được vòng vàng dày + nâng + phát sáng; lá không đánh được giữ nguyên màu (opacity 85, không xám).
- Kết quả: confetti, điểm người thắng đếm lên (RollingNumber), thẻ "Số ván thắng cả buổi", chia sẻ kết quả (clipboard), giữ bàn 2,5s để thấy lá cuối.
- Landing: quạt 5 lá deal-in so le, hero navy; lobby: 3 toggle luật đúng mặc định thiết kế (Cộng dồn BẬT, Bắt buộc hô UNO BẬT, Rút đến khi đánh được TẮT).

## Thay đổi code

- `client/src/games/uno/GameApp.tsx`: InviteJoinPanel + nhánh inviteMode; shortH compression; opponents wrap; +4 overlay; ô dự trữ chuông/bắt; hào quang màu quanh chồng bài đánh; thanh chat luôn hiện; lobby nén + nút chat gộp hàng; guide 2 trang; vòng màu responsive; kết quả hòa theo điểm + cúp SVG; icon Plus/Chat/Crown local.
- `client/src/games/uno/i18n.ts`: khóa invite + landTitle + guide (VI/EN); kickHint nói đúng dấu ×; bỏ colorHint/wild4Note/tutorial.
- `logic.ts`, `hostEngine.ts`, `bots.ts`: **không động** (không có lỗi luật thật).
- Harness: `probe-uno-design.mjs` (mới), `render-uno-design.mjs` (mới).

## Verify (đã chạy, bundle cuối index-DtVN3s2W.js)

- `tsc -b` sạch; `npm run build` pass. Test logic Uno **42/42 PASS**, bots **13/13 PASS** (logic.ts/hostEngine.ts/bots.ts không đổi).
- Probe chính `ct-harness/check/probe-uno-design.mjs` (bàn 10 người: host laptop + khách phone gom bài + khách zoom quên hô + 7 bot, chơi tối đa 3 ván): mọi fit PASS — landing/invite/lobby/bàn/tay 15+ lá/chuông/banner/kết quả/guide ở phone 390×844, laptop 1280×800, zoom 312×675; vòng màu vừa zoom; lá cuối thấy trong 2.5s giữ; chồng bài nợ tối đa 6–8; thách +4 và hô chuông trước lá áp chót PASS. Hai mục dao động theo ván (bắt quên hô ở bàn 10, "results reached" khi hết giờ probe) được chứng minh riêng ở probe đích.
- Probe đích `probe-uno-catch.mjs` (bàn 4 người): **9/9 PASS** — bắt quên hô (bấm nút bắt), banner bắt nêu tên người quên ("Quên quên hô UNO — rút 2 lá!"), thách +4, banner thách cá nhân hóa đúng góc nhìn (không còn "bạn rút 6 lá" cho người ngoài cuộc), tay 15 lá vừa zoom + phone.
- Probe kết quả `probe-uno-results.mjs`: kết quả 10 người sau nhiều ván vừa cả 3 viewport (zoom 675/675), tên người thắng hiện rõ ở hàng dày.
- Ảnh đã mở xem bằng mắt: 10 board thiết kế; live trước/sau (landing, invite lỗi, lobby 10, bàn 10 phone/laptop/zoom, vòng màu zoom, tay 17 lá, chuông, dải bắt, panel +4, lá cuối trong lúc giữ, kết quả phone/laptop/zoom, guide 2 trang phone/zoom, banner sự kiện).
- Harness thay đổi (không phải lỗi game): đo vòng màu bằng rect của vòng thay vì container trang; kiểm tra "mọi chip đối thủ trong viewport" thay cho scrollWidth của dải (huy hiệu tuyệt đối làm scrollWidth phình giả); dựng tình huống thách +4 bằng ưu tiên đánh wild4 của host (thứ tự host→khách→zoom) và bảo vệ người quên hô; bắt quên hô bằng poll nhanh mọi trang (cửa sổ bắt đóng khi người kế hành động).

## Chưa kiểm chứng

- Multiplayer qua broker công cộng + voice trên thiết bị thật (sandbox chỉ chạm aedes local). Mic đã được Hải Anh xác nhận chạy trên máy thật 2026-12-02 nên không liệt kê là giới hạn.
- Bàn 2 người (Reverse = Skip, ngắt kết nối = thua) không dựng riêng trong probe thiết kế — luật được test logic bao phủ (42 test) và không đổi trong đợt này.
