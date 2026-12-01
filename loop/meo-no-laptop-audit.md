# Audit: 4 màn laptop Mèo Nổ (thiết kế) vs live

- Thiết kế: `loop/design-project/Desktop-Meo-{Explode,Future,Insert,Nope}.dc.html`,
  render 1280×800 → `loop/design-meo-no-laptop/01–04-*.png` (+ `NOTES.md`,
  `design-text.json`).
- Live: bundle `index-DBRaEWyn.js` trên `http://127.0.0.1:4173/`, chơi thật
  bằng probe Playwright (Chromium 1254), 2 người thật (phone 390×844 host An
  + laptop 1280×800 Bình) + 3 bot, broker aedes riêng mỗi lần chạy.
  Ảnh live: `loop/design-meo-no-laptop/live-*.png` (+ `live-audit-log*.json`).
- Probe: `ct-harness/check/meo-no-laptop-audit-probe{,2,3,4,5}.mjs`.
  Không sửa code, không deploy, không commit.
- Tất cả ảnh dưới đây đều đã mở xem bằng mắt.

## Kết quả chơi thử (probe)

| Lần chạy | Diễn biến | Bắt được trạng thái |
|---|---|---|
| Run 1 (134s, tới HẾT VÁN) | 5 người, 10 lá đã đánh, 12 lần bốc, 51 lượt quét thấy cửa sổ Nope đang mở, 1 lần chặn bằng NOPE | explode **không Gỡ** (host An nổ, màn loại), peek (laptop), Nope (laptop+phone) |
| Run 2 (12s) | Chỉ bốc bài, 4 lần bốc | explode **có Gỡ** (laptop) + reinsert (laptop) |
| Run 3 (64s, tới HẾT VÁN) | 30 lần bốc, không ai rút được lá Xem trước | — (phone peek chưa bắt được) |
| Run 4 (12s) | Phone được chia sẵn lá Xem trước, đánh ngay | peek (phone) |
| Run 5 (71s, 14 lần bốc) | Chờ animation settle 1,6s rồi đo | peek phone **đã settle**: 3 lá nằm gọn trong 390px |

## Fit — thiết kế vs live (đo inner-container `getBoundingClientRect().bottom` sau `scrollTo(0,0)` + settle)

| Màn | Thiết kế 1280×800 | Live laptop 1280×800 | Live phone 390×844 |
|---|---|---|---|
| Chung | **860/800 — TRÀN 60px (cả 4 màn)** | — | — |
| Landing | — | 800/800 ✓ | 795/844 ✓ |
| Lobby 5 người | — | 476/800 ✓ | 835/844 ✓ |
| Bàn chơi | — | 642/800 ✓ | 686/844 ✓ |
| Bàn giữa ván | — | 662/800 ✓ | 705/844 ✓ |
| Trúng bom (có Gỡ) | 860/800, nút 2 bị cắt | **625/800 ✓** | 686/844 ✓ (bàn) |
| Trúng bom (không Gỡ) | — | 631/800 ✓ (bàn + flash đỏ) | **648/844 ✓** (màn loại) |
| Xem trước 3 lá | 860/800, nút bị cắt | **589/800 ✓** | **623/844 ✓** (đã settle) |
| Nhét bom | 860/800, không nút nào cắt | **668/800 ✓** | 716/844 ✓ (bàn) |
| Cửa sổ Nope | 860/800, "Luật các lá" bị cắt | **642/800 ✓** | **683/844 ✓** |

Kết luận fit: **live vừa hết ở cả 2 cỡ màn; thiết kế tràn cả 4 màn.**

## Số liệu đã kiểm (code + live)

- Bộ 50 lá: `buildDeck()` = 6 Gỡ + 24 lá hành động (6 loại × 4) + 20 mèo
  (5 loại × 4) = 50 ✓. Chia 7 lá gồm đúng 1 Gỡ ✓ (`deal()` trong
  `games/meo-no/logic.ts`). Mèo nổ = số người − 1 ✓ (ván 5 người, live hiện
  "Chồng còn 19 lá · 4 mèo nổ" ngay đầu ván: 50 − 35 đã chia + 4 bom = 19).
- Cửa sổ Nope 8s ✓ (live chạy đủ 8s; thiết kế ghi "Còn 8 giây" đúng số,
  nhưng live không hiện chữ đếm giây — xem CAO-1).
- 5 loại mèo phân biệt bằng màu nền + tên ✓: Mèo Bánh Kẹp #B45309, Mèo Cầu
  Vồng #DB2777, Mèo Dưa Hấu #15803D, Mèo Béo #7C4DBD, Mèo Khoai Tây #8A7B63
  (`CAT_VARIANT_COLORS`, `CAT_VARIANTS`).
- Tag ngắn trên lá hành động ở live ✓: Gỡ / Chặn / Bỏ / Xáo / Xem 3 / Bốc 2 /
  Xin 1 / Nổ!; lá mèo chỉ tên, không công năng trên mặt lá ✓ (ảnh tay bài
  live: "DEFUSE Gỡ", "NOPE Chặn", "MÈO BÁNH KẸP" không tag).
- Bot: **live CÓ bot thật** — lobby host có nút "Thêm bot"
  (`GameApp.tsx:962` `nightAction('addBot')`, `hostEngine.ts` + `games/meo-no/bots.ts`).
  4 màn thiết kế không vẽ lobby nên không có vấn đề "nút bot giả". Live
  lobby không có pill "sẵn sàng" hay nút xác nhận thừa.

## Mismatch

### CAO

**CAO-1 — Màn 04 (Nope) vẽ lại toàn bộ UI cũ mà live đã gỡ ở v58.1.**
Thiết kế: modal "Chặn lại? / Còn 8 giây" + thanh tiến trình + nút "⊘ KHÔNG!"
+ nút "Để nó qua" + đoạn giải thích dài + "Cửa sổ giữ mở 8 giây và sự kiện
này lưu trong Nhật ký." Live v58.1: **không còn modal/sheet nào** — chỉ một
đường line 3px trên bàn (ảnh `live-nope-laptop.png`: line tím dưới chip
người chơi) + lá NOPE trong tay phát sáng, chạm để chặn; không chữ "Chặn
lại?", không nút "Để nó qua"/"Bỏ qua", không chữ đếm giây. Đã kiểm bằng text:
live trong cửa sổ Nope không chứa "Chặn lại?", "Để nó qua", "KHÔNG!",
"Nhật ký". Đây là mismatch lớn nhất: áp thiết kế 04 như hiện tại = quay lại
UI đã cố tình bỏ.

**CAO-2 — Tên lá "KHÔNG!" trong cả 4 file thiết kế, vi phạm quy tắc đã chốt
(NOPE cả VI lẫn EN).** Quạt bài dưới mỗi màn ghi "KHÔNG! — Chặn 1 lá hành
động khi cửa sổ Không! đang mở."; màn 04 dùng "KHÔNG!" khắp nơi (tựa màn
"Cửa sổ Không!", "Một lá Không! có thể chặn bất kỳ lá nào.", "Bạn đang có
1 lá Không!", nút "⊘ KHÔNG!"). Live: tên lá là "NOPE" ở cả 2 locale
(`i18n.ts` `cardNope: 'NOPE'`), tag "Chặn". Các tên lá hành động khác trong
thiết kế cũng viết tiếng Việt ("BỎ LƯỢT", "GỠ BOM", "TẤN CÔNG", "XIN BÀI")
trong khi live giữ tên tiếng Anh ("Skip", "Defuse", "Attack", "Favor",
"See the Future", "Exploding Kitten") theo quyết định v40; chỉ tên 5 loại
mèo mới bản địa hoá.

**CAO-3 — Cả 4 màn thiết kế tràn viewport 800 (860/800, thừa 60px), nút
chính bị cắt.** Màn 01: nút thứ hai "Không có Gỡ bom — xem cảnh bị loại"
chỉ còn vệt ở mép dưới. Màn 02: nút "Đã rõ, quay lại bàn" chỉ còn vệt vàng
ở mép dưới. Màn 04: "Luật các lá" bị cắt ở mép dưới. Màn 03 không nút nào
bị cắt (chỉ quạt trang trí tràn). Live ở mọi trạng thái tương ứng đều vừa
(bảng fit trên). Thiết kế phải co lại ≤ 800.

**CAO-4 — Màn 01 vẽ nút "Không có Gỡ bom — xem cảnh bị loại": live không
có nút/khái niệm này.** Live khi trúng bom không có Gỡ: màn "MÈO NỔ! / Bạn
bị loại — ở lại xem nhé." chỉ có 1 nút "Xem tiếp ván" (ảnh
`live-explode-nodefuse-phone.png`); chuỗi "xem cảnh bị loại" không xuất
hiện ở đâu trong live. Kể cả khi sửa tràn (CAO-3), đừng giữ lại nút này.

### TRUNG

**TRUNG-1 — Thiết kế bỏ toàn bộ ngữ cảnh bàn; live giữ bàn sau modal.**
Cả 4 màn thiết kế là takeover toàn màn (panel giải thích trái + nội dung
phải), không chip người chơi, không chồng bài, không chat. Live: peek và
reinsert là modal giữa bàn mờ — vẫn thấy chip, "Chồng còn N lá · M mèo nổ",
"Nguy cơ nổ ~X%", chat (ảnh `live-future-laptop.png`,
`live-insert-laptop.png`); Nope chỉ là line mỏng trên bàn; chỉ
explode/elimination mới takeover toàn màn. Thiết kế nên vẽ đúng dạng
modal-trên-bàn cho 02/03/04, giữ takeover chỉ cho 01.

**TRUNG-2 — Thiết kế nhắc "Nhật ký" ở màn 02 và 04; tính năng này đã bị bỏ
khỏi live.** Màn 02: "…bạn xem lại được trong Nhật ký." Màn 04: "…sự kiện
này lưu trong Nhật ký." Live: không còn panel/bản ghi nào tên "Nhật ký"
(grep toàn bộ text live: 0 kết quả). Bỏ mọi nhắc "Nhật ký" khỏi thiết kế.

**TRUNG-3 — Số "Dưới đáy" sai 1 đơn vị (màn 03).** Thiết kế: "17 Dưới đáy"
với "Chồng đang có 17 lá". Live cùng trạng thái (chồng 17 lá): "18 Dưới
đáy" (ảnh `live-insert-laptop.png`, options đo được: 1 / 2 / 3 / 9 / **18**)
— vị trí nhét = số lá + 1 vì lá bom sẽ là lá thứ 18; "9 Giữa chồng" thì
khớp cả hai. Sửa thiết kế thành số động = số lá + 1.

**TRUNG-4 — Màn 02: lá mèo trong màn xem trước ghi "MÈO THƯỜNG" + ô công
năng đầy đủ trên mặt lá.** Live: mèo trong màn peek chỉ ghi tên riêng của
variant (vd "MÈO BÉO"), không có ô công năng trên mặt lá; lá hành động
(Favor/NOPE/…) thì có ô công năng ngắn (ảnh `live-future-phone.png` đã
settle: "MÈO BÁNH KẸP" không ô công năng; "SEE THE FUTURE — Xem 3 lá trên
cùng." và "NOPE — Chặn 1 lá hành động." có ô công năng). Thiết kế 02 vẽ cả
3 lá đều có ô công năng đầy đủ, và tên mèo chung chung "MÈO THƯỜNG".

**TRUNG-5 — Quạt bài trang trí dưới mỗi màn thiết kế ghi công năng đầy đủ
trên mặt lá.** Vd "KHÔNG! — Chặn 1 lá hành động khi cửa sổ Không! đang
mở." Live: quạt bài chỉ hiện tên + tag ngắn (Gỡ/Chặn/Bỏ/Xáo/Xem 3/Bốc 2/
Xin 1/Nổ!); công năng đầy đủ chỉ hiện khi chọn/chạm lá. Quạt trong thiết
kế nên vẽ đúng: tên EN + tag ngắn.

**TRUNG-6 — Màn 01: tựa + phụ đề lá bom khác live.** Thiết kế: eyebrow
"BẠN VỪA BỐC ĐƯỢC" + tựa "MÈO NỔ!" + lá bom có phụ đề "TIẾNG TÍCH TẮC
CUỐI CÙNG". Live (ảnh `live-explode-laptop.png`): tựa "BẠN VỪA BỐC ĐƯỢC
MÈO NỔ!" (eyebrow lặp nửa đầu tựa), lá bom "EXPLODING KITTEN" + ô công
năng "Bốc trúng là nổ, trừ khi có Gỡ bom", không có phụ đề "TIẾNG TÍCH
TẮC CUỐI CÙNG".

**TRUNG-7 — Màn 01: panel trái mâu thuẫn panel phải khi đọc lướt.** Trái:
"Không có Gỡ bom là bị loại khỏi ván." Phải: "Không gỡ được thì bạn bị loại
khỏi ván. Nhưng bạn đang có lá Gỡ bom." Người chơi đang có Gỡ bom mà đọc
câu trái sẽ tưởng mình sắp bị loại. Live không có panel trái. Bỏ panel trái
(khớp TRUNG-1).

### THẤP

**THẤP-1 — Wording màn 03 dài hơn live.** Thiết kế: sub "Chỉ bạn thấy lựa
chọn này. Người khác sẽ không biết nó nằm ở đâu." (live: "Chỉ mình bạn
thấy."); foot "Chồng đang có 17 lá. Màn này ở lại đến khi bạn chọn xong,
rồi lượt chuyển cho người kế." (live: "Chồng đang có 17 lá. Chọn vị trí
rồi lượt chuyển cho người kế."). Rút gọn theo live.

**THẤP-2 — Art lá bài trong thiết kế khác art live.** Thiết kế: bom tròn
mặt cười mắt vàng; mèo cam. Live: lá bom là mèo đen ôm bom (ảnh minh hoạ);
mèo thường dùng chung một ảnh mèo xám cuộn len, phân biệt 5 variant bằng
màu nền + tên. Thiết kế không vẽ 5 variant mèo. Nếu áp thiết kế, art phải
đổi theo hệ live (hoặc quyết art mới — nhưng đừng vẽ mèo chung chung
"MÈO THƯỜNG").

**THẤP-3 — Màn 04: "Luật các lá" ở cuối màn (đang bị cắt bởi tràn).**
Live có nút "?" mở hướng dẫn lá bài — tương đương, không phải lỗi. Sau khi
sửa tràn (CAO-3) thì mục này cần còn thấy được, hoặc bỏ vì đã có nút "?"
trên bàn.

## Đã khớp — không cần sửa (ghi nhận)

- Màn 02: nhãn "Lá 1 / Lá 2 · nguy hiểm / Lá 3" và banner đỏ "Lá thứ 2 là
  mèo nổ. Hãy cân nhắc Bỏ lượt hoặc Xáo bài." khớp chuỗi live (`peekCardN`,
  `peekDanger`, `peekHint`). Tựa "3 lá trên cùng", câu "Lá bên trái là lá
  sẽ được bốc đầu tiên.", nút "Đã rõ, quay lại bàn" khớp live từng chữ.
- Màn 03: banner "✓ Gỡ bom thành công / Gỡ bom đã dùng · bạn vẫn còn trong
  ván", tựa "Nhét mèo nổ vào đâu?", 4/5 lựa chọn (1/2/3/9) và câu "Chồng
  đang có 17 lá." khớp live; chỉ sai số "Dưới đáy" (TRUNG-3) và wording
  dài hơn (THẤP-1).
- Màn 01: câu "Không gỡ được thì bạn bị loại khỏi ván. Nhưng bạn đang có
  lá Gỡ bom." + "Dùng Gỡ bom rồi nhét mèo lại chồng bài ở chỗ bạn muốn." +
  nút "Gỡ bom!" khớp live từng chữ.

## Ghi chú kiểm chứng thêm (không phải lỗi)

- **Ảnh peek phone lúc đầu tưởng lá thứ 3 bị cắt:** ảnh chụp ngay khi modal
  mở cho thấy lá thứ 3 chỉ là vệt mỏng ở mép phải — đó là animation
  `cardFlip` (`rotateY(90deg)`, delay 0,3s), không phải tràn layout. Đã đo
  lại sau 1,6s settle (run 5): 3 lá ở x = 10–128 / 136–254 / 262–380 trong
  viewport 390 — vừa hết, fit 623/844. **Live không lỗi ở đây.**
- **Live không có lỗi fit nào** trong đợt này (bảng fit trên). Lobby laptop
  có khoảng trống lớn dưới chân (nội dung kết thúc ở 476/800) — layout live
  sẵn có, không liên quan 4 màn này.
- Live laptop hiện panel Chat bên phải bàn; phone dùng ChatSheet. Thiết kế
  không vẽ chat — không tính là mismatch cho 4 màn này.
- Màn loại (không Gỡ) ở phía người khác: bàn flash đỏ + chữ "An đã nổ"
  trên lá vừa đánh (ảnh `live-explode-nodefuse-laptop.png`) — hiệu ứng, đúng
  mindset hiệu ứng-thay-chữ.

## Kết luận sơ bộ

**Giữ nguyên live — đừng áp 4 màn thiết kế này như hiện tại** (giống kết
luận đợt Gián Điệp/Uno: live đúng, thiết kế cũ/lệch). Tổng **14 mismatch:
4 CAO + 7 TRUNG + 3 THẤP**, trong đó 2 cái CAO là lỗi thật của thiết kế
(màn Nope vẽ UI đã bị gỡ; cả 4 màn tràn 60px cắt nút), còn lại là lệch chữ/
số/ngữ cảnh. **Không phát hiện lỗi thật nào cần sửa ở live** trong 4 trạng
thái này: số liệu đúng, tên/tag lá đúng quy tắc đã chốt, fit vừa cả laptop
lẫn phone, bot là thật, không UI giả. Nếu PM vẫn muốn áp thiết kế thì việc
cần làm thuộc về phía thiết kế: vẽ lại màn Nope theo live v58.1 (line mỏng
+ NOPE phát sáng), đổi "KHÔNG!" → "NOPE" và tên lá về tiếng Anh, co cả 4
màn về ≤ 800, bỏ "xem cảnh bị loại" + "Nhật ký", sửa số "Dưới đáy" thành
18 (động = số lá + 1), vẽ peek/reinsert/nope dạng modal trên bàn thay vì
takeover toàn màn.
