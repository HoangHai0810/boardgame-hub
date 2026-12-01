# Audit: The Resistance — thiết kế vs game live

- Ngày audit: 2026-12-01
- Repo: `~/workspace/cheese-thief-game` — build live `client/dist`, bundle `index-CpaL6DTk.js` (đã kiểm curl trước khi chạy probe)
- Thiết kế: `loop/design-resistance/` — 19 PNG + `frames-text.json` (đã xem bằng mắt toàn bộ)
- Game live audit: 2 ván 5 người qua broker aedes riêng (ván chính: Hải/Mít/Bơ/Na/Táo, Điệp viên thắng 3–2, 6 lần đề cử, 30 phiếu, 1 đội bị từ chối, 2 NV thất bại / 2 NV thành công; ván bù: Táo host để chụp màn nhiệm vụ phone)
- Script probe: `~/workspace/ct-harness/check/resistance-design-audit-probe.mjs` (ván chính, 19/20 check PASS — FAIL duy nhất là check "lobby có role split", đúng là mismatch) và `~/workspace/ct-harness/check/resistance-design-audit-mission-phone.mjs` (ván bù chụp màn nhiệm vụ phone)
- Ảnh live: `loop/resistance-audit-live/` (29 PNG + `fit.json`)
- **Kết quả đếm: 21 mismatch — Cao 5 · Trung 10 · Thấp 6.** Ngoài ra 5 mục ranh giới PO (B1–B5) ghi nhận riêng, KHÔNG đưa vào danh sách sửa.

Lưu ý về cỡ bàn: thiết kế vẽ bàn **7 người** (Hải, Mít, Bơ, Sóc, Gấu, Thỏ, Cú — track 2,3,3,4,4; lobby "4 Kháng chiến · 3 Điệp viên"), ván audit live là **5 người** (track 2,3,2,3,3; 3 KC / 2 ĐV). Cả hai đều đúng bảng luật; khi đối chiếu số trên track/lobby phải dùng đúng hàng của số người đó (xem mục "Kiểm số liệu").

## Theme chung (khớp)

Palette live gần khớp thiết kế: nền gradient `#1E3A5F → #0E1A2E`, panel `#1B2A45`, viền `#33415E`, vàng `#F5B02E`, xanh `#2E7CD6`, đỏ `#C23B32`, chữ `#FFFDF6` / `#A8B8D0`; font tiêu đề tròn đậm tương đương. Bố cục tổng thể (landing 2 cột laptop, lobby, bàn, panel đề cử/bỏ phiếu/nhiệm vụ, kết quả 2 cột laptop) giữ đúng khung thiết kế. Phần lệch nằm ở chi tiết từng element, 2 màn không tồn tại trên live (03 lộ vai, 09 kết quả nhiệm vụ), và màn lật phiếu 07 khác hẳn cấu trúc.

---

## Bảng mismatch

| # | Mức | Màn | Mismatch (thiết kế → live) |
|---|-----|-----|----------------------------|
| H1 | Cao | 03 / 03b lộ vai | Không có màn thẻ bí mật toàn màn hình + nút "Đã xem, vào ván". Vai chỉ là dải strip nhỏ luôn hiện trên bàn; đồng đội điệp viên chỉ là tên dạng text; vai KC không có hàng icon đuốc/mắt đếm phe |
| H2 | Cao | 09 kết quả NV | Không có màn riêng: chỉ đổi màu ô slot + 1 dòng feed rồi tự chuyển. Không có 3 lá xòe, dấu "THẤT BẠI", dòng "1 lá Thất bại", tỉ số "Kháng chiến 1 · Điệp viên 2", nút "Tiếp tục" |
| H3 | Cao | 07 lật phiếu | Chỉ có hàng chip nhỏ + 1 dòng feed. Không có lưới thẻ phiếu lớn, số đếm lớn "4 đồng ý / 3 từ chối", banner xanh "Đội được duyệt", nút "Làm nhiệm vụ" |
| H4 | Cao | 08 nhiệm vụ phone | **Tràn 8px**: inner-container bottom 852/844 — 2 lá bài bị cắt nhẹ ở mép dưới khi dòng feed + panel lật phiếu cùng hiện |
| H5 | Cao | 02 lobby + 11 cách chơi | Không chỗ nào trong game live cho biết số vai theo số người (3/2, 4/2, 4/3, 5/3, 6/3, 6/4) — lobby không có thẻ tóm tắt phe, modal Cách chơi không có bảng vai |
| M1 | Trung | 01 landing | Tiêu đề phone xuống 2 dòng; không đuốc/skyline/quạt 5 lá minh họa (chỉ 5 ô số "2–5" + 2 lá trơn); laptop thiếu "Vào cuộc nào!"; subtitle và link cuối khác chữ |
| M2 | Trung | 01 / 02 hero | Hero nhiệm vụ hiển thị "2–5" chung chung thay vì cỡ đội thật theo số người trong phòng (lobby laptop 7 người theo thiết kế: 2,3,3,4,4 + huy hiệu ×2 ở NV4) |
| M3 | Trung | 04 bàn chơi | Track là 5 ô chữ nhật thay vì 5 nút tròn sao/X; không có "Điệp viên cần thắng 3" (thay bằng 2 pill tỉ số); lưới người chơi là hàng ngang 2 cột thay vì thẻ vuông avatar lớn; banner leader là panel xám, không phải banner viền vàng; timer "1:00" thay vì "48s"; không có pill "Kháng chiến" + nút "Chat" cuối màn |
| M4 | Trung | 05 chọn đội | Chọn trên lưới thẻ (viền vàng) thay vì danh sách hàng dọc có vòng tròn tick; không có banner vàng kèm avatar đã chọn; số đếm gộp trong nút thay vì dòng "Đã chọn 3/3" riêng |
| M5 | Trung | 06 bỏ phiếu | Chỉ 2 nút thường xanh/đỏ thay vì 2 thẻ lớn xanh lá/đỏ với icon tròn lớn; không có thẻ đội 3 avatar; không có hàng avatar báo ai đã bỏ phiếu và dòng "Đã bỏ phiếu 4/7 · phiếu lật cùng lúc" |
| M6 | Trung | 08 / 08b nhiệm vụ | Lá là nút bấm-chơi-ngay, không có bước chọn rồi bấm xác nhận; lá Thất bại của KC chỉ mờ + ghi chú nhỏ (không có icon ổ khóa); không có viền vàng chọn lá |
| M7 | Trung | 10 kết quả | Không có track 5 NV; không có banner viền đỏ + mắt lớn (chỉ chữ đỏ in hoa); vai hiện thành chữ nhỏ dưới tên thay vì pill bên phải có icon; live thêm danh sách "Diễn biến 5 nhiệm vụ" (thiết kế không có); người không phải host chỉ thấy "Chờ chủ phòng…" thay vì 2 nút |
| M8 | Trung | 11 cách chơi | Live là modal cuộn trong, chỉ có 3 đoạn text + bảng cỡ đội + 1 dòng về 2 lá; thiếu thẻ "Hai phe", bảng số vai, 3 bước đánh số, thẻ "Lá nhiệm vụ", mục "Từ chối 5 lần" 5 chấm đỏ; nhãn "5 người chơi" bị ngắt 2 dòng |
| M9 | Trung | 04 bàn chơi | Bàn để trống ~40–55% chiều cao (phone 538/844, laptop 423/800); nửa dưới màn hình là nền trống |
| M10 | Trung | Chung | Emoji còn khắp nơi (🎯 👥 🔗 👑 💬 🤝😟🚫✊👍💥🎉 ✅) trong khi thiết kế dùng icon vẽ — vi phạm lệnh xóa emoji của PO |
| L1 | Thấp | Chung | Chữ nhỏ khác thiết kế: "Mỗi pha" vs "Thời gian mỗi pha"; "Vào Phòng" vs "Vào phòng"; "ĐIỆP VIÊN THẮNG!" in hoa; "Ba nhiệm vụ thất bại — …" vs "3 nhiệm vụ thất bại" |
| L2 | Thấp | Chung | Nút back live là pill chữ "← Sảnh game" trên mọi màn sau landing; thiết kế là icon "<", và không có nút back ở màn kết quả |
| L3 | Thấp | 02 lobby | Live thêm ngoài thiết kế: "✖ Đuổi" từng người, "Rời phòng", "Còn N chỗ trống", 2 pill giải thích, tiêu đề "Cài đặt ván"; người không host chỉ thấy "60s" + "Chờ chủ phòng…" |
| L4 | Thấp | 04 bàn chơi | Track từ chối không có chữ "n/5" cạnh 5 chấm (chỉ hiện cảnh báo chữ khi ≥3 lần) |
| L5 | Thấp | Chung | Lá Thành công live dùng icon ✓ thay vì sao xanh; lá Thất bại dùng ✗ thay vì sao nổ đỏ (đồ họa lá bài đơn giản hơn thiết kế) |
| L6 | Thấp | Thiết kế tự lỗi | Frame lobby phone 02 của thiết kế đã bị cắt dòng "Cần ít nhất 5 người." ở mép dưới 844; frame Cách chơi phone 11 dài 1900px nhưng nội dung chỉ đầy ~1450px, ~25% cuối trống |

---

## Đối chiếu element-by-element theo màn

### 01 Trang chủ — phone (`01-trang-chu-phone.png` vs `res-audit-landing-phone.png`)

| Element thiết kế | Live | Kết luận |
|---|---|---|
| Nút back "<" góc trái | Pill chữ "← Sảnh game" | L2 — khác dạng, cùng chức năng |
| Toggle VI/EN (VI vàng) | Toggle VI/EN (VI vàng) | Khớp |
| Icon đuốc + eyebrow "SUY LUẬN ẨN VAI · 5–10 NGƯỜI" | Không có đuốc; eyebrow khớp | M1 — thiếu đuốc |
| Tiêu đề "The Resistance" 1 dòng, cỡ lớn | Xuống 2 dòng "The / Resistance" ở 390px | M1 — title quá lớn cho phone |
| Subtitle "Điệp viên ẩn mình giữa bạn. Thắng 3 nhiệm vụ để thắng cả ván." | "Điệp viên ẩn mình — thắng 3 nhiệm vụ thì thắng cả ván." | M1 — khác chữ |
| Quạt 5 lá minh họa (sao xanh, sao nổ đỏ "Thất bại", đuốc, mắt, tick xanh) + skyline thành phố | 5 ô số "1–5" ghi "2–5" + 2 lá trơn (✓ xanh "Thành công", ✗ đỏ "Thất bại"), không skyline | M1 + M2 — thiếu artwork, số "2–5" chung chung |
| Label "TÊN CỦA BẠN" + input "Hải" | Label "Tên của bạn" + placeholder "VD: An" | Khớp cấu trúc (khác chữ hoa, khác giá trị mẫu) |
| Nút vàng "Tạo phòng mới" | Nút vàng "Tạo phòng mới" (mờ khi chưa nhập tên — đúng trạng thái disabled) | Khớp |
| Dòng "Nhập tên của bạn trước đã nhé" | — | Live thêm (chỉ hiện khi chưa nhập tên) |
| Divider "HOẶC VÀO PHÒNG" | "HOẶC VÀO PHÒNG CỦA BẠN BÈ" | L1 — khác chữ |
| Input mã "K7QX2" + nút xanh "Vào phòng" | Placeholder "MÃ PHÒNG" + nút "Vào Phòng" (mờ khi trống) | L1 — khác chữ hoa |
| Link "Xem cách chơi và số đội mỗi nhiệm vụ" | Link "Cách chơi" + dòng footer "5–10 người · ~30 phút · Điệp viên biết nhau, Kháng chiến thì không" | M1 — khác chữ; footer live dài hơn, xuống 2 dòng |
| Fit | bottom 815/844 — vừa 1 màn hình | OK |

### 01b Tạo phòng — laptop (`01b-tao-phong-laptop.png` vs `res-audit-landing-laptop.png`)

- Khớp: 2 cột (trái hero, phải form), back "← Sảnh game", VI/EN + "Cách chơi" góc phải, eyebrow + tiêu đề 1 dòng + subtitle, form đầy đủ.
- Lệch (M1): không có tiêu đề "Vào cuộc nào!" + dòng phụ "Tạo phòng và gửi mã cho bạn bè, hoặc nhập mã để vào." — form live bắt đầu ngay bằng "Tên của bạn". Không có skyline + quạt 5 lá (live: 5 ô số + 2 lá trơn nhỏ, cột trái còn nhiều khoảng trống dưới). Footer live có thêm ", Kháng chiến thì không" và link "Cách chơi" cuối cột phải (thiết kế không có 2 thứ này ở laptop).
- Fit: bottom 792/800 — vừa.

### 02 Phòng chờ (`02-phong-cho-phone.png` / `02-phong-cho-laptop.png` vs `res-audit-lobby-phone.png` / `res-audit-lobby-laptop.png`)

| Element thiết kế | Live | Kết luận |
|---|---|---|
| Header "Phòng chờ / The Resistance · 5–10 người" | "The Resistance · Phòng chờ" (thứ tự ngược, không có "· 5–10 người") | L1 |
| Hộp mã phòng viền vàng "MÃ PHÒNG K7QX2" + nút vàng "Chép link" | Khớp layout; mã thật FQH8F; nút "🔗 Chép link" (có emoji) | Khớp + M10 (emoji 🔗) |
| Hàng người chơi: avatar thú khác nhau + tên; host viền vàng + pill "Chủ phòng" | Avatar: 5 tài khoản probe mới đều dùng avatar mặc định (mèo cam) — đây là **hệ quả của probe** (avatar lấy từ lựa chọn đã lưu của từng máy, `myAvatarId()`), KHÔNG tính là mismatch. Host pill "👑 Chủ phòng" (emoji), hàng của mình viền vàng | Khớp cấu trúc; M10 (emoji 👑) |
| Thẻ "7 người / 4 Kháng chiến · 3 Điệp viên" + 4 icon đuốc + 3 icon mắt | **Không có** — chỉ có "Người chơi / 5/10 · cần ít nhất 5" | H5 — mất thông tin số vai |
| "Thời gian mỗi pha" + 4 nút 30s/60s/90s/Tự do (60s vàng) | Panel "Cài đặt ván" + label "Mỗi pha" + 4 nút (60s vàng, mặc định đúng); người không host chỉ thấy "🕐 60s" | L1 + L3; mặc định 60s đã xác minh bằng `aria-pressed` |
| 2 pill "🎯 Đề cử đội → bỏ phiếu → làm nhiệm vụ" / "👥 5 nhiệm vụ · thắng 3 thì thắng" | — (thiết kế không có) | L3 + M10 (emoji) |
| Nút vàng "Bắt đầu ván" + dòng "Cần ít nhất 5 người." | Host: nút vàng khớp; non-host: "Chờ chủ phòng…". Nút "✖ Đuổi" từng người + "Rời phòng" + "Còn 5 chỗ trống" là thêm | L3 |
| Hero laptop: track tròn 1–5 với cỡ đội thật (2,3,3,4,4) + huy hiệu ×2 ở NV4 + 2 lá minh họa + skyline | Hero laptop live: 5 ô số "2–5" + 2 lá trơn, không skyline, không ×2 | M2 |
| Nút "Cách chơi" cạnh "Bắt đầu ván" (laptop) | Không có trong lobby — nút "Cách chơi" nằm trên TopBar ("?") | L3 |
| Fit | Phone 679/844, laptop 771/800 — vừa (ván 5 người; lobby 7–10 người chưa đo) | OK |

### 03 / 03b Vai bí mật — phone (`03-vai-khang-chien-phone.png`, `03b-vai-diep-vien-phone.png` vs `res-audit-table-phone.png`, `res-audit-rolecard-*.png`)

- **H1 — live không có màn này.** Không có màn hình riêng "Vai bí mật của bạn / Đừng cho ai thấy màn hình", không có thẻ lớn xanh (KC, icon mèo + đuốc + "Kháng chiến") / đỏ (ĐV, icon cáo + mắt + "Điệp viên"), không có nút "Đã xem, vào ván". Vào ván là đi thẳng ra bàn.
- Thay vào đó, vai hiện thành dải strip luôn nằm trên bàn, dưới lưới người chơi (xem `res-audit-rolecard-spy-laptop.png`, `res-audit-rolecard-res-laptop.png`):
  - KC: viền xanh, icon ✓, "Vai trò của bạn: Kháng chiến / Kháng chiến bắt buộc chọn Thành công".
  - ĐV: viền đỏ, icon mắt, "Vai trò của bạn: Điệp viên / Đồng đội điệp viên của bạn: Hải" — tên dạng text, không có vòng avatar viền đỏ + tên như thiết kế 03b ("Đồng đội điệp viên / Mít, Cú").
  - Không có hàng 4 đuốc + 3 mắt đếm phe như thiết kế 03.
- Hệ quả cần PO quyết: màn lộ vai toàn màn hình là một bước flow (người chơi bấm "Đã xem" mới vào ván); live bỏ qua bước này. Nếu áp thiết kế thì thêm 1 bước vào flow; nếu giữ live thì màn 03/03b coi như "không làm theo" có chủ đích.

### 04 Bàn chơi (`04-ban-choi-phone.png` / `04-ban-choi-laptop.png` vs `res-audit-table-phone.png` / `res-audit-table-laptop.png`)

| Element thiết kế | Live | Kết luận |
|---|---|---|
| Header "Nhiệm vụ 3/5 / Điệp viên cần thắng 3" + pill timer "48s" góc phải | Timer pill giữa ("1:00" / "59s") + "Nhiệm vụ 1/5"; không có dòng "Điệp viên cần thắng 3"; thay bằng 2 pill tỉ số "✓ 0" xanh / "✗ 0" đỏ | M3 — khác vị trí/dạng timer (phút:giây vs giây), thiếu subtitle |
| Track 5 nút tròn: sao xanh (NV1 xong), sao nổ đỏ (NV2 hỏng), số 3 vàng (đang chơi), NV4 có huy hiệu ×2, số người dưới mỗi nút (2,3,3,4,4) | 5 ô chữ nhật: số / icon ✓–✗ + "Đội N người" (ván 5 người: 2,3,2,3,3 — đúng hàng 5 người); "×2 Thất bại" chỉ hiện khi áp dụng (NV4 từ 7 người) | M3 — khác dạng track; số đúng |
| "Từ chối liên tiếp" + 2 chấm đỏ + 3 chấm trống + "2/5" | "Lượt từ chối liên tiếp" + 5 chấm (đỏ khi đầy); không có chữ "n/5" | L4 |
| Lưới người chơi: thẻ vuông avatar lớn + tên, 4+3; leader Bơ có vương miện trên avatar + viền vàng | Hàng ngang 2 cột (phone) / 1 hàng 5 thẻ (laptop): avatar 32px + tên; leader có viền vàng + pill "👑 Leader" dưới tên; thẻ trong đội có pill "Trong đội" xanh; đã bỏ phiếu có tag "✓ Đã bỏ phiếu" | M3 + M10 |
| Banner vàng "Bơ đang chọn đội…" | Panel xám "Leader đang chọn đội… Na · Đội 2 người" (không viền vàng) | M3 |
| Feed 3 dòng: "Nhiệm vụ 1 thành công", "Nhiệm vụ 2 thất bại · 1 lá", "Đội của Gấu bị từ chối · 4 đồng ý, 3 từ chối" | Chỉ 1 dòng mới nhất (vd "Bỏ phiếu: 5 đồng ý · 0 từ chối — đội được duyệt", "Nhiệm vụ thất bại (1 lá Thất bại)") | B1 — đúng lệnh PO, KHÔNG sửa |
| Panel phải laptop "Diễn biến" + pill "Kháng chiến" + nút Chat/Cách chơi | Laptop: chỉ panel "Chat" ("Chưa có tin nhắn" + dãy reaction emoji + ô nhập); không có panel Diễn biến, không có nút "Cách chơi" ở sidebar (nút "?" trên TopBar) | B1 — đúng lệnh PO; M10 (reaction emoji) |
| Pill "Kháng chiến" + nút "Chat" cuối màn phone | Không có; chỉ hiện thanh xem trước chat (💬) khi có tin nhắn | M3 + M10 |
| Nút back "<" | Pill "← Sảnh game" | L2 |
| Fit | Phone 538/844, laptop 423/800 — vừa nhưng **trống ~36% (phone) / ~47% (laptop)** chiều cao | M9 |

### 05 Chọn đội — phone (`05-chon-doi-phone.png` vs `res-audit-propose-phone.png` / `res-audit-propose-laptop.png`)

- Thiết kế: header "Chọn đội / Bạn là Leader · đội 3 người" + timer 37s; track tròn; banner vàng "Chọn 3 người đi nhiệm vụ" + 3 avatar đã chọn bên phải; danh sách 7 hàng dọc (avatar + tên + vòng tròn tick; hàng đã chọn viền vàng + tick xanh); nút vàng "Đề cử đội này" + dòng "Đã chọn 3/3" bên dưới.
- Live: header là panel "Bạn là Leader — chọn đội đi nhiệm vụ!" (xuống 2 dòng) + hint "Chạm tên để chọn — cần đủ 2 người · Đã chọn 1/2"; chọn bằng cách chạm thẻ người chơi trên lưới bàn (thẻ được chọn viền vàng); **không có banner vàng + avatar đã chọn**; nút "Đề cử đội này (1/2)" gộp số đếm vào trong nút, mờ khi chưa đủ (M4). Người không phải leader thấy panel xám "Leader đang chọn đội…".
- Fit: phone 789/844, laptop 513/800 — vừa.

### 06 Bỏ phiếu — phone (`06-bo-phieu-phone.png` vs `res-audit-vote-phone.png` / `res-audit-vote-laptop.png`)

- Thiết kế: header "Bỏ phiếu / Bơ đề cử đội này" + 24s; track tròn; thẻ đội viền xanh với 3 avatar + tên (Hải, Gấu, Cú); 2 thẻ lớn xanh lá "Đồng ý" (tick tròn) / đỏ "Từ chối" (X tròn); hàng 7 avatar nhỏ (viền xanh = đã bỏ phiếu); "Đã bỏ phiếu 4/7 · phiếu lật cùng lúc"; "Từ chối liên tiếp" + chấm + "2/5".
- Live: panel "Bỏ phiếu cho đội này" + "Hải · Mít — Đội 2 người" (tên dạng text, không có thẻ avatar đội) + hint "Đồng ý hay từ chối? Phiếu lật cùng lúc." + 2 nút thường xanh "✓ Đồng ý" / đỏ "✗ Từ chối" (cao ~48px, không phải thẻ lớn); sau khi bỏ phiếu, nút biến thành dòng "✓ Đã bỏ phiếu 4/5"; trạng thái ai đã bỏ phiếu hiện bằng tag trên thẻ người chơi + chấm xanh trên avatar (M5). Chấm từ chối chỉ ở đầu bàn, không trong panel.
- Fit: phone 696/844, laptop 570/800 — vừa.

### 07 Lật phiếu (`07-lat-phieu-phone.png` / `07-lat-phieu-laptop.png` vs `res-audit-reveal-phone.png` / `res-audit-reveal-laptop.png`)

- **H3 — khác hẳn cấu trúc.** Thiết kế: lưới thẻ phiếu lớn (thẻ xanh ✓ / thẻ đỏ ✗) trên avatar + tên từng người; số đếm lớn "4 đồng ý | 3 từ chối"; banner xanh "Đội được duyệt"; nút vàng "Làm nhiệm vụ" (laptop: eyebrow "BỎ PHIẾU · ĐỘI CỦA BƠ: HẢI, GẤU, CÚ" + layout giữa màn hình).
- Live: panel nhỏ "Kết quả bỏ phiếu: [✓ Hải] [✓ Mít] [✓ Bơ] [✓ Na] [✓ Táo]" (chip xanh/đỏ) + 1 dòng feed "Bỏ phiếu: 5 đồng ý · 0 từ chối — đội được duyệt"; **không có** số đếm lớn, banner duyệt, nút "Làm nhiệm vụ" — game tự chuyển sang giai đoạn tiếp theo. Panel lật phiếu vẫn còn hiển thị trong lúc làm nhiệm vụ (không phải màn riêng).
- Hệ quả cần PO quyết: màn lật phiếu "lớn" là khoảnh khắc drama của game; live hiện tại lược thành 1 dòng. Nếu giữ hướng "bớt chữ, hiệu ứng thay diễn giải" thì có thể làm hiệu ứng lật chip thay vì vẽ lại đúng thiết kế — nhưng vẫn cần quyết.

### 08 / 08b Nhiệm vụ — phone (`08-nhiem-vu-khang-chien-phone.png`, `08b-nhiem-vu-diep-vien-phone.png` vs `res-audit-mission-phone-res.png`, `res-audit-mission-laptop.png`)

- Thiết kế: header "Nhiệm vụ 3 / Bạn đang trong đội" + 19s; track tròn; tiêu đề lớn "Chọn 1 lá, chỉ mình bạn biết"; 2 lá lớn: xanh sao "Thành công" (viền vàng khi chọn) / đỏ sao nổ "Thất bại"; KC: lá Thất bại mờ + icon ổ khóa; ĐV: lá Thất bại được chọn (viền vàng); dòng chú thích vai; nút xác nhận "Chơi lá Thành công" (xanh) / "Chơi lá Thất bại" (đỏ).
- Live: panel "Làm nhiệm vụ" + hint "Chọn 1 lá — bí mật, chỉ số lá Thất bại được lộ." + 2 nút 110×140: xanh "✓ Thành công" / đỏ "✗ Thất bại". **Bấm là chơi ngay, không có bước chọn + xác nhận** (M6). KC: lá Thất bại xám + dòng nhỏ "Kháng chiến bắt buộc chọn Thành công" **nằm trong lá** (không có icon ổ khóa). ĐV (bản laptop `res-audit-mission-laptop.png`, Hải là Điệp viên): cả 2 lá đều bấm được. Không có viền vàng chọn lá, không có tiêu đề lớn "Chọn 1 lá…".
- **H4 — fit: mission-phone-res bottom 852/844, TRÀN 8px.** Khi dòng feed + panel lật phiếu cùng hiện, 2 lá bài bị cắt nhẹ ở mép dưới (xem `res-audit-mission-phone-res.png`: viền dưới panel không còn trong khung hình). Đây là màn duy nhất tràn trong đợt đo. Bản laptop vừa (684/800).
- 08b phone (Điệp viên) chưa chụp được ảnh phone — xem mục "Chưa audit được".

### 09 Kết quả nhiệm vụ — phone (`09-ket-qua-nhiem-vu-phone.png` vs `res-audit-mission-result-phone.png` / `res-audit-mission-result-laptop.png`)

- **H2 — live không có màn này.** Thiết kế: header "Kết quả nhiệm vụ 3 / Chỉ lộ số lá, không lộ người"; track (ô NV3 đỏ); 3 lá xòe (Thành công, Thất bại, Thành công); dấu đỏ nghiêng "THẤT BẠI"; "1 lá Thất bại"; tỉ số "★ Kháng chiến 1 ✹ Điệp viên 2"; nút vàng "Tiếp tục".
- Live: sau khi đủ lá, slot NV đổi màu đỏ/xanh + 1 dòng feed "Nhiệm vụ thất bại (1 lá Thất bại)" rồi **tự chuyển ngay** sang đề cử NV tiếp theo (probe xác nhận: không có text "Kết quả nhiệm vụ" + nút "Tiếp tục" ở bất kỳ thời điểm nào). Tỉ số chỉ hiện bằng 2 pill "✓ n / ✗ n" ở đầu bàn.
- Cần PO quyết: có làm màn kết quả NV (khoảnh khắc reveal) hay giữ tự chuyển.

### 10 Kết quả (`10-ket-qua-phone.png` / `10-ket-qua-laptop.png` vs `res-audit-results-phone.png` / `res-audit-results-laptop.png`)

| Element thiết kế | Live | Kết luận |
|---|---|---|
| Header "Kết quả / Ván 1" | Eyebrow vàng "Kết quả" (không có "Ván 1") | L1 |
| Banner viền đỏ: mắt lớn + "Điệp viên thắng!" + "3 nhiệm vụ thất bại" | Chữ đỏ in hoa "ĐIỆP VIÊN THẮNG!" (không banner, không mắt lớn); sub "Ba nhiệm vụ thất bại — hoặc bàn không tổ chức nổi đội."; thêm dòng tỉ số "Kháng chiến 2 · Điệp viên 3" | M7 |
| Track 5 NV dưới banner (phone) / trong thẻ (laptop) | **Không có track** — phone không có gì thay thế; laptop thay bằng 5 ô số "2–5" + 2 lá trơn | M7 + M2 |
| Hàng người chơi: avatar + tên + pill vai bên phải (đuốc "Kháng chiến" viền xanh / mắt "Điệp viên" viền đỏ), viền hàng theo phe | Avatar + tên + **vai là chữ nhỏ dưới tên** + icon tròn phải (✓ xanh / mắt đỏ), viền hàng theo phe | M7 |
| Không có danh sách nhiệm vụ | Thêm panel "Diễn biến 5 nhiệm vụ": từng NV (đội + "Thất bại (1 lá)" / "Thành công (0 lá)") | M7 — thêm ngoài thiết kế (lưu ý: đây là tóm tắt kết quả, không phải panel feed trong ván; từ "Diễn biến" ở đây không vi phạm lệnh bỏ panel feed trong ván, nhưng nên cân nhắc đổi tên để khỏi nhầm) |
| Nút vàng "Chơi ván tiếp" + nút outline "Về phòng chờ" | Host thấy cả 2 ("Chơi ván tiếp" / "Về Phòng Chờ"); người thường chỉ thấy "Chờ chủ phòng…" | M7 |
| Tên đội đọc đủ, không truncate | Đo: `scrollWidth == clientWidth` (354==354) trên cả 5 hàng ở laptop; code dùng `break-words`, không có `truncate` ở hàng kết quả (chỉ truncate ở hàng bàn/lobby) | **Giữ được** (tên ngắn trong ván này; tên dài chưa thử — xem "Chưa audit được") |
| Fit | Phone 831/844 (sát, còn 13px), laptop 719/800 — vừa | OK |

### 11 Cách chơi (`11-cach-choi-phone.png` / `11-cach-choi-laptop.png` vs `res-audit-howto-phone-top.png` / `res-audit-howto-phone-bottom.png` / `res-audit-howto-laptop-top.png`)

- Thiết kế phone là **trang dài 1900px (cuộn)**: header "Cách chơi / The Resistance · 5 nhiệm vụ" + 5 mục — "Hai phe" (2 thẻ + bảng vai 5–10), "Mỗi nhiệm vụ" (3 bước đánh số), "Lá nhiệm vụ" (2 lá + chú thích), "Số người mỗi đội" (bảng 5–10 × NV1–5, dấu * = cần 2 lá), "Từ chối 5 lần" (5 chấm đỏ 5/5 + câu luật). Laptop: hero trái "CÁCH CHƠI / Ai là điệp viên? / …" + quạt 5 lá; cột phải cuộn cùng 5 mục.
- Live là **modal** (`max-h-[85dvh]`, cuộn trong — nội dung 687px trong khung 565px phone; 666px trong 520px laptop), gồm: tiêu đề "Cách chơi" + phụ đề "5 nhiệm vụ · 5 lần từ chối là thua" + 3 đoạn text + mục "Diễn biến 5 nhiệm vụ" (bảng cỡ đội 5–10) + 1 dòng "Nhiệm vụ này cần 2 lá Thất bại mới thất bại." + nút "OK" (M8).
- Thiếu so với thiết kế: thẻ "Hai phe", **bảng số vai 5–10** (H5), 3 bước "Mỗi nhiệm vụ" có đánh số, thẻ "Lá nhiệm vụ", mục "Từ chối 5 lần" với 5 chấm đỏ (luật 5 lần chỉ nhắc trong phụ đề + 1 câu trong đoạn 3).
- Số liệu trong bảng cỡ đội của live khớp 100% thiết kế (xem "Kiểm số liệu").
- Nhãn "5 người chơi" trong bảng bị ngắt thành 2 dòng ("5 người / chơi") cả phone lẫn laptop (label `w-16` quá hẹp) — lỗi trình bày nhỏ (M8).
- B4: thiết kế vẽ trang dài 1900px cuộn; quy tắc PO là vừa 1 màn hình không scroll — live dùng modal cuộn trong nên **vẫn chưa đạt** "không scroll"; nội dung phải gọn lại hoặc chia trang trong modal.

---

## Kiểm số liệu trong thiết kế so với game thật (luật base chính thức — GIỮ SỐ THẬT, không sửa)

Đối chiếu 3 nguồn: text trong thiết kế (`frames-text.json` + PNG), code luật (`games/the-resistance/logic.ts`), và game live (probe + modal Cách chơi).

### 1. Bảng cỡ đội 5 nhiệm vụ theo số người — THIẾT KẾ ĐÚNG 100%

| Người | NV1 | NV2 | NV3 | NV4 | NV5 |
|---|---|---|---|---|---|
| 5 | 2 | 3 | 2 | 3 | 3 |
| 6 | 2 | 3 | 4 | 3 | 4 |
| 7 | 2 | 3 | 3 | 4* | 4 |
| 8 | 3 | 4 | 4 | 5* | 5 |
| 9 | 3 | 4 | 4 | 5* | 5 |
| 10 | 3 | 4 | 4 | 5* | 5 |

`*` = cần 2 lá Thất bại. Khớp `TEAM_SIZES` trong code và khớp bảng trong modal Cách chơi live (đã chụp `res-audit-howto-phone-bottom.png`). Track ở các màn thiết kế cũng đúng hàng 7 người (2,3,3,4,4). **Giữ số thật.**

### 2. Số vai theo số người — THIẾT KẾ ĐÚNG 100%

| Người | Kháng chiến | Điệp viên |
|---|---|---|
| 5 | 3 | 2 |
| 6 | 4 | 2 |
| 7 | 4 | 3 |
| 8 | 5 | 3 |
| 9 | 6 | 3 |
| 10 | 6 | 4 |

Khớp `ROLE_TABLE` trong code; probe xác nhận ván 5 người chia đúng 2 Điệp viên (Hải + Táo ván 1; kết quả reveal đúng 2 spy). **Giữ số thật.** Vấn đề duy nhất là live không hiển thị bảng này ở đâu (H5) — đó là thiếu UI, không phải sai số.

### 3. Luật 5 lần từ chối / NV4 cần 2 lá — THIẾT KẾ ĐÚNG

- 5 đội liên tiếp bị từ chối → Điệp viên thắng cả ván: thiết kế mục "Từ chối 5 lần / 5/5" đúng; code `REJECT_LIMIT = 5`; live có track 5 chấm + cảnh báo từ lần thứ 3 ("Đã từ chối 3/5 — tới 5 là Điệp viên thắng!"). **Giữ số thật.**
- NV4 cần 2 lá Thất bại ở bàn ≥7 người: thiết kế đánh dấu `*` ở NV4 hàng 7–10 + chú thích "* Cần 2 lá Thất bại" đúng; code `failsNeeded = missionIndex === 3 && playerCount >= 7 ? 2 : 1`; live hiện dòng "Nhiệm vụ này cần 2 lá Thất bại mới thất bại" khi áp dụng + huy hiệu "×2" trên slot. **Giữ số thật.** (Ván audit 5 người nên trường hợp này không gặp trực tiếp trên live — đã xác minh bằng code + text modal.)

### Timer lobby — THIẾT KẾ ĐÚNG

30/60/90/Tự do, mặc định 60s: khớp `DEFAULT_CONFIG = { turnSeconds: 60 }`; probe xác nhận `aria-pressed`: 60s=true, còn lại false. **Giữ số thật.**

**Kết luận số liệu: không có số nào trong thiết kế lệch luật thật. Toàn bộ bảng trên giữ nguyên, không đưa vào danh sách sửa code.**

---

## Số liệu fit từng màn live (inner-container `getBoundingClientRect().bottom` sau `scrollTo(0,0)` + settle)

| Màn | Phone 390×844 (bottom/vh) | Laptop 1280×800 (bottom/vh) | Kết luận |
|---|---|---|---|
| 01 Landing | 815/844 | 792/800 | Vừa |
| 02 Lobby (5 người) | 679/844 | 771/800 | Vừa |
| 04 Bàn chơi (NV1) | 538/844 | 423/800 | Vừa, nhưng trống nhiều (M9) |
| 05 Chọn đội | 789/844 | 513/800 | Vừa |
| 06 Bỏ phiếu | 696/844 | 570/800 | Vừa |
| 07 Lật phiếu | 724/844 | 684/800 | Vừa |
| 08 Nhiệm vụ (KC) | **852/844 — TRÀN 8px** | 684/800 | **H4 — phone tràn** |
| 08b Nhiệm vụ (ĐV) | chưa chụp phone | 684/800 (cùng màn với 08 laptop) | Xem "Chưa audit được" |
| 09 Kết quả NV | không có màn này trên live | không có màn này trên live | H2 |
| 10 Kết quả | 831/844 | 719/800 | Vừa (phone còn 13px) |
| 11 Cách chơi (modal) | nội dung 687px trong khung 565px — **cuộn trong** | nội dung 666px trong khung 520px — **cuộn trong** | M8/B4 — modal tự vừa khung 85dvh nhưng nội dung vẫn cuộn |
| Sau NV1 thất bại (bàn) | 577/844 | 552/800 | Vừa |

Chỉ 1 màn tràn: 08 phone (Kháng chiến). Màn kết quả phone (831/844) và landing phone (815/844) sát mép nhưng vẫn vừa.

---

## Ranh giới của PO (ghi nhận, KHÔNG đưa vào danh sách sửa)

- **B1 — Panel "Diễn biến" (nhật ký) PHẢI BỎ.** Thiết kế có: màn 04 phone vẽ 3 dòng feed ("Nhiệm vụ 1 thành công", "Nhiệm vụ 2 thất bại · 1 lá", "Đội của Gấu bị từ chối…"); màn 04 laptop vẽ panel phải "Diễn biến" + nút Chat/Cách chơi. **Game live KHÔNG làm theo** (đúng lệnh Hải Anh bỏ panel này ở mọi game): laptop chỉ có panel Chat; phone chỉ hiện 1 dòng sự kiện mới nhất. Không khôi phục feed khi áp thiết kế. (Lưu ý: chữ "Diễn biến 5 nhiệm vụ" ở màn kết quả live và modal Cách chơi là tiêu đề danh sách tóm tắt, không phải panel nhật ký trong ván — nhưng nên cân nhắc đổi tên để khỏi nhầm với panel đã bỏ.)
- **B2 — Không copy UI giả (bot / ready-up).** Thiết kế **không vẽ** nút bot hay pill sẵn sàng nào; live v1 cũng không có bot, không có flow ready-up. Không có xung đột ở đây — ghi nhận để khỏi ai thêm vào khi áp thiết kế.
- **B3 — "Bớt chữ, hiệu ứng thay diễn giải" thắng thiết kế khi xung đột.** Những chỗ thiết kế còn nhiều chữ mà game nên giữ gọn (đừng copy nguyên chữ khi áp thiết kế): (a) màn 11 Cách chơi — 5 mục dài, live modal 3 đoạn ngắn đã gọn hơn (nhưng thiếu bảng vai, xem H5); (b) màn 04 feed 3 dòng — live lược thành 1 dòng là đúng hướng (và còn bị cấm bởi B1); (c) màn 05/06 — thiết kế dùng chữ giải thích ("Chọn 3 người đi nhiệm vụ", "Đã bỏ phiếu 4/7 · phiếu lật cùng lúc"), live đã gọn hơn bằng tag trạng thái trên thẻ người chơi; (d) màn 08 — thiết kế có 2 dòng chú thích vai, live gộp vào 1 dòng trong strip vai + ghi chú trong lá bài. Khi áp thiết kế: ưu tiên trạng thái/hiệu ứng (viền vàng, tick, chấm) thay vì thêm chữ.
- **B4 — Màn Cách chơi phone dài 1900px (cuộn) trong thiết kế: game phải vừa 1 màn hình không scroll.** Live hiện dùng modal `max-h-[85dvh]` cuộn trong (nội dung 687px > khung 565px phone) nên **vẫn chưa đạt** yêu cầu này. Đây là mismatch cần xử lý (M8): nội dung luật phải gọn lại hoặc chia trang trong modal — đừng copy nguyên trang dài 1900px.
- **B5 — Màn kết quả: tên đội phải đọc đủ, không truncate.** Live **giữ được**: code dùng `break-words`, không có `truncate` ở hàng kết quả; đo thực tế `scrollWidth == clientWidth` (354==354) trên cả 5 hàng ở laptop, tên ngắn trong ván này không tràn. Chưa thử tên dài (xem "Chưa audit được") — khi sửa màn kết quả phải thử lại với tên 20 ký tự.

---

## Danh sách mismatch ưu tiên sửa (theo màn)

1. **01 Landing** — M1: title phone 1 dòng (giảm cỡ/chỉnh tracking ở 390px); hero bỏ "2–5" chung chung, hiện cỡ đội thật hoặc artwork 5 lá như thiết kế; laptop thêm "Vào cuộc nào!".
2. **02 Lobby** — H5: thêm thẻ tóm tắt phe (số KC/ĐV + icon đuốc/mắt theo số người hiện tại). M2: hero laptop hiện cỡ đội thật thay vì "2–5".
3. **03/03b Lộ vai** — H1: **cần PO quyết** — làm màn thẻ bí mật toàn màn hình + nút "Đã xem, vào ván" (thêm 1 bước flow) hay giữ strip trên bàn (ghi "không làm theo" có chủ đích).
4. **04 Bàn chơi** — M3: track dạng tròn có icon sao/X + số người; thêm subtitle "Điệp viên cần thắng 3" (hoặc giữ pill tỉ số — quyết 1 trong 2); banner leader viền vàng; timer dạng "48s". M9: lấp khoảng trống nửa dưới (không dùng feed — B1).
5. **05 Chọn đội** — M4: banner vàng "Chọn N người đi nhiệm vụ" kèm avatar đã chọn; tách dòng "Đã chọn a/b" khỏi nút.
6. **06 Bỏ phiếu** — M5: thẻ đội 3 avatar; 2 nút lớn xanh lá/đỏ; dòng "Đã bỏ phiếu a/b · phiếu lật cùng lúc".
7. **07 Lật phiếu** — H3: **cần PO quyết** — làm lưới thẻ phiếu + đếm lớn + banner "Đội được duyệt" + nút "Làm nhiệm vụ", hay giữ chip nhỏ + tự chuyển (thêm hiệu ứng lật thay chữ).
8. **08/08b Nhiệm vụ** — H4 (ưu tiên cao nhất về fit): sửa tràn 8px phone (bớt chiều cao panel/track hoặc ẩn panel lật phiếu khi vào nhiệm vụ). M6: bước chọn lá + nút xác nhận; icon ổ khóa cho lá Thất bại của KC.
9. **09 Kết quả NV** — H2: **cần PO quyết** — làm màn reveal (3 lá + dấu THẤT BẠI + tỉ số + "Tiếp tục") hay giữ tự chuyển.
10. **10 Kết quả** — M7: thêm track 5 NV; vai dạng pill có icon (đuốc/mắt) bên phải; banner thắng có mắt lớn (laptop) / viền đỏ (phone).
11. **11 Cách chơi** — H5 + M8: thêm bảng số vai 5–10 và mục "Từ chối 5 lần" 5 chấm; sửa nhãn "5 người chơi" bị ngắt 2 dòng; gọn/chia trang để hết cuộn trong modal (B4).
12. **Chung** — M10: xóa emoji (🎯 👥 🔗 👑 💬 reaction chat ✅) thay bằng icon vẽ như thiết kế. M2: mọi chỗ "2–5" chung chung → cỡ đội thật theo số người.

## Mục chưa audit được

- **08b Nhiệm vụ (Điệp viên) bản phone**: chưa có ảnh phone. Ván 1 phone là Điệp viên nhưng không vào đội nào (leader chọn theo thứ tự ghế, Táo không được chọn); ván bù phone là Kháng chiến nên không thể là Điệp viên trong cùng ván. Đã có ảnh laptop (`res-audit-mission-laptop.png`, Hải là Điệp viên, cả 2 lá đều bấm được) + code xác nhận nút Thất bại chỉ enable khi `myRole === 'spy'`. Khác biệt duy nhất giữa 08 và 08b phone là trạng thái nút Thất bại — rủi ro thấp.
- **Lobby 7–10 người**: ván audit chỉ có 5 người; thiết kế vẽ 7 người. Fit lobby ở 10 người chưa đo. Lưu ý: frame lobby phone của thiết kế ở 7 người tự nó đã tràn nhẹ (dòng "Cần ít nhất 5 người." bị cắt ở mép dưới 844 — L6).
- **Tên dài ở màn kết quả**: tên trong ván ≤ 8 ký tự + "(Bạn)"; giới hạn nhập tên là 20 ký tự. Chưa thử tên 20 ký tự để kiểm tra `break-words` có giữ tên đọc đủ không (B5).
- **NV4 cần 2 lá trên live**: ván 5 người không gặp (chỉ áp dụng từ 7 người). Đã xác minh bằng code (`failsNeeded`) + text trong modal Cách chơi.
- **Màn "tạo phòng" bản phone**: thiết kế không có bản phone cho "tạo phòng" (chỉ có laptop 01b); live landing phone đã chụp và audit thay thế.
- **Màn 03/03b/05/06/08/08b/09 bản laptop**: thiết kế không có; live laptop đã chụp bàn/vote/reveal/mission (trừ 03 — live không có màn vai).
- **Avatar riêng từng người**: 5 tài khoản probe mới đều dùng avatar mặc định (mèo cam) vì avatar lấy từ lựa chọn đã lưu của từng máy — không đánh giá được "mỗi người 1 con vật khác nhau" như thiết kế vẽ; trên máy thật mỗi người đã chọn avatar riêng thì sẽ khác nhau.

---

## Bổ sung — 6 màn laptop mới từ design-project (worker 3, 2026-12-01)

- Bundle live đã kiểm curl trước khi làm việc: `client/dist` đang serve `index--xUXtpms.js` trên cổng 4173 (khớp bundle Part A/B).
- Thiết kế: `loop/design-project/` serve cổng 4181; 6 file `Desktop-TR-Role.dc.html`, `Desktop-TR-Role-Spy.dc.html`, `Desktop-TR-Pick.dc.html`, `Desktop-TR-Mission.dc.html`, `Desktop-TR-Mission-Spy.dc.html`, `Desktop-TR-MissionResult.dc.html`, render viewport laptop 1280×800.
- Script render mới: `~/workspace/ct-harness/check/resistance-desktop-render.mjs` → 6 PNG + `frames-desktop-text.json` trong `loop/design-resistance/` (`d1-role-laptop.png`, `d2-role-spy-laptop.png`, `d3-pick-laptop.png`, `d4-mission-laptop.png`, `d5-mission-spy-laptop.png`, `d6-mission-result-laptop.png`). Đã xem bằng mắt cả 6 PNG.
- Ảnh live laptop đối chiếu: Part B `loop/resistance-partB/` (`resB-propose-laptop.png`, `resB-mission-res-laptop.png`, `resB-mission-spy-laptop.png`, `resB-mission-result-laptop.png`) + chụp mới đợt này `loop/resistance-desktop-live/` (`resC-role-res-laptop.png`, `resC-role-spy-laptop.png`, `resC-role-fit.json`) — script `~/workspace/ct-harness/check/resistance-desktop-role-probe.mjs`, ván 5 người mã 64GVM (Hải/Bơ/Na Kháng chiến, Mít/Táo Điệp viên — chia đúng 3/2).
- Số đo fit live laptop (Part B `resB-fit.json` + đợt này): bàn 548/800, chọn đội 686/800, bỏ phiếu 756/800, nhiệm vụ KC/ĐV 700/800, kết quả 649/800, overlay lật phiếu / kết quả NV / lộ vai 800/800 — **tất cả vừa, không tràn**.

### Pattern chung của 6 màn laptop mới (thiết kế)

Bố cục 2 cột: **panel trái** (nền gradient tối, KHÔNG có tranh minh hoạ lớn — chỉ eyebrow vàng + tiêu đề lớn + 1–2 dòng phụ, nửa dưới panel trống) + **cột nội dung 520px** (viền trái, header + nội dung + nút CTA vàng/xanh/đỏ sát đáy). Nút quay về "‹ Sảnh game" (pill, góc trái panel trái) dẫn tới `Desktop-Hub-w99t.dc.html` (hub laptop) ở cả 6 màn. Ngoài ra mỗi màn còn 1 nút/icon quay về thứ hai ở đầu cột nội dung (d1/d2: icon "<" → `TR-Lobby.dc.html`; d3: icon "<" → `TR-Table.dc.html`; d4/d5/d6: không có). Lưu ý wiring: các nút "tiếp theo" của 6 màn laptop này đều dẫn tới file **phone** (`TR-Table` / `TR-Vote` / `TR-MissionResult` / `TR-Results`), không phải file `Desktop-TR-*` tương ứng — project thiết kế nối click-through tuyến tính, không tách flow theo thiết bị.

| Màn | Panel trái (eyebrow / tiêu đề / phụ) | Cột nội dung 520px |
|---|---|---|
| d1 Nhận vai KC | VAI BÍ MẬT / "Xem vai của bạn" / "Phe Kháng chiến hay Gián điệp? Giữ kín cho đến khi đúng lúc." | "< Vai bí mật của bạn / Đừng cho ai thấy màn hình" + thẻ xanh "THẺ BÍ MẬT" (mèo + đuốc + "Kháng chiến") + hàng 4 đuốc + 3 mắt + nút vàng "Đã xem, vào ván" |
| d2 Nhận vai ĐV | GIÁN ĐIỆP / "Bạn là Gián điệp" / "Biết đồng bọn, phá nhiệm vụ mà không bị bắt." | Như d1, thẻ đỏ (cáo + mắt + "Điệp viên") + "Đồng đội điệp viên" Mít, Cú (vòng đỏ) + nút vàng "Đã xem, vào ván" |
| d3 Chọn đội | CHỌN ĐỘI / "Chọn đội đi nhiệm vụ" / "Trưởng đội chọn người, cả nhóm bỏ phiếu duyệt." | "Chọn đội / Bạn là Leader · đội 3 người" + timer 37s + track tròn (sao, X, 3 vàng, 4 ×2, 5; số người 2,3,3,4,4) + banner vàng "Chọn 3 người đi nhiệm vụ" + 3 avatar đã chọn + danh sách 7 hàng dọc có vòng tick (Hải/Gấu/Cú đã chọn) + nút vàng "Đề cử đội này" + "Đã chọn 3/3" |
| d4 Nhiệm vụ KC | NHIỆM VỤ / "Thành công hay thất bại" / "Mỗi thành viên úp một lá kết quả." | "Nhiệm vụ 3 / Bạn đang trong đội" + 19s + track + "Chọn 1 lá, chỉ mình bạn biết" + 2 lá lớn (Thành công viền vàng đã chọn / Thất bại mờ + icon ổ khóa) + "Kháng chiến chỉ được chọn Thành công." + nút xanh "Chơi lá Thành công" |
| d5 Nhiệm vụ ĐV | NHIỆM VỤ / "Gián điệp: phá hay giả vờ" / "Bạn được phép chọn thất bại." | Như d4, cả 2 lá đều sáng, lá Thất bại viền vàng đã chọn + "Điệp viên được chọn Thành công hoặc Thất bại." + nút đỏ "Chơi lá Thất bại" |
| d6 Kết quả NV | KẾT QUẢ / "Kết quả nhiệm vụ" / "Lá được trộn và lật ra, không biết ai đã bỏ." | "Kết quả nhiệm vụ 3 / Chỉ lộ số lá, không lộ người" + track (ô NV3 đỏ) + 3 lá xòe (Thành công, Thất bại, Thành công) + dấu đỏ "THẤT BẠI" + "1 lá Thất bại" + tỉ số "★ Kháng chiến 1 ✹ Điệp viên 2" + nút vàng "Tiếp tục" |

### Bảng mismatch bổ sung (6 màn laptop mới)

| # | Mức | Màn | Mismatch (thiết kế laptop mới → live bundle --xUXtpms.js) |
|---|---|---|---|
| D-H1 | Cao | Cả 6 màn (thiết kế tự lỗi) | **File thiết kế cao 860px, hơn viewport laptop 800px 60px**: đo ở viewport 1280×800, nút CTA cuối bị cắt — "Đã xem, vào ván" / "Chơi lá…" / "Tiếp tục" bottom 844 (cắt 44px), "Đề cử đội này" bottom 818 (cắt 18px) + dòng "Đã chọn 3/3" dưới nút cắt ~55px. Live không bị lỗi này (fit laptop Part B + đợt này đều ≤800). Khi áp thiết kế phải nén nội dung về ≤800, không copy nguyên khung 860. (Cùng loại L6 ở bản phone.) |
| D-H2 | Cao | d1/d2 Nhận vai | **Còn lệch cấu trúc — cần PO quyết.** Part A/B đã sửa H1 đúng hướng: live laptop CÓ overlay lộ vai toàn màn hình (`resC-role-res/spy-laptop.png`): thẻ bí mật xanh/đỏ + avatar + đuốc/mắt + "Đã xem, vào ván" đều khớp thiết kế, hàng đuốc/mắt đếm đúng số phe theo cỡ bàn (ván 5 người: 3 đuốc + 2 mắt; thiết kế vẽ 4 + 3 cho ván 7 người — đúng hàng của từng cỡ bàn, không sai số). Nhưng live là **overlay giữa màn hình trên nền bàn**, không phải **màn 2 cột** như thiết kế: không có panel trái hero ("VAI BÍ MẬT / Xem vai của bạn"), không có nút back (đúng flow — không thể quay lại từ màn lộ vai), thẻ live rộng hơn nên "Kháng chiến" vừa 1 dòng (thiết kế ngắt 2 dòng, xem D-L2). Giữ overlay hay làm đúng màn 2 cột là quyết của PO. |
| D-H3 | Cao | d6 Kết quả NV | **Còn lệch cấu trúc — cần PO quyết.** Part A/B đã sửa H2 đúng hướng: live laptop CÓ overlay kết quả NV (`resB-mission-result-laptop.png`): dấu "THẤT BẠI" + số lá + tỉ số "Kháng chiến 0 · Điệp viên 1" (kèm icon đuốc/mắt) + nút vàng "Tiếp tục" đều khớp thiết kế. Nhưng live là **overlay giữa màn hình**, không phải **màn 2 cột**: không có panel trái hero, không có track 5 NV, lá nhỏ (~60×90, chỉ hiện lá đã chơi — ảnh này 2 lá Thất bại vì đội 2 người đều phá) thay vì 3 lá xòe lớn như thiết kế. Giữ overlay hay làm đúng màn 2 cột là quyết của PO. |
| D-M1 | Trung | d3 Chọn đội | **Đã sửa 1 phần ở Part A/B, còn lệch cấu trúc.** Live laptop đã có banner vàng "Chọn 2 người đi nhiệm vụ" kèm avatar đã chọn (ô trống nét đứt) + dòng "Đã chọn 1/2" tách khỏi nút "Đề cử đội này" (M4 đã sửa phần banner/đếm). Còn lệch: live chọn bằng cách chạm **thẻ người chơi trên lưới bàn** (thẻ được chọn viền vàng), không có **danh sách dọc 7 hàng + vòng tròn tick**; track tròn nằm ở đầu bàn chứ không trong panel chọn; bố cục live là **bàn + panel Chat phải**, không phải màn 2 cột chuyên biệt (panel trái hero + cột 520px). |
| D-M2 | Trung | d4/d5 Nhiệm vụ | **Đã sửa gần hết ở Part A/B, còn lệch dạng trình bày.** Live laptop đã có: tiêu đề "Chọn 1 lá, chỉ mình bạn biết" khớp chữ; bước **chọn lá (viền vàng + tick) rồi bấm nút xác nhận** "Chơi lá Thành công/Thất bại" (M6 đã sửa); lá Thất bại của KC **có icon ổ khóa + xám** (M6 đã sửa); ĐV chọn được cả 2 lá, nút đỏ "Chơi lá Thất bại" khớp. Còn lệch: live là **panel nhúng trong bàn + Chat phải** (không phải màn 2 cột); lá live nhỏ hơn (~110×140, icon ✓/✗ nhỏ — L5 vẫn còn) so với lá lớn thiết kế (~130×200, sao xanh / sao nổ đỏ); **không có dòng chú thích vai** dưới lá ("Kháng chiến chỉ được chọn Thành công." / "Điệp viên được chọn Thành công hoặc Thất bại.") — live lược dòng này, đúng hướng B3 (bớt chữ) nhưng mất 1 dòng giải thích mà thiết kế có. |
| D-M3 | Trung | Chung (bố cục) | **Live laptop không có panel trái hero ở bất kỳ màn nào trong 6 màn này** — bố cục live là bàn chơi + panel Chat phải (hoặc overlay giữa màn hình). Panel trái thiết kế chỉ có tiêu đề + gradient, **không có tranh minh hoạ lớn** — ghi nhận như vậy theo dặn của Hải Anh (giữ nguyên tiêu đề + gradient), **không đề xuất vẽ thêm tranh**. Áp đúng pattern 2 cột sẽ là thay đổi bố cục lớn trên laptop, cần PO quyết trước khi làm Part C, không phải sửa lẻ từng element. |
| D-L1 | Thấp | Chung (nút back) | Thiết kế vẽ **2 nút back trên cùng 1 màn**: pill "‹ Sảnh game" (panel trái) + icon "<" (đầu cột nội dung). Live chỉ có 1 pill chữ "← Sảnh game" (L2 vẫn còn — khác dạng icon). Chức năng khớp: "Sảnh game" thiết kế → hub laptop, live → sảnh game. |
| D-L2 | Thấp | d1 (thiết kế tự lỗi) | Tiêu đề vai "Kháng chiến" trong thẻ bí mật bị **ngắt 2 dòng** ("Kháng / chiến") vì thẻ thiết kế hẹp; live overlay thẻ rộng hơn nên vừa 1 dòng. Lỗi trình bày của file thiết kế, không phải lỗi live. |
| D-L3 | Thấp | d3/d4/d5 (số liệu) | Khác số do **trạng thái ván khác nhau, không phải sai số**: thiết kế vẽ ván 7 người (NV3, đội 3, track 2,3,3,4,4, timer 37s/19s); live probe ván 5 người (NV1/NV2, đội 2, track 2,3,2,3,3, timer 56s/57s). Cả hai đều đúng hàng của cỡ bàn mình; timer cùng định dạng giây. |
| D-L4 | Thấp | d6 (số liệu) | Khác số do trạng thái ván: thiết kế "1 lá Thất bại", tỉ số "Kháng chiến 1 · Điệp viên 2" (ván 7 người, đội 3); live "2 lá Thất bại", tỉ số "Kháng chiến 0 · Điệp viên 1" (ván 5 người, đội 2, cả 2 đều phá). Số live đúng ván đó, không sai. |

### Đã đúng rồi (Part A/B) — ghi rõ để khỏi sửa lại

- **H1 lộ vai**: overlay laptop có thẻ bí mật + đồng đội điệp viên (tên + avatar viền đỏ) + hàng đuốc/mắt đếm phe + nút "Đã xem, vào ván" — khớp thiết kế về nội dung, chỉ khác dạng trình bày (overlay thay vì màn 2 cột, D-H2).
- **H2 kết quả NV**: overlay laptop có dấu "THẤT BẠI" + số lá + tỉ số kèm icon đuốc/mắt + nút "Tiếp tục" — khớp thiết kế về nội dung, chỉ khác dạng trình bày (D-H3).
- **M6 nhiệm vụ**: chọn-lá + nút xác nhận + icon ổ khóa cho lá Thất bại của KC — đã sửa, chỉ còn lệch kích thước lá + thiếu dòng chú thích vai (D-M2).
- **M4 chọn đội**: banner vàng kèm avatar đã chọn + dòng "Đã chọn a/b" tách khỏi nút — đã sửa, chỉ còn lệch dạng danh sách (D-M1).
- **Track tròn + timer giây + "n/5" từ chối**: live laptop đã có track 5 nút tròn có số người dưới mỗi nút, timer "56s"/"57s", "Lượt từ chối liên tiếp ○○○○○ 0/5" — khớp thiết kế (M3/L4 đã sửa phần này).
- **Fit laptop**: tất cả màn live laptop liên quan đều vừa 800 (xem số đo đầu mục), không màn nào tràn — khác với phone 08 tràn 8px (H4 vẫn còn ở phone).

### Ranh giới PO — áp cho 6 màn laptop mới (ghi nhận, KHÔNG đưa vào danh sách sửa)

- **B1 — Không panel "Diễn biến":** 6 màn laptop mới của thiết kế **không vẽ** panel Diễn biến; live cũng không có — không xung đột, không khôi phục.
- **B2 — Không copy UI giả:** 6 màn thiết kế không vẽ nút bot hay pill sẵn sàng; live không có — không xung đột.
- **B3 — Bớt chữ thắng thiết kế:** 6 màn mới ít chữ sẵn (mỗi màn 1 dòng chú thích vai ở d4/d5); live lược luôn dòng chú thích vai ở nhiệm vụ, chỉ giữ icon ổ khóa + trạng thái lá — đúng hướng bớt chữ. Panel trái thiết kế có 2 dòng phụ/tiêu đề — khi áp màn 2 cột thì giữ tiêu đề + phụ ngắn, đừng thêm chữ giải thích.
- **B4 — Số thật:** track, số vai (đuốc/mắt), 5 lần từ chối, NV4 cần 2 lá (huy hiệu ×2 trên track ở d3–d6) đều đúng luật; live hiển thị đúng theo cỡ bàn thực tế (D-L3/D-L4). Giữ số thật.
- **B5 — Vừa 1 viewport, không scroll:** live đạt (fit ≤800). **Thiết kế tự vi phạm** (file 860px, D-H1) — khi áp phải nén về ≤800, không copy nguyên khung 860.

### Mục chưa audit được (bổ sung)

- **Laptop 7–10 người:** cả thiết kế (ván 7 người) lẫn live probe (ván 5 người) đều chưa cho thấy laptop ở 10 người; fit cột 520px ở 10 hàng chọn đội (d3) chưa đo — file thiết kế d3 ở 7 hàng đã cao 860px, thêm 3 hàng sẽ càng tràn nếu áp nguyên khung.
- **Overlay kết quả NV khi có lá Thành công:** ảnh live `resB-mission-result-laptop.png` chỉ có 2 lá Thất bại (đội 2 người đều phá); chưa thấy ảnh overlay hiện cả lá Thành công lẫn Thất bại cùng lúc để đối chiếu với 3 lá xòe của thiết kế d6.
- **Các màn laptop mới của game khác** trong cùng project (Saboteur, Sushi Go!, Coup, Gián điệp, Uno, Mèo Nổ, Ma Sói) đã xác nhận file có trong `loop/design-project/` (65 file `Desktop-*.dc.html` cho 7 game đó + 5 file Uno), **không audit trong đợt này**, chờ đợt sau.
