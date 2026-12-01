# Audit màn laptop MỚI của Sushi Go! — thiết kế vs live

- **Phạm vi:** chỉ 3 màn laptop mới trong `loop/design-project/`: `Desktop-SG-Pick.dc.html` (Chọn lá),
  `Desktop-SG-Chopsticks.dc.html` (Dùng đũa chọn 2 lá), `Desktop-SG-Wait.dc.html` (Đã chọn, chờ).
  Bàn/lobby/kết quả laptop đã có từ trước — không audit lại.
- **Live đối chiếu:** dist local `http://127.0.0.1:4173/` (bundle `index-RJYc2CdN.js`),
  chơi thật 3 người (Hải / Mít / Bơ), vòng 1–2, broker aedes riêng, viewport laptop 1280×800.
  Probe v4 (`ct-harness/check/sg-laptop-live-probe4.mjs`): 39 lượt xác nhận, đũa draft 1 lần + dùng 1 lần.
  Thiết kế vẽ kịch bản 4 người (Hải + Mít, Bơ, Sóc), vòng 2/3 — chênh lệch số người/vòng là kịch bản
  minh hoạ, không tính là mismatch (trừ chỗ số lá/điểm kéo theo luật thì ghi riêng, xem §5).
- **Ảnh (đã mở xem bằng mắt cả 6):** `loop/design-sushi-laptop/`
  `01-pick-laptop.png`, `02-chopsticks-laptop.png`, `03-wait-laptop.png`,
  `live-pick-laptop.png`, `live-chopsticks-laptop.png`, `live-wait-laptop.png`.
  Text đầy đủ: `design-texts.json`, `live-texts.json`.

## 1. Số đo fit (viewport 1280×800, sau `scrollTo(0,0)` + settle)

| Màn | Thiết kế: scrollH / vh / innerBottom | Live: scrollH / vh / innerBottom |
|---|---|---|
| Chọn lá | **860 / 800 / 860 — TRÀN 60px** | 800 / 800 / 800 — vừa |
| Dùng đũa | **860 / 800 / 860 — TRÀN 60px** | 800 / 800 / 800 — vừa |
| Chờ | **860 / 800 / 860 — TRÀN 60px** | 800 / 800 / 800 — vừa |

Cả 3 màn thiết kế đều cao hơn viewport 60px → trang có scroll. Live vừa khít cả 3.

## 2. Màn thiết kế đã thấy bằng mắt (tóm tắt)

- **Chung cả 3:** cột phải 520px chứa nội dung game; panel trái gradient nâu-cam chỉ có tiêu đề lớn +
  phụ đề + quạt 5 lá bài trang trí (Tempura, Cá hồi, Wasabi, Pudding, Maki — giống hệt nhau cả 3 màn,
  bị cắt ngang thân lá ở mép dưới viewport). Nút quay về dạng pill `‹ Sảnh game` ở góc trái panel trái.
  Panel trái **chưa có tranh minh hoạ lớn** (ghi nhận theo task, không vẽ thêm).
- **Pick:** kicker `LƯỢT CỦA BẠN`, tiêu đề `Chọn một lá`, phụ đề `Giữ một lá, chuyền phần còn lại cho
  người bên cạnh.` Cột phải: `Vòng 2/3 / Chuyền sang phải →`, timer `18s`, 3 chip đối thủ
  (Mít 9đ `Đã chọn`, Bơ 12đ `Đang chọn…` viền vàng, Sóc 7đ `Đã chọn`) kèm icon lá mini,
  `Món đã gom 6 lá · 11 điểm` + 6 lá tableau, thanh hint xanh lá
  `Cá hồi: 2 điểm, bạn đang có Wasabi nên nigiri này ×3 = 6 điểm.`, tay bài 7 lá
  (Cá hồi được chọn viền vàng, Sashimi, Maki 3, Dumpling, Pudding / Tempura, Trứng 1),
  cuối cột 2 nút `Chọn lá này` (vàng) + `Dùng đũa` (tối) — **chỉ thấy mép trên, bị cắt khỏi viewport**.
- **Chopsticks:** kicker `ĐŨA`, tiêu đề `Dùng đũa lấy thêm lá`, phụ đề
  `Lấy hai lá trong một lượt, trả đũa lại tay bài.` Cột phải: tiêu đề `Dùng đũa / Chọn 2 lá lượt này`,
  timer `14s`, banner `Đã chọn 2/2 lá. Đũa sẽ quay lại tay bạn và được chuyền cho người kế tiếp.`,
  tay bài 6 lá (Cá hồi + Dumpling được chọn viền vàng), nút `Chọn 2 lá` (vàng) thấy đủ,
  nút `Hủy, chọn 1 lá` **bị cắt hẳn khỏi viewport**. **Không có** chip đối thủ, tableau, hay dòng `Vòng x/3`.
- **Wait:** kicker `CHỜ`, tiêu đề `Chờ mọi người chọn`, phụ đề
  `Khi tất cả xong, các tay bài sẽ chuyền đi.` Cột phải: `Vòng 2/3 / Chuyền sang phải →`, timer `9s`,
  lá đã chọn Cá hồi lớn ở giữa + `Đã chọn Cá hồi`,
  `Còn 1 người chưa chọn. Khi đủ người, cả bàn lật bài và chuyền tay cùng lúc.`,
  4 avatar tròn (3 tick xanh + Bơ viền vàng), dòng `Bơ đang chọn…`.
  **Không có** chip đối thủ, tableau, tay bài.

## 3. Màn live đã thấy bằng mắt (tóm tắt)

Bố cục live laptop KHÁC HẲN pattern cột 520px: toàn màn hình, không có panel trái.
Header: `Sushi Go!` + icon tai nghe/mic/loa/`?`/`VI|EN`, link `← Sảnh game`,
`Vòng x/3 ←` + timer pill đếm từ 30s. Trái: chip đối thủ + `Món đã gom`. Phải: panel
`Lá đang chọn` / `Lá đã chọn` (lá phóng to + mô tả luật) + nút xác nhận vàng + thanh `Chat · Nhắn tin cho bàn…`.
Tay bài full-width phía dưới (9 lá vòng 1 với 3 người, xếp lưới 2 hàng, vừa màn hình).
Giữa màn hình live là khoảng trống lớn (tableau chỉ chiếm góc trái trên).

- **Pick (live):** `Vòng 1/3 ←`, `29s`, Mít/Bơ `0 điểm · ×0 —` (chip Mít viền vàng, trạng thái chỉ là `—`,
  không có chữ `Đang chọn…`), `Món đã gom · 0 điểm · ×0 —`, Trứng được chọn (viền vàng) +
  panel phải `Egg Nigiri — 1 điểm — ×3 nếu chấm wasabi.` + nút `Chọn lá này` phát sáng.
  Lá tay bài nào cũng có tag giá trị nhỏ: `1đ·×3`, `3đ·×3`, `×3`, `1→15đ`, `nhất+6·nhì+3`, `3 lá=10đ`.
- **Chopsticks (live):** `Vòng 2/3 ←`, `28s`, Mít `11 điểm · ×1` / Bơ `10 điểm · ×2` kèm icon tableau mini,
  `Món đã gom 7 điểm · ×2 · 4 lá` + 4 lá tableau (có lá Đũa) mỗi lá `×1`,
  banner `Đã chọn 2/2 lá — đũa sẽ quay lại tay bạn.`, panel phải Dumpling +
  `Dumpling — 1/2/3/4/5+ lá = 1/3/6/10/15 điểm.`, nút `Chọn 2 lá` (vàng) +
  nút toggle xanh ngọc `Dùng đũa ✓` (trạng thái đang bật) + link `Hủy, chọn 1 lá`.
  Toàn bộ ngữ cảnh bàn (đối thủ, điểm, tableau, header vòng) **vẫn giữ nguyên**.
- **Wait (live):** `Vòng 1/3 ←`, `28s`, chip đối thủ giữ nguyên, `Món đã gom · 0 điểm · ×0 —`
  (có tick xanh ✓ ở đầu dòng), tay bài biến mất, panel giữa hiện lá đã chọn lớn
  (`Đã chọn Egg Nigiri`) + 3 avatar (1 tick xanh, còn lại chờ) +
  `Khi đủ người, cả bàn lật bài và chuyển tay cùng lúc.`, panel phải `Lá đã chọn` +
  nút `Chọn lá này` mờ đi (disabled). **Không có** dòng đếm `Còn N người chưa chọn`,
  **không có** dòng tên `Bơ đang chọn…`.

## 4. Mismatch (theo màn, mức độ)

### Màn Chọn lá

- **P1 — CAO — Thiết kế tràn viewport, nút CTA bị cắt.** scrollH 860 > 800: `Chọn lá này` và
  `Dùng đũa` chỉ thấy mép trên ở đáy màn hình; người dùng phải scroll mới bấm được.
  Live vừa khít 800/800, nút `Chọn lá này` thấy đủ, phát sáng. Vi phạm ranh giới PO
  "màn hình vừa 1 viewport, không scroll". Nguyên nhân nhìn thấy được: quạt 5 lá trang trí
  dưới panel trái + cột phải quá cao. (Cùng lỗi tràn ở cả 3 màn — xem thêm P6/C4/W3.)
- **P2 — TRUNG — Thiết kế dùng chữ diễn giải trạng thái, live dùng hiệu ứng.**
  Thiết kế: chip đối thủ ghi chữ `Đã chọn` / `Đang chọn…`, phụ đề `Giữ một lá, chuyền phần còn lại
  cho người bên cạnh.` Live: chip chỉ hiện `—` / tick xanh / viền vàng, không có câu hướng dẫn lượt.
  Theo PO "bớt chữ, hiệu ứng thay diễn giải" thắng file thiết kế: bỏ phụ đề hướng dẫn và chữ
  `Đang chọn…`, giữ trạng thái bằng viền/tick như live.
- **P3 — TRUNG — Thanh hint xanh lá là tính năng không có trong live, diễn đạt chưa đúng luật.**
  Thiết kế: `Cá hồi: 2 điểm, bạn đang có Wasabi nên nigiri này ×3 = 6 điểm.`
  Live không có thanh hint theo ngữ cảnh nào — panel phải chỉ hiện mô tả luật chung của lá đang chọn
  (`Egg Nigiri — 1 điểm — ×3 nếu chấm wasabi.`). Ngoài ra câu hint nói "đang có Wasabi nên ×3" là
  chưa chính xác: luật thật là nigiri phải được **đặt LÊN lá Wasabi** mới ×3 (wasabi nằm trên bàn
  không tự nhân 3 nigiri chọn sau). Nếu giữ tính năng này thì câu phải là dạng
  "đặt Cá hồi lên Wasabi để ×3 = 6 điểm", và chỉ hiện khi wasabi còn trống.
- **P4 — TRUNG — Nút `Dùng đũa` đặt sai chỗ so với live.**
  Thiết kế đặt `Dùng đũa` thành nút thứ hai dưới tay bài, cạnh `Chọn lá này`.
  Live không có nút này ở màn chọn: khi đũa đã nằm trên bàn, nút toggle `Dùng đũa ✓` (xanh ngọc)
  nằm trong panel phải, cùng chỗ với nút xác nhận (xem ảnh live-chopsticks).
  Thiết kế vẽ tableau có lá Đũa (lá thứ 6) nên `Dùng đũa` khả dụng là đúng, nhưng vị trí + dạng
  (nút thường thay vì toggle có trạng thái bật) khác live.
- **P5 — THẤP — Lá tay bài thiếu tag giá trị như live.**
  Live in tag nhỏ dưới mỗi lá: `2đ·×3` (Cá hồi), `3 lá=10đ` (Sashimi), `1→15đ` (Dumpling),
  `nhiều+6·ít−6` (Pudding). Thiết kế chỉ có số trên vài lá (Cá hồi `2`, Maki `3`, Trứng `1`),
  Sashimi/Dumpling/Pudding/Tempura không có tag giá trị — người chơi mới không đọc được điểm
  ngay trên lá như live.
- **P6 — THẤP — Viền vàng trên chip đối thủ: ý nghĩa chưa kiểm chứng.**
  Thiết kế gán viền vàng = `Đang chọn…` (Bơ). Live cũng có viền vàng trên chip đối thủ
  (Mít, ảnh live-pick) nhưng không chú thích nghĩa gì — có thể là người nhận tay bài chuyền tới,
  không phải "đang chọn". Không tự gán nghĩa khi làm theo thiết kế; cần PO/dev xác nhận
  viền vàng live nghĩa là gì rồi mới vẽ nhãn.

### Màn Dùng đũa

- **C1 — CAO — Thiết kế bỏ toàn bộ ngữ cảnh bàn, live giữ nguyên.**
  Thiết kế chỉ còn banner + tay bài + 2 nút; mất header `Vòng 2/3`, mất chip đối thủ + điểm,
  mất tableau `Món đã gom`. Live khi dùng đũa KHÔNG đổi màn: vẫn `Vòng 2/3 ←`, chip đối thủ
  (Mít 11đ, Bơ 10đ + icon tableau mini), tableau `7 điểm · ×2 · 4 lá` — chỉ đổi panel phải
  (thêm toggle `Dùng đũa ✓`, nút thành `Chọn 2 lá`) + banner `Đã chọn 2/2 lá`.
  Người chơi dùng đũa vẫn cần thấy điểm/đối thủ/tableau để quyết định chọn 2 lá nào.
- **C2 — CAO — Nút `Hủy, chọn 1 lá` bị cắt khỏi viewport** (cùng lỗi tràn P1: scrollH 860).
  Live hiện đủ cả ba: `Chọn 2 lá` + `Dùng đũa ✓` + link `Hủy, chọn 1 lá`.
- **C3 — TRUNG — Thiếu chỉ báo trạng thái toggle như live.**
  Live có nút toggle xanh ngọc `Dùng đũa ✓` cho thấy chế độ đũa đang BẬT (bấm lại để tắt).
  Thiết kế chỉ có tiêu đề `Dùng đũa` + banner `Đã chọn 2/2 lá`, không có trạng thái bật/tắt
  nhìn thấy được; cách duy nhất để thoát chế độ là nút `Hủy` (đang bị cắt — xem C2).
- **C4 — THẤP — Phụ đề diễn giải bằng chữ.**
  `Lấy hai lá trong một lượt, trả đũa lại tay bài.` — live không có câu này; trạng thái đã được
  banner `Đã chọn 2/2 lá — đũa sẽ quay lại tay bạn.` + toggle nói lên. Theo PO thì bỏ phụ đề.
  (Nội dung câu thì đúng luật: đũa quay lại tay bài rồi chuyền đi.)

### Màn Chờ

- **W1 — CAO — Thiết kế bỏ toàn bộ ngữ cảnh bàn, live giữ nguyên.**
  Giống C1: thiết kế mất header `Vòng 2/3`, chip đối thủ, tableau. Live khi chờ vẫn hiện
  `Vòng 1/3 ←`, chip đối thủ, `Món đã gom · 0 điểm · ×0 —` (kèm tick xanh ✓ vì bạn đã chọn xong),
  panel phải `Lá đã chọn` + nút `Chọn lá này` mờ đi. Thiết kế chỉ còn lá đã chọn + avatar.
- **W2 — TRUNG — Thiết kế thêm chữ đếm + tên người đang chọn, live không có.**
  Thiết kế: `Còn 1 người chưa chọn.` + `Bơ đang chọn…`. Live: không đếm số người còn lại,
  không nêu tên ai đang chọn — chỉ có tick xanh trên avatar người đã xong + câu chung
  `Khi đủ người, cả bàn lật bài và chuyển tay cùng lúc.` Theo PO (hiệu ứng thay chữ):
  bỏ hai dòng chữ, giữ trạng thái bằng tick/viền trên avatar như live.
- **W3 — THẤP — Tràn 60px (scrollH 860).** Màn chờ không có CTA nên ít nghiêm trọng hơn P1/C2,
  nhưng trang vẫn scroll được (quạt lá trang trí dưới panel trái bị cắt ngang thân lá).
  Live vừa khít 800/800.
- **W4 — THẤP — Khác chữ một từ, không ảnh hưởng:** thiết kế `…chuyền tay cùng lúc.`,
  live `…chuyển tay cùng lúc.` Giữ theo live (`chuyển tay`).

### Chung cả 3 màn (thiết kế)

- **G1 — TRUNG — Panel trái trống + quạt lá trang trí bị cắt.**
  Panel trái chỉ có tiêu đề + phụ đề + quạt 5 lá (giống hệt cả 3 màn, kể cả màn chờ —
  đang chờ mà vẫn khoe quạt lá chơi được thì hơi lệch ngữ cảnh). Quạt lá bị cắt ngang ở đáy
  viewport và góp phần gây tràn 60px. Chưa có tranh minh hoạ lớn (đã ghi nhận, không vẽ thêm);
  khi bổ sung tranh thì nên thay quạt lá này, đừng cộng thêm chiều cao.
- **G2 — THẤP — Thiếu cụm tiện ích + Chat có trong live.**
  Live có góc phải trên (tai nghe, mic, loa, `?`, `VI|EN`) và thanh `Chat · Nhắn tin cho bàn…`
  ở mọi màn. Thiết kế 3 màn đều không vẽ. Nếu pattern laptop cố tình bỏ voice/chat thì cần
  PO chốt rõ; nếu không thì đây là thiếu sót so với live.
- **G3 — THẤP — Bố cục tổng thể khác live (ghi nhận, không phải lỗi sai một element).**
  Thiết kế theo pattern cột 520px + panel trái; live laptop là layout toàn màn hình
  (trái: đối thủ + tableau; phải: panel lá đang chọn; dưới: tay bài full-width; giữa trống lớn).
  Vì pattern cột 520px là yêu cầu đã chốt cho màn laptop mới nên không tính là mismatch,
  nhưng cần biết: làm theo thiết kế sẽ cho ra màn laptop nhìn khác hẳn live hiện tại
  (đặc biệt khoảng trống giữa màn hình của live sẽ biến mất, thay bằng panel trái tiêu đề lớn).
- **G4 — Không vi phạm ranh giới PO trong 3 màn này:** không vẽ bot, không vẽ flow ready-up,
  không có panel `Diễn biến`. Đạt.

## 5. Số liệu trong thiết kế đối chiếu luật thật (Sushi Go! Gamewright)

Luật chuẩn: 108 lá, 2–5 người, 3 vòng draft đồng thời, chuyền trái (vòng 2 chuyền phải **chỉ khi**
bật toggle, mặc định tắt); wasabi chấm **bắt buộc** (nigiri đặt lên wasabi mới ×3);
đũa phải nằm **trên bàn** mới dùng được; tempura 5/cặp, sashimi 10/3 lá, há cảo 1/3/6/10/15,
nigiri trứng 1 / cá hồi 2 / mực 3 (×3 khi chấm wasabi), maki nhiều nhất 6 / nhì 3 (hòa chia),
pudding nhiều nhất +6 / ít nhất −6 (2 người: không phạt ít nhất); chia 10/9/8/7 lá
(2/3/4/5 người); **không có bots**.

| Số trong thiết kế | Đối chiếu | Kết luận |
|---|---|---|
| Tempura `2 lá = 5đ` | Đúng | Giữ |
| Cá hồi `2đ · ×3 wasabi` | Đúng (nigiri cá hồi 2đ, ×3 khi đặt lên wasabi) | Giữ |
| Wasabi `nigiri sau ×3` | Đúng, với điều kiện nigiri đặt LÊN wasabi | Giữ, nhưng hint bar (P3) diễn đạt chưa đủ điều kiện này |
| Pudding `nhiều +6, ít −6` | Đúng với 3–5 người (thiết kế vẽ 4 người) | Giữ; ngoại lệ 2 người (không phạt ít nhất) không cần ghi ở màn 4 người |
| Maki `nhất +6, nhì +3` | Đúng (hòa chia — thiết kế không ghi, chấp nhận được) | Giữ |
| `Vòng 2/3 — Chuyền sang phải →` (cả 3 màn) | **Có điều kiện:** vòng 2 chỉ chuyền phải khi lobby bật toggle chuyền-phải-vòng-2; mặc định TẮT → vòng 2 vẫn chuyền trái (live mặc định: toggle tắt). Thiết kế vẽ chuyền phải mà không ghi điều kiện | **Giữ số thật:** mặc định là chuyền TRÁI ở vòng 2; nếu giữ `Chuyền sang phải` thì đó là trạng thái khi toggle đã bật, phải lấy đúng từ state phòng chứ không vẽ cứng |
| Tay bài 7 lá ở màn Pick (vòng 2, 4 người) | Khớp: 4 người chia 8 lá, sau 1 lượt chọn còn 7 | Giữ (không sai) |
| Tableau `Món đã gom 6 lá · 11 điểm` (vòng 2, 4 người) | **Không khớp:** sau vòng 1 với 4 người, tableau phải có 8 lá (8 lượt chọn), trừ đũa đã dùng thì 7; 6 lá chỉ xảy ra nếu đã dùng đũa 2 lần trong vòng 1 mà thiết kế không thể hiện. Điểm 11 cũng không đối chiếu được từ 6 lá vẽ được (trong đó có Wasabi + Đũa = 0đ, Tempura lẻ = 0đ) | **Giữ số thật:** tableau vòng 2 với 4 người = 8 lá (trừ đũa đã dùng); sửa số lá + tính lại điểm theo đúng các lá vẽ |
| Tay bài 6 lá ở màn Chopsticks (vòng 2) | Khớp: 8 lá − 2 lượt chọn = 6 (và đã chọn 2/2 trong lượt này) | Giữ |
| Điểm đối thủ Mít 9 / Bơ 12 / Sóc 7 (vòng 2) | Không kiểm chứng được từ tableau mini vẽ kèm (chỉ là icon minh hoạ) | Số minh hoạ, không kết luận sai; khi làm thật phải lấy từ state game |
| Banner đũa: `Đũa sẽ quay lại tay bạn và được chuyền cho người kế tiếp.` | Đúng luật (đũa trở lại tay bài rồi chuyền đi) | Giữ |
| Không có bot / ready-up | Đúng luật và đúng ranh giới PO | Giữ |

## 6. Lỗi của LIVE phát hiện thêm khi đối chiếu (không thuộc 3 màn thiết kế, báo để dev biết)

- **L1 — TRUNG (live): tag mô tả dưới lá trong panel phải bị cắt chữ ở laptop.**
  Thấy ở cả 3 ảnh live: Trứng `1 điểm — ×3 nếu c…` (đáng ra `…nếu chấm wasabi.`),
  Dumpling `1/2/3/4/5+ lá = 1/3…` (đáng ra `= 1/3/6/10/15 điểm.`).
  Thiết kế vẽ tag này đầy đủ (`2đ · ×3 wasabi`) — thiết kế đúng hơn live ở điểm này.
- **L2 — THẤP (live, chưa chắc chắn): lá chọn thứ 2 khó thấy viền vàng.**
  Ảnh live-chopsticks: banner ghi `Đã chọn 2/2 lá` nhưng mắt thường chỉ thấy rõ viền vàng
  trên Dumpling; lá thứ hai không thấy rõ viền. Có thể do góc chụp/animation — cần nhìn lại
  một lượt đũa khác trước khi kết luận.
- **L3 — THẤP (live): khoảng trống giữa màn hình rất lớn ở màn chọn/chờ** (tableau chỉ chiếm
  góc trái trên, tay bài ở đáy, giữa trống ~55% màn hình). Không phải lỗi chức năng, nhưng là
  khác biệt bố cục lớn nhất so với thiết kế cột 520px + panel trái.
- **L4 — Ghi chú probe (không ảnh hưởng người chơi): live render 2 bản testid song song.**
  Nút xác nhận có bản phone `confirm-pick-btn` nằm trong cây DOM ẩn (rect 0×0) và bản laptop
  `confirm-pick-btn-lg` mới là nút vàng thấy được. `querySelector` trả về bản ẩn trước nên
  script probe cũ (`verify-sushi-go.mjs`, dùng `confirm-pick-btn` + `offsetParent` check)
  không bấm được nút xác nhận ở viewport laptop — 2 probe đầu của phiên này đã thất bại vì vậy
  (0 ảnh, game chỉ tiến triển nhờ timer auto-pick 30s), probe v4 dùng bản `-lg` visible mới
  chụp đủ 3 trạng thái trong 41 giây. Dev nên bỏ testid trùng hoặc đổi tên bản ẩn để tránh
  nhầm lẫn cho automation sau này.

## 7. Kết luận nhanh cho PM

- Thiết kế đúng luật ở hầu hết số liệu (tempura, maki, pudding, wasabi, đũa, chia bài);
  2 chỗ phải sửa theo số thật: **(a)** `Chuyền sang phải` ở vòng 2 là có điều kiện theo toggle
  (mặc định chuyền trái); **(b)** tableau vòng 2 với 4 người phải là 8 lá (trừ đũa đã dùng),
  không phải 6 lá — tính lại điểm theo đúng lá vẽ.
- Vấn đề lớn nhất của thiết kế: **tràn 60px ở cả 3 màn** (CTA bị cắt), **bỏ ngữ cảnh bàn**
  ở màn đũa + màn chờ (mất đối thủ/điểm/tableau mà live vẫn giữ), và **dùng chữ diễn giải**
  (`Đang chọn…`, `Còn 1 người chưa chọn.`, phụ đề hướng dẫn) trái PO "hiệu ứng thay diễn giải".
- Không có bot / ready-up / panel Diễn biến trong thiết kế — đúng ranh giới PO.
