# Audit Saboteur — Live vs File thiết kế

- **Ngày audit:** 2026-12-01 (giờ Asia/Saigon)
- **Live:** http://127.0.0.1:4173, bundle `index-CRZ-sL2c.js` (đã kiểm bằng `curl` trước khi làm; server chết giữa chừng do service restart nên đã khởi động lại bằng `python3 -m http.server 4173` trong `client/dist`, cùng bundle)
- **File thiết kế:** `loop/design-saboteur/` — 21 ảnh đã đọc bằng mắt (13 màn phone + 7 màn laptop + 1 ảnh laptop Cách chơi đã cuộn) + `frames-text.json`
- **Ván live đã chơi:** 5 người (Hải host laptop 1280×800; Mít, Bơ, Sóc, Gấu phone 390×844), đủ 3 vòng, 188 lượt, 3 lần chia vàng, tới kết quả. Kết quả ván audit: Mít 5, Gấu 5, Hải 3, Sóc 3, Bơ 1 (tổng 17 hạt — hợp lệ, xem §4.3)
- **Script chụp:** `~/workspace/ct-harness/check/saboteur-live-shots.mjs` (playwright-core, broker aedes riêng cổng 9025). Lần chạy 1 bị ngắt bởi service restart ở giữa vòng 1 (đã chụp tới màn xem bản đồ); lần chạy 2 chạy trọn ván và ghi đè phần lớn ảnh. Vai là random mỗi ván nên ảnh vai ở 2 lần chạy thuộc 2 ván khác nhau — không ảnh hưởng đối chiếu hình thức.
- **Ảnh live:** `loop/saboteur-live/` (24 ảnh + `_run-log.json`)

## 1. Bảng tóm tắt mismatch theo màn

| Màn | Cao | Trung | Thấp | Tổng |
|---|---|---|---|---|
| 01 Trang chủ / tạo phòng | 1 | 1 | 4 | 6 |
| 02 Phòng chờ | 0 | 2 | 5 | 7 |
| 03 / 03b Lộ vai | 1 | 0 | 1 | 2 |
| 04 Bàn chơi | 3 | 7 | 3 | 13 |
| 05 Đặt lá đường | 0 | 1 | 2 | 3 |
| 06 Phá dụng cụ | 0 | 1 | 2 | 3 |
| 07 Xem bản đồ | 1 | 0 | 1 | 2 |
| 08 Tìm thấy vàng | 1 | 0 | 0 | 1 |
| 09 Chia vàng | 1 | 1 | 4 | 6 |
| 10 Hết vòng | 0 | 1 | 3 | 4 |
| 11 Kết quả | 1 | 1 | 1 | 3 |
| 12 Cách chơi | 0 | 3 | 1 | 4 |
| **Tổng** | **9** | **18** | **27** | **54** |

## 2. Mismatch (mỗi dòng một việc sửa)

### Màn 01 — Trang chủ / tạo phòng

1. **[cao] Quạt lá landing không giống thiết kế.** Thiết kế: quạt 5 lá xòe (2 lá đường + lá "Phá cuốc" đỏ + lá "Sửa đèn" xanh + 1 lá đường) + hạt vàng rơi trang trí. Live: dải 5 ô vuông phẳng nằm ngang (thang, đường ngang, góc, cụt, "?"), không có lá Phá cuốc / Sửa đèn, không có hạt vàng. Gợi ý: thay dải ô vuông bằng quạt 5 lá xòe như thiết kế (dùng lại mặt lá thật trong game).
2. **[trung] Laptop thiếu heading phụ + art cuốc.** Thiết kế laptop: heading "Xuống hầm nào!" + cuốc lớn ở giữa cột trái + quạt lá ở đáy. Live laptop: không có heading phụ, không có cuốc; cột trái chỉ có tiêu đề rồi khoảng trống lớn, dải 5 ô bị đẩy xuống đáy. Gợi ý: thêm heading "Xuống hầm nào!" + art cuốc, đưa mine preview lên gần tiêu đề.
3. **[thấp] Nút "Vào Phòng" sai màu.** Thiết kế: xanh teal/xanh lá. Live: hồng cam (`bg-[#FF8A65]`). Gợi ý: đổi sang teal `#0E7C6B` như thiết kế.
4. **[thấp] Live thêm dòng chữ khi chưa nhập tên.** Live (chưa nhập tên): nút "Tạo phòng mới" mờ (disabled) + dòng "Nhập tên của bạn trước đã nhé". Thiết kế vẽ sẵn tên "Hải", nút amber sáng, không có dòng này. Gợi ý: giữ hành vi disabled, nhưng bỏ dòng chữ — nút mờ + ô tên trống đã đủ nói (theo quy tắc bớt chữ).
5. **[thấp] Live thêm nút loa 🔊 góc phải trên landing.** Thiết kế không có. Ghi nhận: đây là chrome nền tảng chung các game, không sửa theo thiết kế.
6. **[thấp] Landing phone trống nửa dưới.** Live phone: nội dung kết thúc ở ~690/844, ~150px trống phía dưới (form kết thúc sớm, không có art lấp đầy). Thiết kế phone kín màn hình hơn (quạt lá + form kéo tới gần đáy). Gợi ý: kéo dãn quạt lá / tăng khoảng cách để lấp khoảng trống, hoặc đưa mine preview xuống gần đáy.

### Màn 02 — Phòng chờ

7. **[trung] Avatar mọi người chơi giống hệt nhau.** Thiết kế: mỗi người một con vật khác (chuột, gấu, cáo, gấu trúc). Live: cả 5 người đều là mèo cam giống hệt nhau (trong ảnh chụp lobby phone + laptop). Gợi ý: gán avatar khác nhau theo người chơi (màu/con vật theo seed) để phân biệt trên bàn.
8. **[thấp] Live thêm nút "Rời phòng" + tiêu đề "Người chơi" + đếm "5/10 · cần ít nhất 3".** Thiết kế không vẽ các phần này. Ghi nhận: thêm này hữu ích, giữ nguyên.
9. **[thấp] Live thiếu dòng "Hết giờ tự bỏ 1 lá." dưới cụm chọn timer.** Thiết kế có dòng này. Live có chuỗi i18n tương ứng (`ruleTurnSecondsSub`) nhưng không render ra màn hình. Gợi ý: render dòng này dưới 4 nút timer (hoặc bỏ hẳn nếu coi là chữ thừa — cần PO chốt; mặc định đề xuất render vì đây là luật, không phải banner trang trí).
10. **[trung] Panel art laptop lobby trống.** Thiết kế laptop: panel trái vẽ lưới mỏ mẫu lớn (đầy đủ ô + thang + 3 đích "?"). Live laptop: panel trái chỉ có tiêu đề + dải 5 ô nhỏ ở đáy, khoảng trống lớn ở giữa. Gợi ý: vẽ lưới mỏ mẫu tĩnh vào panel trái như thiết kế.
11. **[thấp] Live thêm dòng "Còn nhận thêm 5 người · cần tối thiểu 3 người" (host, khi đủ người).** Thiết kế không có. Ghi nhận, giữ nguyên.
12. **[thấp] Live thêm "(chỉ chủ phòng)" sau "Luật chơi" + "Đang chờ chủ phòng bắt đầu…" (người không phải host).** Thiết kế không có. Ghi nhận, giữ nguyên.
13. **[thấp] Live thêm nút đuổi ✕ đỏ trên từng người chơi (góc nhìn host).** Thiết kế không vẽ. Ghi nhận: chức năng nền tảng, giữ nguyên.

### Màn 03 / 03b — Lộ vai (Thợ mỏ / Kẻ phá hoại)

14. **[cao] THIẾU MÀN: live không có màn lộ vai toàn màn hình.** Thiết kế: thẻ vai lớn (mèo đội mũ thợ mỏ vàng / mũ phá hoại đen, 3 dụng cụ, dòng "Đào tới vàng" / "Chặn đường, giấu mặt", pill vai, nút "Đã xem, bắt đầu đào"). Live: vào ván là tới thẳng bàn; vai chỉ hiện bằng pill nhỏ "⛏️ Thợ mỏ" / "😈 Kẻ phá hoại" ở header bàn. Gợi ý: thêm màn lộ vai toàn màn hình sau khi chia bài (mỗi người tự bấm "Đã xem" mới vào bàn) — hoặc PO chốt giữ pill (xem câu hỏi §6.2).
15. **[thấp] Pill vai dùng emoji ⛏️/😈.** Thiết kế dùng art (mũ thợ mỏ / mũ phá hoại). Gợi ý: thay emoji bằng icon SVG mũ như art trong thiết kế.

### Màn 04 — Bàn chơi

16. **[cao] Lưới mỏ live không khớp bản thiết kế nào.** Thiết kế phone: 7 cột × 5 hàng (thang cột 0 hàng giữa, 3 đích cột 6). Thiết kế laptop: 9 cột × 6 hàng (thang cột 0, 3 đích cột 8). Live đo bằng DOM: **9 cột × 5 hàng** (x 0..8, y −2..+2, 45 ô), thang (0,0) hàng giữa, 3 đích (8,2), (8,0), (8,−2) — hình học = bản phone kéo dài thêm 2 cột. Hai bản thiết kế tự mâu thuẫn nhau; live là biến thể thứ ba. Gợi ý: chốt một chuẩn duy nhất — đề xuất giữ số thật 9×5 của live (vị trí đích trong `logic.ts`: `GOAL_POSITIONS = [[8,2],[8,0],[8,-2]]`) và sửa file thiết kế theo đó.
17. **[cao] Ô trống trên mỏ live vô hình.** Thiết kế: lưới kín các ô trống nâu có viền, nhìn là thấy "cái mỏ". Live: ô trống `background: transparent`, không viền — mỏ trông như vài lá rời rạc (thang + 3 "?") nổi trên nền đen trống, khoảng trống mênh mông (đặc biệt trên laptop). Gợi ý: vẽ mọi ô trống với nền `#2B1D0E` + viền như ô có lá (chỉ khác là không có nội dung).
18. **[trung] "Bộ rút: 28 lá" ở màn 4 thiết kế sai ngữ cảnh.** Live đầu vòng 1 với 5 người: **"Bộ rút: 37 lá"** (deck 67 − 5 người × 6 lá). 28 chỉ đúng ở giữa ván (sau 9 lượt rút/đánh). Gợi ý: giữ số thật — file thiết kế sửa thành 37 nếu vẽ đầu vòng, hoặc ghi rõ 28 là giữa ván.
19. **[trung] Banner "Lượt của bạn!" bị thu nhỏ.** Thiết kế: banner viền vàng toàn chiều rộng ngay trên tay bài. Live: chỉ còn chữ nhỏ "Lượt của bạn!" màu amber cạnh "Vòng 1/3" ở header. Gợi ý: trả lại banner toàn chiều rộng (viền vàng) trên tay bài khi tới lượt mình — hiệu ứng là chính, không thêm chữ giải thích.
20. **[trung] Không có nút "Đặt lá".** Thiết kế: 2 nút dưới bàn "Bỏ lá" + "Đặt lá" luôn hiện. Live: chỉ có "Xoay ↻" + "Bỏ lá" sau khi chọn lá; đặt lá = chạm ô sáng trực tiếp, không có nút xác nhận. Gợi ý: PO chốt — giữ flow chạm-trực-tiếp của live (ít bước hơn, đúng tinh thần bớt thao tác) hay thêm nút "Đặt lá" theo thiết kế (xem câu hỏi §6.4).
21. **[cao] Laptop live là layout 1 cột xếp chồng, không phải 2 cột như thiết kế.** Thiết kế laptop: mỏ trái (~2/3) + panel phải "Bài trên tay" (6 lá xếp 2 hàng + dòng hướng dẫn + "Xoay lá / Bỏ lá / Đặt lá"). Live laptop: cùng layout 1 cột như phone (mỏ giữa, tay bài dưới, "Xoay ↻ / Bỏ lá" nằm ở header tay bài). Gợi ý: làm layout 2 cột cho ≥1024px theo thiết kế.
22. **[trung] Dãy người chơi trên phone phải cuộn ngang.** Thiết kế phone: 4 chip (Mít, Bơ, Sóc, Gấu) vừa 1 hàng. Live phone: chip tối thiểu 112px, 5 người → chỉ thấy ~2,5 chip, chip thứ 3 bị cắt nửa, phải vuốt ngang mới thấy hết. Gợi ý: thu nhỏ chip trên phone (tối thiểu ~84px, bỏ dòng "Vàng ×N · lá N" xuống 1 dòng nhỏ hơn) để 5 chip vừa 1 hàng.
23. **[trung] Quạt tay trên phone phải cuộn ngang.** Thiết kế phone: 6 lá vừa đủ 1 hàng. Live phone: 6 lá 84px chồng lấn vẫn tràn, lá cuối bị cắt nửa, phải vuốt ngang. Gợi ý: thu lá tay trên phone xuống ~64px (size "sm" đã có sẵn) hoặc xếp quạt xòe chồng lấn nhiều hơn để 6 lá vừa màn hình.
24. **[trung] Lá hành động không có tên trên lá.** Thiết kế: lá "Phá đèn", "Bản đồ" in tên dưới art. Live: mọi lá trên tay chỉ có art, không có tên; tên + công năng chỉ hiện ở dòng chú thích sau khi chạm chọn. Gợi ý: in tên ngắn lên lá hành động ("Phá đèn", "Sửa đèn", "Bản đồ", "Đá lở") như thiết kế — đúng chuẩn "lá có công năng phải hiện công năng trên lá, ngắn gọn".
25. **[thấp] Header "Vòng 1/3" bị ngắt 2 dòng trên phone** ("Vòng" / "1/3") vì TopBar + link "← Sảnh game" chiếm chỗ. Thiết kế: "Vòng 1/3" 1 dòng. Gợi ý: giảm cỡ chữ tiêu đề vòng trên phone hoặc gộp TopBar gọn lại.
26. **[thấp] Live thêm TopBar (voice, ?, VI/EN, logo "Saboteur") + link "← Sảnh game" trên bàn.** Thiết kế không có. Ghi nhận: chrome nền tảng chung, giữ nguyên.
27. **[thấp] Timer live hiển thị "1:00" khi đủ 60s** (định dạng phút:giây). Thiết kế hiển thị giây ("42s"). Gợi ý: luôn hiển thị dạng "60s" / "59s" cho nhất quán với thiết kế.
28. **[trung] Live cho phép phá dụng cụ của chính mình.** Khi chọn lá Phá, chip "(Bạn)" cũng có vòng xanh chọn được; engine không chặn tự phá (`onPlayerTap`/`canTarget` không loại bản thân). Thiết kế màn 6 chỉ liệt kê 4 người khác; luật: phá dụng cụ của *người khác*. Gợi ý: chặn chọn chính mình khi đánh lá Phá (chỉ Sửa mới được chọn mình).

### Màn 05 — Đặt lá đường

29. **[trung] THIẾU MÀN RIÊNG: live không có màn "Đặt lá đường".** Thiết kế: màn riêng với tiêu đề "Đặt lá đường / Chạm ô sáng để đặt", lá được chọn phóng to + nút "Xoay", pill "2 chỗ đặt được", nút "Huỷ / Đặt vào đây". Live: chọn lá rồi chạm ô sáng ngay trên bàn (ô hợp lệ viền đứt vàng + dấu "+" — phần này khớp ý đồ). Gợi ý: PO chốt giữ inline hay làm màn riêng (xem câu hỏi §6.4).
30. **[thấp] Không có pill đếm "N chỗ đặt được".** Live không báo số ô hợp lệ (ván audit: có lúc 2 ô, có lúc 4 ô). Gợi ý: thêm pill nhỏ "N chỗ đặt được" khi đã chọn lá đường (không thêm chữ giải thích dài).
31. **[thấp] Không có nút "Huỷ" / "Đặt vào đây".** Live: bỏ chọn = chạm lại lá; đặt = chạm ô (không xác nhận, không hoàn tác). Gợi ý: nếu giữ inline thì ít nhất thêm nút "Huỷ" bỏ chọn; nút xác nhận thì theo quyết định ở #20/#29.

### Màn 06 — Phá dụng cụ

32. **[trung] THIẾU MÀN RIÊNG: live không có màn "Phá dụng cụ".** Thiết kế: màn riêng với lá "Phá đèn" lớn trên cùng, danh sách người kèm 3 dụng cụ, hàng người đã hỏng đèn mờ đi, nút "Huỷ / Phá đèn của Bơ". Live: chọn lá Phá rồi chạm chip người ngay trên bàn (chip mục tiêu viền xanh — khớp ý đồ). Gợi ý: PO chốt giữ inline hay làm màn riêng (xem câu hỏi §6.4).
33. **[thấp] Không có hàng mờ "người đã hỏng đèn".** Live chặn phá trùng dụng cụ đã hỏng (logic đúng) nhưng không có danh sách riêng thể hiện trạng thái mờ + câu giải thích như thiết kế. Ghi nhận: trạng thái hỏng đã thể hiện bằng icon ✕ đỏ trên chip người chơi; không cần màn riêng.
34. **[thấp] Không có nút xác nhận "Phá đèn của Bơ".** Live: chạm chip là phá ngay, không hoàn tác. Gợi ý: nếu giữ inline thì chấp nhận (1 chạm = 1 hành động, đúng tinh thần ít bước); nếu làm màn riêng thì thêm nút xác nhận theo thiết kế.

### Màn 07 — Xem bản đồ

35. **[cao] THIẾU MÀN RIÊNG + KẾT QUẢ PEEK KHÔNG ĐỌC ĐƯỢC.** Thiết kế: màn riêng với banner "Lá giữa có vàng / Chỉ mình bạn thấy" + nút "Xong, úp lại". Live: sau khi xem 1 lá đích, chỉ gắn icon 👁️ nhỏ xíu ở góc lá đích; kết quả vàng/đá chỉ nằm trong thuộc tính `title` (di chuột mới thấy) — **trên cảm ứng không có cách nào đọc được**. Đã kiểm bằng DOM: sau peek chỉ có 1 phần tử có `title="Bạn đã xem: chỉ là đá."`, không có chữ nào khác trên màn hình. Gợi ý: hiện kết quả peek bằng hiệu ứng + chữ ngắn ngay trên lá đích hoặc 1 pill nhỏ ("Có vàng" / "Chỉ là đá") chỉ người xem thấy, tự mờ sau vài giây; thêm màn riêng "Bản đồ" theo thiết kế nếu PO muốn.
36. **[thấp] Không có tiêu đề màn "Bản đồ / Xem lén 1 lá đích".** Live: chọn lá Bản đồ thì các ô đích viền đứt xanh (khớp ý đồ), nhưng không có tiêu đề màn. Gợi ý: thêm tiêu đề nhỏ trên bàn khi đang chọn lá Bản đồ (hoặc giữ nguyên vì ô đích sáng xanh đã đủ nói — PO chốt).

### Màn 08 — Tìm thấy vàng

37. **[cao] THIẾU MÀN: live không có màn "Đã mở lá đích / Thợ mỏ tìm thấy vàng!".** Thiết kế: lá đích vàng lật ngửa trên mỏ + lá vàng lớn phát sáng + dòng "Thợ mỏ tìm thấy vàng!" + nút "Chia vàng". Live: tìm thấy vàng chuyển thẳng sang overlay "Chia vàng!" (sau lưng modal vẫn thấy ô đích "VÀNG" vừa lật). Gợi ý: thêm màn khoảnh khắc này (lá vàng lớn + hiệu ứng) trước overlay chia vàng — đây là cao trào của vòng, xứng đáng 1 màn riêng.

### Màn 09 — Chia vàng

38. **[cao] Live chia vàng NGỬA, thiết kế chia ÚP.** Thiết kế: 4 lá vàng lưng giống nhau (art hạt vàng), chọn mù 1 lá. Live: 3 lá vàng lật ngửa hiện số 2/1/2 + "N hạt", người chọn thấy giá trị rồi mới lấy (ván audit: người chọn lấy lá 2). Khác biệt này đổi cảm giác chơi (chọn mù vs chọn lá to nhất). Gợi ý: PO chốt — úp mù theo thiết kế hay ngửa theo live (xem câu hỏi §6.3).
39. **[trung] Không có hàng thứ tự chọn.** Thiết kế: avatar + mũi tên Hải > Bơ > Gấu > Sóc trên đầu màn. Live: không hiện thứ tự; người chờ chỉ thấy chữ "Gấu đang chọn vàng…". Gợi ý: thêm hàng avatar thứ tự chọn (nhỏ, trên modal) theo thiết kế.
40. **[thấp] Không có nút "Lấy lá này" xác nhận.** Live: chạm lá vàng là lấy ngay. Thiết kế: chọn lá rồi bấm "Lấy lá này". Gợi ý: giữ chạm-là-lấy-ngay của live (ít bước); chỉ thêm nút xác nhận nếu chuyển sang chia úp.
41. **[thấp] Timer chia vàng live 30s, thiết kế 18s.** Live: `pickEndsAt` = 30s. Gợi ý: giữ số thật 30s, sửa file thiết kế.
42. **[thấp] Lá vàng live dùng icon đồng xu 🪙 + số; thiết kế dùng art hạt vàng (nugget).** Gợi ý: vẽ art hạt vàng lên lá vàng như thiết kế, giữ số hạt bên dưới.
43. **[thấp] Live thêm dòng gợi ý "Chọn 1 lá vàng để giữ — lá to nhất chưa chắc còn tới lượt sau đâu."** Thiết kế không có. Ghi nhận: dòng này là gợi ý chiến thuật, giữ hay bỏ tùy PO (không phải banner giải thích luật).

### Màn 10 — Hết vòng

44. **[trung] Live không có art + banner thắng vòng kiểu thiết kế.** Thiết kế: mèo đội mũ thợ mỏ lớn + banner "Thợ mỏ thắng vòng 1!" (laptop: cột trái art + tiêu đề lớn + nút "Vòng 2"). Live: tiêu đề thường "Hết vòng 1" + câu phụ ("Phá hoại thắng vòng này — vàng không tới được tay thợ mỏ."), không có art vai, không có banner. Gợi ý: thêm art vai thắng + banner thắng vòng lớn theo thiết kế.
45. **[thấp] Nút vòng sau khác chữ + khác cỡ.** Thiết kế: "Vòng 2" (phone) / nút nhỏ giữa (laptop). Live: "Chia bài vòng 2" toàn chiều rộng (host). Gợi ý: đổi chữ theo thiết kế ("Vòng 2" / "Xem kết quả chung cuộc" ở vòng 3) — chữ ngắn hơn, đúng ý thiết kế.
46. **[thấp] Hàng vai live hiện số lượng vàng, thiết kế chỉ hiện icon lá úp.** Live: "+2 lá vàng" công khai + tổng hạt của chính mình ("3 hạt vàng") ngay giữa ván. Thiết kế: icon lá vàng úp (thợ mỏ) / "—" (phá hoại), không có số. Ghi nhận: live chỉ lộ tổng của *chính mình* (người chơi được biết vàng của mình), không lộ vàng người khác — đúng luật bí mật; khác thiết kế ở hình thức. Đề xuất giữ live, sửa thiết kế theo.
47. **[thấp] Live non-host chỉ có chữ "Chờ chủ phòng chia bài vòng tiếp…".** Thiết kế vẽ nút "Vòng 2" (góc nhìn host). Ghi nhận: khác góc nhìn, không phải lỗi — nút chỉ hiện với host là đúng.

### Màn 11 — Kết quả

48. **[trung] Live không có khối headline người thắng lớn.** Thiết kế: vương miện to + "Hải thắng!" lớn + "Nhiều hạt vàng nhất". Live: chỉ có tiêu đề "KẾT QUẢ CHUNG CUỘC" + vương miện nhỏ trên hàng thắng + dòng nhỏ "{tên} thắng ván!" / "Hòa nhau — cùng thắng!" dưới bảng. Gợi ý: thêm khối headline (vương miện lớn + "{tên} thắng!" + "Nhiều hạt vàng nhất") lên trên bảng xếp hạng theo thiết kế.
49. **[cao] Tổng vàng mẫu trong thiết kế là KHÔNG THỂ: 11+9+6+4+2 = 32 hạt.** Xem tính toán đầy đủ ở §4.3 — với 5 người, tối đa phát ra trong 3 vòng là 28 hạt, mỗi người tối đa 9 hạt (người thắng mẫu 11 hạt đã không thể). Gợi ý: sửa số mẫu trong file thiết kế thành bộ khả thi, ví dụ 9+7+5+4+3 = 28.
50. **[thấp] Số hạt live hiển thị "🪙 5" (emoji xu); thiết kế icon hạt vàng.** Gợi ý: thay emoji 🪙 bằng icon hạt vàng (nugget) như thiết kế.
- Ghi nhận (không phải mismatch): live có confetti rơi trên màn kết quả — đúng tinh thần "màn kết quả sinh động", hơn cả thiết kế tĩnh. Giữ nguyên.

### Màn 12 — Cách chơi

51. **[trung] Live là modal chữ dài, không phải màn trực quan như thiết kế.** Thiết kế: màn riêng với 2 thẻ vai, mẫu lá đường, từng lá hành động + vàng, chữ ngắn. Live: modal phủ với hướng dẫn 6 bước chữ dài (mỗi bước 2–3 dòng) rồi mới tới "Các lá bài làm gì?" ở dưới, phải cuộn trong modal (modal cao 85vh, cuộn nội bộ). Gợi ý: đưa phần "Các lá bài làm gì?" (mẫu lá + chữ ngắn) lên đầu modal, rút gọn 6 bước chữ thành gạch đầu dòng ngắn hoặc bỏ vào sau phần mẫu lá.
52. **[trung] Live thiếu 2 thẻ vai trực quan "Thợ mỏ / Kẻ phá hoại" và dãy mẫu lá đường.** Thiết kế có 2 thẻ vai (mũ vàng / mũ đen + dòng mục tiêu) + 7 mẫu lá đường. Live help chỉ có mẫu lá đơn lẻ trong danh sách "Các lá bài làm gì?" (thẳng, ngã ba, cụt góc, phá, sửa đôi, bản đồ, đá lở), không có thẻ vai. Gợi ý: thêm 2 thẻ vai + dãy mẫu lá đường vào đầu modal.
53. **[trung] Live help thiếu hẳn mục Vàng (28 lá).** Thiết kế có mục "Vàng (28 lá)" với 3 lá 1/2/3 hạt + "16 lá / 8 lá / 4 lá" + luật chia vàng. Live help: không có mục vàng nào (luật chia vàng chỉ nằm trong bước 6 chữ). Gợi ý: thêm mục Vàng với 3 lá mẫu + số lượng + luật chia vàng ngắn gọn.
54. **[thấp] Live laptop không có layout 2 cột của thiết kế** (panel trái "Hai vai, một mỏ vàng" + cuốc + quạt lá). Live laptop chỉ là modal giữa màn hình, nền mờ. Gợi ý: nếu làm màn Cách chơi riêng (không phải modal) thì theo layout 2 cột thiết kế; nếu giữ modal thì bỏ qua.

## 3. KHÔNG áp dụng (ranh giới PO — thiết kế chỉ quyết hình thức)

- **Chữ hướng dẫn dài trong thiết kế KHÔNG thành việc sửa.** Các dòng "Chạm ô sáng để đặt" (màn 5), "Chọn người bị phá" (màn 6), "Xem lén 1 lá đích" (màn 7), "Người đã hỏng đèn mờ đi, không phá thêm được." (màn 6): quy tắc "bớt chữ, hiệu ứng thay diễn giải" thắng file thiết kế — live dùng ô sáng / viền xanh / icon ✕ thay cho chữ là đúng hướng, không yêu cầu thêm các dòng này.
- **Không có nút bot / pill sẵn sàng trong thiết kế để bỏ.** Đã rà toàn bộ 21 ảnh: không vẽ nút bot, không vẽ pill "sẵn sàng" — Saboteur không có bot và engine không có flow ready-up, thiết kế cũng không đòi hỏi. Không có việc gì ở mục này.
- **Lá bài giữ dạng thẻ bài thật.** Live dùng mặt lá thật (art đường hầm, art dụng cụ, lá vàng) — khớp yêu cầu; không có lá nào bị thay bằng icon chung chung. Chỉ có #24 (thiếu tên ngắn trên lá hành động) và #42 (icon xu thay art hạt vàng) là cần sửa theo hướng này.
- **Màn 12 là nơi duy nhất được phép chữ dài** (màn Cách chơi là tài liệu luật) — các đoạn chữ luật trong thiết kế màn 12 không liệt kê thành mismatch; chỉ liệt kê thiếu sót trực quan (#51–#54).

## 4. Trả lời 3 câu hỏi số liệu (bằng số liệu live + logic)

### 4.1 Lưới mỏ live là mấy × mấy? Có thống nhất với thiết kế không?

- **Live: 9 cột × 5 hàng** (đo bằng DOM lúc đầu vòng 1: 45 ô `cell-x-y`, x 0..8, y −2..+2). Thang ở (0,0) hàng giữa; 3 đích ở (8,2), (8,0), (8,−2).
- Thiết kế phone (đếm bằng mắt): 7×5 — thang cột 0 hàng giữa, đích cột 6. Thiết kế laptop (đếm bằng mắt): 9×6 — thang cột 0, đích cột 8, 6 hàng.
- **Kết luận: live không khớp bản nào.** Live trùng số cột với bản laptop (9) và trùng số hàng với bản phone (5); hình học live = bản phone kéo dài thêm 2 cột. Hai bản thiết kế tự mâu thuẫn nhau. **Giữ số thật 9×5** (vị trí đích đã cố định trong `games/saboteur/logic.ts`: `GOAL_POSITIONS = [[8,2],[8,0],[8,-2]]`, `START_POS = [0,0]`) và sửa file thiết kế theo đó.
- Lưu ý: lưới live có thể nở thêm khi mỏ đào lan ra (bounds = lá đã đặt + ô hợp lệ), nhưng lúc đầu vòng luôn là 9×5.

### 4.2 "Bộ rút: 28 lá" — live hiển thị bao nhiêu đầu vòng 1 với 5 người?

- **Live: 37 lá.** Deck 67 lá (40 đường + 27 hành động), chia 6 lá/người với ≤5 người (`handSize`: ≤5 → 6; 6–7 → 5; 8–10 → 4). 5 người × 6 = 30 lá trên tay → 67 − 30 = **37 lá** còn trong bộ rút. Đã đo trực tiếp: `"Bộ rút: 37 lá"` + `deck: 37` trong log.
- **28 là giá trị giữa ván** (37 − 9 lượt rút/đánh). Thiết kế màn 4 vẽ bàn đã có ~9 lá đặt/rút nên 28 không sai tuyệt đối, nhưng sai nếu hiểu là đầu vòng. **Giữ số thật: 37 đầu vòng 1 (5 người).**
- Đối chiếu deck trong logic (`games/saboteur/logic.ts`): 40 đường = 31 thông + 9 cụt; 27 hành động = 9 phá (3 cuốc + 3 đèn + 3 xe) + 9 sửa (6 đơn + 3 đôi) + 6 bản đồ + 3 đá lở. Khớp số thiết kế ghi (40/27).

### 4.3 Tổng vàng kết quả mẫu = 32 hạt trong khi bộ vàng chỉ có 28 lá — đúng hay sai?

- **Sai. 32 hạt là không thể với 5 người.** Tính toán từ luật thật trong `logic.ts`:
  - Bộ vàng: 28 lá = 16×1 + 8×2 + 4×3 → tổng **44 hạt** trong bộ, nhưng không phải cứ có trong bộ là phát được hết.
  - Thợ mỏ thắng vòng: mỗi thợ mỏ nhặt 1 lá. 5 người → role pool [2 phá hoại, 4 thợ mỏ], 1 lá vai úp không chia → thợ mỏ mỗi vòng tối đa 4 người → tối đa 4 lá/vòng.
  - 3 vòng toàn thợ mỏ thắng: tối đa 12 lá. 12 lá tốt nhất trong bộ: 4 lá 3 hạt + 8 lá 2 hạt = 12 + 16 = **28 hạt — đây là tổng tối đa tuyệt đối**.
  - Đường khác còn thấp hơn: 2 vòng thợ mỏ + 1 vòng phá hoại = 20 + 6 = 26; 1 vòng thợ mỏ + 2 vòng phá hoại = 12 + 12 = 24; 3 vòng phá hoại (2 phá hoại × 3 hạt × 3 vòng) = 18.
  - Mỗi người tối đa 3 lá (1 lá/vòng × 3 vòng) × tối đa 3 hạt = **9 hạt/người**. Người thắng mẫu **11 hạt đã không thể** (vượt trần 9), chưa cần tính tổng.
- **Kết luận: bộ số mẫu thiết kế (11+9+6+4+2 = 32) sai.** Sửa thành bộ khả thi, ví dụ 9+7+5+4+3 = 28 (đúng trần tối đa) hoặc một bộ thấp hơn như 7+6+5+3+2 = 23.
- Kiểm chứng bằng ván audit thật: kết quả live Mít 5, Gấu 5, Hải 3, Sóc 3, Bơ 1 = **17 hạt**, nằm trong trần 28 — hợp lệ.
- Luật chia vàng phá hoại trong logic: 1 phá hoại → 4 hạt; 2–3 phá hoại → 3 hạt mỗi người; 4 phá hoại → 2 hạt mỗi người (`saboteurPayout`). Thiết kế màn 12 ghi "chia đủ 4 hạt (1 người) hoặc 3 hạt mỗi người" — **thiếu trường hợp 4 phá hoại → 2 hạt** (live help bước 6 ghi đủ cả 3 mức). Giữ số thật của live.

### 4.4 Các số khác trong thiết kế — đối chiếu nhanh

| Số trong thiết kế | Số thật (logic + live) | Kết luận |
|---|---|---|
| Deck 67 (40 đường: 31 thông + 9 cụt; 27 hành động: 9 phá, 9 sửa, 6 map, 3 đá lở) | Khớp đúng `buildPathCards` / `buildActionCards` | Giữ |
| Vàng 28 (16×1, 8×2, 4×3) | Khớp đúng `buildGoldDeck` | Giữ |
| Role pool = số người + 1 (5 người → 2 phá hoại + 4 thợ mỏ, 1 lá úp) | Khớp `rolePool`; ván audit: 3 thợ mỏ + 2 phá hoại (lá úp là thợ mỏ) | Giữ |
| Timer lobby 45/60/90/Tự do, mặc định 60s | Khớp đúng (`aria-pressed`: 60s = true, còn lại false) | Giữ |
| Timer lượt 42s (màn 4) | Live đếm ngược từ 60s (đo được 59s/58s/57s đầu vòng) — 42s chỉ là thời điểm chụp giữa lượt | Không phải lỗi số |
| Timer chia vàng 18s (màn 9) | Live 30s (`pickEndsAt` = 30s) | Giữ số thật 30s |
| Chia vàng phá hoại "4 hạt (1 người) hoặc 3 hạt mỗi người" | Thiếu mức 4 phá hoại → 2 hạt mỗi người | Giữ số thật, bổ sung |
| "Bộ rút: 28 lá" (màn 4) | 37 đầu vòng 1 (5 người) | Giữ số thật 37 |
| Kết quả mẫu 11/9/6/4/2 = 32 hạt | Tối đa 28 hạt tổng, 9 hạt/người | **Sai, sửa số mẫu** |
| Lưới phone 7×5 / laptop 9×6 | Live 9×5 | Giữ số thật 9×5 |

## 5. Điểm KHỚP (không cần sửa)

- **Theme:** nền nâu mỏ tối `#1E1409` + panel `#2B1D0E` + viền `#6B4A26` + amber `#F5B02E` + vàng `#FFD34D` + chữ kem `#FFF3CF` — khớp cả phone lẫn laptop, đúng "nâu mỏ tối + vàng gold" của thiết kế.
- **Trang chủ:** tiêu đề "Saboteur" + kicker "ĐÀO VÀNG · 3–10 NGƯỜI" + câu phụ "Đào hầm tìm vàng — nhưng có kẻ đang phá hoại." + ô "TÊN CỦA BẠN" + nút "Tạo phòng mới" amber + "HOẶC VÀO PHÒNG CỦA BẠN BÈ" + ô mã phòng + nút "Vào Phòng" + link "Xem các lá bài và cách chia vàng" + dòng "3–10 người · ~30 phút · 3 vòng đào vàng" (laptop) — khớp chữ và thứ tự.
- **Phòng chờ:** mã phòng lớn + nút "Chép link", timer 45s/60s/90s/Tự do với mặc định 60s, nút "Chia bài, bắt đầu!", yêu cầu ≥3 người — khớp.
- **Bàn chơi:** "Vòng 1/3", "Bộ rút: N lá", timer pill amber, pill vai, chip người chơi với 3 icon dụng cụ + số lá trên tay, lá đích "?" viền đứt vàng, lá xuất phát thang 4 hướng, lá đường cụt có dấu ✕ đỏ — khớp.
- **Đặt lá:** ô hợp lệ viền đứt vàng + dấu "+", lá được chọn nổi lên viền vàng, nút "Xoay ↻" — khớp ý đồ thiết kế.
- **Phá dụng cụ:** lá phá đỏ + dụng cụ gạch chéo, chip mục tiêu viền xanh khi chọn — khớp ý đồ.
- **Bản đồ:** lá bản đồ xanh, ô đích được chọn viền đứt xanh — khớp ý đồ.
- **Chia vàng:** modal "Chia vàng!", timer, dòng "Hạt vàng giữ bí mật tới cuối game" — khớp (trừ ngửa/úp, xem #38).
- **Hết vòng:** lộ vai toàn bộ người chơi, chỉ host có nút sang vòng sau, người chờ thấy chữ chờ — khớp.
- **Kết quả:** bảng xếp hạng theo hạt vàng, nút "Chơi ván nữa" / "Về Phòng Chờ", confetti rơi — khớp (trừ headline, xem #48).
- **Số liệu thật:** deck 67, vàng 28, role pool = số người + 1, timer mặc định 60s — khớp thiết kế (trừ các số đã nêu ở §4).
- **Fit — mọi màn đo được đều vừa 1 viewport, không scroll** (đo `getBoundingClientRect().bottom` của container trong sau `scrollTo(0,0)` + animations settle; `scrollHeight == innerHeight` ở mọi màn):

| Màn | Phone (innerBottom / 844) | Laptop (innerBottom / 800) |
|---|---|---|
| 01 Trang chủ | 690 | 800 |
| 02 Phòng chờ | 717 | 800 |
| 03 Vai (bàn thay màn lộ vai) | 765 | 772 |
| 04 Bàn (lượt người khác) | 765 | 772 |
| 09 Chia vàng (modal) | 577 | — (chỉ chụp, chưa đo) |
| 10 Hết vòng | 627 | 635 |
| 11 Kết quả | 623 | 627 |
| 12 Cách chơi (modal) | 781 | 740 |

## 6. Câu hỏi cần chốt (cho PO / PM)

1. **Chuẩn lưới mỏ:** giữ 9×5 của live, hay sửa theo thiết kế? Lưu ý hai bản thiết kế tự mâu thuẫn (phone 7×5, laptop 9×6).
2. **Màn lộ vai toàn màn hình (03/03b):** làm mới (thêm 1 bước chạm "Đã xem" mỗi vòng) hay giữ pill vai nhỏ ở header bàn?
3. **Chia vàng úp (mù, theo thiết kế) hay ngửa (thấy số, live hiện tại)?** Đây là khác biệt đổi cảm giác chơi, không chỉ hình thức.
4. **Màn picker riêng (05 đặt lá / 06 phá / 07 xem bản đồ) + màn tìm thấy vàng (08):** làm màn riêng có nút xác nhận theo thiết kế, hay giữ thao tác inline 1 chạm trên bàn của live?
5. **Số mẫu kết quả 32 hạt (sai):** sửa file thiết kế thành bộ khả thi (đề xuất 9+7+5+4+3 = 28) hay bỏ số mẫu?
6. **Timer chia vàng:** giữ 30s (live) hay 18s (thiết kế)? Và có render dòng "Hết giờ tự bỏ 1 lá." ở lobby không (#9)?
7. **Phá dụng cụ của chính mình (#28):** sửa chặn (chỉ phá người khác) đúng luật?
8. **Ô trống trên mỏ (#17):** vẽ lưới đầy đủ như thiết kế hay giữ nền trống chỉ hiện lá đã đặt?

## 7. Mục chưa kiểm được

- **Fit số đo màn "lượt mình" phone và màn đặt/phá/xem-bản-đồ phone:** lần chạy 2 lượt đầu rơi vào host (laptop) nên không đo được `innerBottom` cho "lượt mình" phone; ảnh run 1 cho thấy vừa màn hình (cùng layout bàn đã đo 765/844). Các màn 05/06/07 chỉ chụp, chưa đo số (cùng layout bàn, không có dấu hiệu tràn).
- **Fit số đo modal chia vàng laptop:** chỉ chụp, chưa đo (modal phone đo được 577/844).
- **Phần cuối modal Cách chơi (mục lá vàng):** đã xác nhận bằng code là không có mục Vàng trong help modal (chỉ 7 mẫu lá) — không cần cuộn kiểm thêm.
- **Màn 08 "Tìm thấy vàng":** không tồn tại trong live nên không có ảnh — đã xác nhận bằng code (tìm thấy vàng → thẳng phase `goldPick`).
- **Picker sửa đôi (chọn 1 trong 2 dụng cụ để sửa):** có trong code (`repair-tool-picker`) nhưng ván audit không gặp tình huống này nên chưa chụp được.
- **Trạng thái 10 người / hết vòng 3 / phá hoại thắng vòng 3 → kết quả:** chưa chơi tới các biên này (ván audit 5 người, vòng 1 phá hoại thắng, vòng 2–3 thợ mỏ thắng).
- **Màn kết quả khi không hòa:** ván audit hòa 5–5 nên chưa chụp được headline "{tên} thắng ván!" ở trạng thái thắng đơn (code có dòng này, nhỏ, dưới bảng).
- **Ảnh 03-role-saboteur-laptop, 03-role-miner-phone, 04-table-myturn-phone, 05-place-path-phone, 06-break-tool-phone, 07-map-peek-phone, 07-map-peeked-phone** là từ lần chạy 1 (ván khác, vai random khác) — hình thức bàn không đổi giữa các ván nên vẫn dùng được để đối chiếu.

## 8. Danh sách ảnh live đã chụp

`~/workspace/cheese-thief-game/loop/saboteur-live/` — 24 ảnh + `_run-log.json` (số đo fit, vai, bộ rút, kết quả):

- `01-landing-phone.png`, `01-landing-laptop.png`
- `02-lobby-phone.png`, `02-lobby-laptop.png` (5 người)
- `03-role-miner-phone.png`, `03-role-miner-laptop.png`, `03-role-saboteur-phone.png`, `03-role-saboteur-laptop.png` (live không có màn lộ vai riêng — đây là bàn chơi với pill vai)
- `04-table-myturn-phone.png`, `04-table-otherturn-phone.png`, `04-table-laptop.png`
- `05-place-path-phone.png`, `05-place-path-laptop.png`
- `06-break-tool-phone.png` (chưa có bản laptop)
- `07-map-peek-phone.png`, `07-map-peeked-phone.png` (chưa có bản laptop)
- `09-goldpick-phone.png`, `09-goldpick-laptop.png`
- `10-roundend-phone.png`, `10-roundend-laptop.png`
- `11-results-phone.png`, `11-results-laptop.png`
- `12-help-phone.png`, `12-help-laptop.png`
- `_run-log.json`
- Không có ảnh `08-gold-found-*` vì màn này không tồn tại trong live.
