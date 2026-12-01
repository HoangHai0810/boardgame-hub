# Audit — Coup laptop: 3 màn mới (chặn / đổi bài / chọn mục tiêu)

- Ngày: 2026-12-01. Worker audit (chỉ đối chiếu, không sửa code, không deploy).
- Thiết kế: `loop/design-coup-laptop/01-block-laptop.png`, `02-exchange-laptop.png`,
  `03-target-laptop.png` + `NOTES.md` (đã xem bằng mắt).
- Live: `client/dist` serve trên 4173, bundle `index-Cj_DDVMs.js` đã kiểm bằng curl
  trước khi probe (server đang chạy sẵn, không cần khởi động lại).
- Probe: Playwright chromium-1254 + broker aedes local (port 9042), phòng 3 người
  VA/VB/VC, viewport **1280×800**. Script:
  `~/workspace/ct-harness/check/coup-laptop-audit-probe.mjs` (phiên 1) và
  `coup-laptop-audit-probe2.mjs` (phiên 2, bổ sung).
- Ảnh live: `loop/coup-laptop-live/` — `live-block-laptop.png`,
  `live-exchange-laptop.png`, `live-target-laptop.png` (+ 2 ảnh bổ sung, xem §5).

## Kết luận trước (đọc 1 đoạn là đủ)

**GIỮ layout live (modal nổi trên bàn) ở cả 3 màn. KHÔNG rebuild theo file thiết kế.**
File thiết kế là màn hình riêng chia đôi 50/50, cao 860px — tự vi phạm quy tắc PO
"vừa 1 viewport, không scroll" ở cả 3 màn (tràn 60px, nút dưới cùng bị cắt hoặc nằm
dưới fold). Live đã vừa màn hình ở cả 3 trạng thái (đo được `scrollHeight = 800 =
innerHeight`, `scrollWidth = 1280`, không tràn ngang/dọc) mà vẫn giữ đủ ngữ cảnh bàn
(xu của bạn, Kho bạc, số lá Triều đình, log ván, tay bài, chat). Những gì nên lấy từ
thiết kế chỉ là 2–3 ý nhỏ (xem danh sách sửa §6), không phải bố cục.

## Số liệu đã đối chiếu với game thật (không copy số sai)

- Bộ bài: 15 lá (5 nhân vật × 3). Đầu ván chia 2 lá × 3 người = 6 → Triều đình còn 9.
  Live hiện "Triều đình · 9" ✓. Sau Ambassador rút 2 lá → còn 7, live hiện
  "Triều đình · 7" ✓.
- Đổi bài Ambassador: rút 2, giữ 2 trong 4 lá ✓ (live: "Giữ 2 lá · Đã chọn n/2").
- Coup: 7 xu ✓ (live: "Đảo chính −7"); Ám sát: 3 xu ✓ (live: "Ám sát −3").
- Ngân khố = 50 − tổng xu trên bàn, kiểm đủ 4 lần chụp:
  - block (phiên 1): 5 + 0 + 2 = 7 → Kho bạc 43 ✓
  - block-target (phiên 2): 3 + 2 + 2 = 7 → Kho bạc 43 ✓
  - exchange: 2 + 3 + 5 = 10 → Kho bạc 40 ✓
  - target: 8 + 1 + 3 = 12 → Kho bạc 38 ✓
- Số liệu thiết kế: màn 03 tự nhất quán (8 xu − 7 = còn 1 xu ✓). Màn 01 ghi
  "Bơ trả 3 xu" với Bơ 7 xu là khớp; nhưng màn 01 **không hiện xu của người bị ám
  sát và không hiện Kho bạc** nên không kiểm chứng được tổng — đó là thiếu sót của
  thiết kế, không phải của live.

## Quy ước mức độ

- **CAO**: sai luật/số liệu, che mất quyết định, hoặc vi phạm "vừa 1 màn hình".
- **TRUNG**: đọc sai/khó đọc, nhãn thiếu, bố cục lệch rõ, sai nội dung hiển thị.
- **THẤP**: khác biệt thẩm mỹ, thiếu thông tin phụ, hoặc ý hay tùy chọn.

---

## Màn 01 — Bị ám sát: chặn / thách thức / chấp nhận

Thiết kế `01-block-laptop.png` vs live `live-block-laptop.png` (góc nhìn người
**không phải mục tiêu** — VB, chỉ có Thách thức/Bỏ qua, đúng luật vì chỉ mục tiêu
mới được chặn) và `live-block-target-laptop.png` (góc nhìn **mục tiêu thật** — VA,
"**BẠN BỊ NHẮM**", đủ 3 nút). Hai ảnh live này khác nhau là đúng, đừng nhầm.

| # | Mức | Element | Thiết kế | Live | Kết luận |
|---|-----|---------|----------|------|----------|
| 1.1 | **CAO** | Fit 1 màn hình | Cao thật 860px: nút "Thách thức Bơ" chỉ thấy nửa trên, nút "Chấp nhận" nằm hẳn dưới fold — 2/3 lựa chọn chính bị cắt/khuất, phải cuộn 60px | Vừa khít 800px (`scrollHeight = 800`), cả 3 nút đều thấy đủ trong modal | **GIỮ live.** Thiết kế tự vi phạm quy tắc PO, không áp bố cục này |
| 1.2 | **CAO** | Tay bài của người quyết định ("Bài của bạn") | **Không có.** Chỉ thấy lá ASSASSIN của đối thủ — người chơi không biết mình có Contessa hay không thì không thể quyết chặn/thách thức | Có, ngay trong modal: "Bài của bạn" hiện 2 lá (VD: DUKE + CONTESSA; ở ảnh target: ASSASSIN + CONTESSA) | **GIỮ live.** Đây là thông tin quyết định, thiết kế thiếu là lỗi thiết kế |
| 1.3 | **TRUNG** | Nhãn nút Chặn | Nút vàng full-width, nhãn đầy đủ "Chặn — tôi là Contessa" | 3 nút xếp **1 hàng** trong modal nên nút giữa quá hẹp: nhãn "Chặn — tôi là Contessa" **bị cắt chỉ còn "Chặn — tôi là"** (đọc bằng mắt ở `live-block-target-laptop.png`; innerText đủ nhưng hiển thị thiếu) | **Sửa live theo hướng thiết kế:** xếp 3 nút dọc full-width (như thiết kế) hoặc rút nhãn thành "Chặn bằng Contessa". Đây là lỗi live rõ nhất trong 3 màn |
| 1.4 | **TRUNG** | Tiêu đề lượt chơi | Header ghi "Mít đang chơi" trong khi người hành động là **Bơ** (Bơ trả 3 xu ám sát) — sai lượt chơi; nếu người xem là Mít (nạn nhân) thì đây là lượt của Bơ, không phải Mít | Ghi đúng: log "VC Ám sát → VA" / "VA Ám sát — chờ mọi người phản ứng", người đang chơi có viền vàng | Lỗi nội dung của file thiết kế, **không áp** |
| 1.5 | THẤP | Xu bản thân + Kho bạc | Không hiện (chỉ 3 thẻ đối thủ: Mít 4, Bơ 7, Sóc 1) | Luôn hiện: "N xu của bạn" + "Kho bạc N" (đã kiểm khớp công thức 50 − Σ) | GIỮ live |
| 1.6 | THẤP | Timer | Chỉ có thanh vàng, **không có số giây** | Có số giây rõ: vòng tròn "59" + "Còn 59 giây để phản ứng" + thanh vàng | GIỮ live (rõ hơn thiết kế) |
| 1.7 | THẤP | Thẻ giải thích "Có dám tố không?" | Không có | Có, nhưng **bị modal đè lên ~45px ở mép phải**, chữ mép phải bị cắt một phần (thấy mảnh chữ ở mép modal trong cả 2 ảnh block) | Sửa live: dời thẻ sang trái hoặc ẩn khi modal mở (xem §6.2) |
| 1.8 | THẤP | Diễn giải hậu quả | Đoạn văn: "Nếu không phản ứng, bạn mất 1 ảnh hưởng. Chặn bằng Contessa: Bơ có thể thách thức bạn." | Không có đoạn văn này; thay bằng gợi ý kết quả thách thức "❌ Sai · Bạn −1 lá / ✅ Đúng · VC −1 lá" + nhãn nút ("Chấp nhận" = chịu ám sát) | Chấp nhận được, đúng tinh thần PO "bớt chữ, hiệu ứng thay diễn giải". Không sửa |

**Điểm thiết kế làm tốt và live đã có tương đương:** cảnh báo "BẠN BỊ NHẮM"
(live có, kèm trích dẫn tuyên bố `VC nói: "Tôi là Assassin"` + `Ám sát −3 → VA`,
thậm chí rõ hơn); lá ASSASSIN viền đỏ (live có lá ASSASSIN nhỏ đầu modal);
3 lựa chọn Chặn/Thách thức/Chấp nhận (live đủ cả 3 ở góc mục tiêu).

**Tổng màn 01: CAO 2 · TRUNG 2 · THẤP 4.**

---

## Màn 02 — Trao đổi bài (Ambassador): chọn 2 lá giữ

Thiết kế `02-exchange-laptop.png` vs live `live-exchange-laptop.png` (chưa chọn,
"Đã chọn 0/2", nút "Giữ các lá này" mờ chưa bật) và
`live-exchange-selected-laptop.png` (đã chọn 2/2, nút vàng bật).

| # | Mức | Element | Thiết kế | Live | Kết luận |
|---|-----|---------|----------|------|----------|
| 2.1 | **CAO** | Fit 1 màn hình | Cao thật 860px: nút "Giữ 2 lá đã chọn" chạm đúng mép viewport, bị cắt nhẹ | Vừa khít 800px, modal gọn, nút thấy đủ (mờ khi 0/2, vàng đậm khi 2/2) | **GIỮ live** |
| 2.2 | **TRUNG** | Trạng thái "trả" | **Không nhất quán nội bộ:** lá trả CONTESSA nền đỏ sẫm, lá trả ASSASSIN xám hẳn — cùng một trạng thái mà trông khác nhau | Nhất quán: mọi lá chưa giữ đều nhãn "· trả"; lá giữ có viền teal + nhãn "· giữ" (ảnh selected: CAPTAIN + AMBASSADOR viền teal, "Lá của bạn · giữ") | **GIỮ live** |
| 2.3 | THẤP | Lưới lá bài | Lưới 2×2 cân đối | 4 lá xếp kiểu **3+1** (lá thứ 4 lẻ một hàng dưới), vẫn vừa màn hình nhưng hơi lệch | Có thể sửa live sang 2×2 (ưu tiên thấp, §6.5) |
| 2.4 | THẤP | Viền lá được giữ | Viền vàng | Viền teal/xanh lá + nhãn "· giữ" | Cả hai đều rõ; **giữ teal** cho nhất quán hệ thống live, không cần đổi sang vàng |
| 2.5 | THẤP | Chữ hướng dẫn | "Chọn 2 lá để giữ lại. 2 lá còn lại trả về bộ bài và được xáo." + "Đã chọn 2/2. Chạm vào lá để đổi lựa chọn." | Chỉ "Giữ 2 lá · Đã chọn n/2" + nhãn giữ/trả từng lá; không có câu giải thích trả/xáo và "chạm để đổi" | Theo PO bớt chữ, live đủ (nhãn "trả" đã nói lên việc trả bài). Không sửa |
| 2.6 | THẤP | Ngữ cảnh bàn (xu, kho, bộ bài) | Không có (không xu, không Kho bạc, không số lá Triều đình) | Giữ đủ: "2 xu của bạn", "Kho bạc 40", "Triều đình · 7" (sau khi rút 2 lá: 9 − 2 = 7 ✓) | GIỮ live |

**Điểm live đúng, thiết kế đúng:** nhãn từng lá "Lá của bạn · giữ/trả" /
"Lá mới · giữ/trả" — hai bên giống hệt nhau; tên + công năng từng lá khớp
(DUKE "Thu thuế +3", CONTESSA "Chặn Ám sát", CAPTAIN "Trộm 2 xu",
ASSASSIN "Ám sát −3 xu"); tiêu đề "Trao đổi với Triều đình" tương đương
"Đại sứ đổi bài / Ambassador · rút 2 lá".

**Tổng màn 02: CAO 1 · TRUNG 1 · THẤP 4.**

---

## Màn 03 — Chọn mục tiêu Coup (trả 7 xu)

Thiết kế `03-target-laptop.png` vs live `live-target-laptop.png`
(VB có 8 xu, bấm "Đảo chính", modal "Chọn người chơi: / Đảo chính −7").

| # | Mức | Element | Thiết kế | Live | Kết luận |
|---|-----|---------|----------|------|----------|
| 3.1 | **CAO** | Fit 1 màn hình + nút Hủy | Cao thật 860px: nút **"Hủy" — lối thoát duy nhất — nằm hẳn dưới fold** | Vừa khít 800px; "Xác nhận" + "Hủy" xếp cạnh nhau, cả hai đều thấy | **GIỮ live.** Thiết kế giấu nút thoát là lỗi nặng nhất của màn này |
| 3.2 | **TRUNG** | Bố cục cột phải | Khoảng trống lớn **~250px** giữa thanh thông tin và nút dưới cùng; nội dung dồn nửa trên, bố cục lệch | Modal gọn, không khoảng trống thừa; danh sách 2 mục tiêu + 2 nút sát nhau | **GIỮ live** |
| 3.3 | THẤP | Dòng số học sau Coup | Có, ý hay: "Sau khi đảo chính, bạn còn 1 xu. Bơ sẽ chọn lá để lật." | Không có dòng này; nhưng số học vẫn thấy được: "8 xu của bạn" + "Đảo chính −7" | **Lấy ý này từ thiết kế:** thêm 1 dòng nhỏ "Sau khi đảo chính, bạn còn N xu." (§6.3, ưu tiên thấp) |
| 3.4 | THẤP | Dòng luật Coup | "Trả 7 xu để buộc 1 người mất 1 ảnh hưởng. Không ai chặn hay thách thức được." | Không có; chỉ có "Đảo chính −7" ở header modal | Chấp nhận được theo PO bớt chữ (luật nằm trong trợ giúp "?"). Không bắt buộc |
| 3.5 | THẤP | Ngữ cảnh bàn (kho, bộ bài) | Không có Kho bạc, không số lá Triều đình | Có: "Kho bạc 38", "Triều đình · 9" | GIỮ live |
| 3.6 | THẤP (chưa kiểm chứng) | Trạng thái nút Xác nhận | Nút "Đảo chính Bơ" chỉ hiện khi đã chọn Bơ (có tick) | Nút "Xác nhận" trông như đang bật (hồng đậm) **dù chưa chọn mục tiêu nào** trong ảnh chụp; chưa thử bấm khi chưa chọn nên chưa biết có chặn hay không | Worker sửa kiểm tra: chưa chọn thì "Xác nhận" phải mờ/disabled (§6.4) |

**Điểm hai bên tương đương:** hàng mục tiêu (avatar + tên + xu + số ảnh hưởng còn
lại) — live: VA "1 xu · 🃏 2", VC "3 xu · 🃏 1"; thiết kế: "Mít — 4 xu · còn 2
ảnh hưởng" v.v. Live dùng ký hiệu 🃏 thay chữ "còn N ảnh hưởng", đúng tinh thần PO.
Hàng được chọn: thiết kế viền đỏ + tick trắng; live chưa chụp được trạng thái đã
chọn (probe chọn xong bấm xác nhận ngay) — worker sửa tự kiểm tra selected-row
có viền/tick rõ không.

**Tổng màn 03: CAO 1 · TRUNG 1 · THẤP 4.**

---

## Tổng hợp

| Màn | CAO | TRUNG | THẤP |
|-----|-----|-------|------|
| 01 — Bị ám sát (chặn/thách thức) | 2 | 2 | 4 |
| 02 — Đổi bài Ambassador | 1 | 1 | 4 |
| 03 — Chọn mục tiêu Coup | 1 | 1 | 4 |
| **Tổng** | **4** | **4** | **12** |

**Quyết định layout (áp cho cả 3 màn): GIỮ live — modal nổi trên bàn.**

- Thiết kế chia đôi 50/50 (không phải cột 520px + panel trái như pattern) với panel
  trái trang trí (quạt 5 lá bị cắt nửa ở mép dưới) đẩy nội dung lên 860px → tràn
  60px ở cả 3 màn. Đây là lỗi của file thiết kế, không phải lỗi render.
- Live giữ được ngữ cảnh bàn sau modal (xu, Kho bạc, Triều đình, log, tay bài,
  chat) — thiết kế màn hình riêng làm mất toàn bộ ngữ cảnh này.
- Chỉ lấy từ thiết kế: nút dọc full-width (màn 01), dòng "còn N xu" (màn 03),
  lưới 2×2 (màn 02, tùy chọn). Mọi điểm còn lại: live đã đúng hoặc hơn.

## 6. Việc sửa đề xuất (theo thứ tự ưu tiên, cho worker sửa)

1. **[TRUNG — màn 01] Nhãn nút "Chặn — tôi là Contessa" bị cắt.** Trong modal
   phản ứng của mục tiêu, 3 nút đang xếp 1 hàng nên nút Chặn chỉ hiện
   "Chặn — tôi là". Sửa: xếp 3 nút dọc full-width (như thiết kế xếp dọc) hoặc
   rút nhãn thành "Chặn bằng Contessa". Kiểm chứng bằng mắt ở 1280×800: cả 3
   nhãn phải đọc đủ.
2. **[THẤP — màn 01] Thẻ "Có dám tố không?" bị modal đè mép phải.** Dời thẻ
   sang trái / thu hẹp / ẩn khi modal phản ứng mở. Kiểm chứng: không còn mảnh
   chữ bị cắt ở mép modal.
3. **[THẤP — màn 03] Thêm dòng "Sau khi đảo chính, bạn còn N xu."** dưới danh
   sách mục tiêu (N = xu hiện tại − 7, tự tính). Một dòng, không thêm đoạn văn.
4. **[THẤP — màn 03] Kiểm tra disabled state của "Xác nhận".** Chưa chọn mục
   tiêu thì nút phải mờ/không bấm được (hiện trông như đang bật). Nếu đã disabled
   mà chỉ trông giống bật thì sửa style; nếu bấm được khi chưa chọn thì sửa logic.
5. **[THẤP — màn 02] Xếp 4 lá đổi bài thành lưới 2×2** thay vì 3+1 hiện tại.
6. **[Không sửa] Các lỗi của riêng file thiết kế — đừng áp:** tràn viewport
   60px ở cả 3 màn; màn 01 thiếu "Bài của bạn" và sai lượt chơi ("Mít đang chơi"
   trong khi Bơ hành động); màn 01/02/03 thiếu xu bản thân / Kho bạc / số lá
   Triều đình; màn 02 hai kiểu "trả" không nhất quán; màn 03 khoảng trống ~250px
   và nút "Hủy" dưới fold. Live đã đúng ở tất cả các điểm này.

## 7. Ghi chú phương pháp & giới hạn

- Cả 3 trạng thái chính đều chơi tới được trong **phiên 1** (room XA4TX); phiên 2
  bổ sung góc mục tiêu thật của màn 01 và trạng thái đã chọn 2/2 của màn 02.
  Không trạng thái nào bị kẹt; không cần khởi động lại server 4173.
- Ảnh live đều chụp ở 1280×800, đo `scrollHeight = 800` (vừa màn hình).
- Chưa kiểm chứng: bấm "Xác nhận" khi chưa chọn mục tiêu (màn 03, §3.6) và
  selected-row (viền/tick) của hàng mục tiêu đã chọn — worker sửa tự kiểm tra.
- Bàn/lobby/kết quả laptop đã có từ trước, không nằm trong phạm vi audit này.
- Ảnh bổ sung (ngoài 3 ảnh bắt buộc): `live-block-target-laptop.png` (góc mục
  tiêu thật, có nút Chặn), `live-exchange-selected-laptop.png` (đã chọn 2/2).
