# Audit Saboteur laptop — Live vs 6 màn thiết kế mới

- **Ngày audit:** 2026-12-01 (giờ Asia/Saigon)
- **Live:** http://127.0.0.1:4173, bundle `index-BQtlVPHF.js` (commit 45bd5d13; đã kiểm bằng `curl` trước khi chạy — đúng bundle, không cần khởi động lại server)
- **File thiết kế:** `loop/design-saboteur-laptop/` — 6 ảnh + `NOTES.md` (đã đọc bằng mắt)
- **Ván live đã chơi:** 2 ván 5 người (Hải, Mít, Bơ, Sóc, Gấu), tất cả 5 page đều viewport laptop 1280×800.
  Ván 1 (probe chính): chụp đủ vai/đặt/phá/bản đồ; hết 480s chưa tới vàng (vòng sau bị màn lộ vai chặn click do probe thiếu dismiss lặp — lỗi của probe, không phải của game; đã sửa ở probe vàng).
  Ván 2 (probe vàng, bot thử mọi lá đường): vòng 1 phá hoại thắng, **vòng 2 thợ mỏ tìm thấy vàng**, chụp được khoảnh khắc + chia vàng. 88 lượt.
- **Script chụp:** `~/workspace/ct-harness/check/saboteur-laptop-audit-probe.mjs` (broker aedes riêng cổng 9031)
  và `saboteur-laptop-audit-goldprobe.mjs` (adapt từ `saboteur-final-goldprobe.mjs`, broker 9032, bot thử mọi lá đường).
- **Ảnh live:** `loop/saboteur-laptop-audit-shots/` (xem §5)
- **Lưu ý phạm vi:** audit này chỉ đối chiếu 6 màn laptop mới với live. So với audit cũ
  (`loop/saboteur-design-audit.md`, bundle CRZ-sL2c), nhiều mục đã được sửa trên live — ghi rõ ở từng mục
  ("đã sửa") để không báo trùng.

## 1. Bảng tóm tắt mismatch theo màn

| Màn | Cao | Trung | Thấp | Tổng |
|---|---|---|---|---|
| 01 Nhận vai Thợ mỏ | 1 | 0 | 3 | 4 |
| 02 Vai Kẻ phá hoại | 1 | 0 | 2 | 3 |
| 03 Đặt lá đường | 0 | 3 | 3 | 6 |
| 04 Phá dụng cụ | 0 | 1 | 4 | 5 |
| 05 Bản đồ | 0 | 1 | 3 | 4 |
| 06 Lật đích / tìm thấy vàng | 0 | 1 | 2 | 3 |
| **Tổng** | **2** | **6** | **17** | **25** |

Fit tất cả các màn live đều vừa 1 viewport 1280×800 (xem §4) — trái ngược với bản thiết kế
(tràn 860px, xem "Điểm thiết kế sai").

## 2. Mismatch (mỗi dòng một việc sửa)

### Màn 01 — Nhận vai Thợ mỏ

1. **[cao] Live không có layout 2 cột laptop cho màn lộ vai — thiếu toàn bộ panel trái.**
   Thiết kế: panel trái nền gradient nâu + nút "‹ Sảnh game" + eyebrow "VAI BÍ MẬT" + tiêu đề lớn
   "Xem vai của bạn" + mô tả "Thợ mỏ hay Kẻ phá hoại? Che màn hình, đừng để ai thấy."
   Live: overlay toàn màn hình 1 cột, thẻ vai căn giữa, nền `#1E1409` phẳng, không có panel trái,
   không có nút về sảnh, không có eyebrow/tiêu đề/mô tả.
   Gợi ý: làm màn lộ vai dạng 2 cột trên ≥1024px theo khung chung của thiết kế (panel trái + cột 520px),
   hoặc PO chốt giữ overlay giữa màn hình (khi đó sửa file thiết kế bỏ panel trái).
   File: `client/src/games/saboteur/GameApp.tsx` — `RoleRevealOverlay` (~L479).
2. **[thấp] Gradient thẻ vai khác một chút ở đáy.** Thiết kế: `linear-gradient(165deg, #F5B02E, #92400E)`.
   Live: `#F5B02E → #B45309` (đáy sáng/cam hơn). Gợi ý: đổi đáy thành `#92400E` cho khớp.
   File: `GameApp.tsx` ~L483.
3. **[thấp] Mèo trên thẻ vai màu hồng, thiết kế mèo cam.** Live dùng `RoleCat` tô màu theo seed người chơi
   (mèo hồng ở ván audit); thiết kế vẽ mèo cam đội mũ thợ mỏ có đèn. Mũ + đèn khớp ý đồ.
   Gợi ý: giữ màu theo seed (mỗi người một màu, phân biệt được) hoặc cố định mèo cam như thiết kế —
   PO chốt; mặc định đề xuất giữ màu seed.
4. **[thấp] Không có nút quay về "‹" trong màn lộ vai.** Thiết kế có nút "‹" đầu cột 520px.
   Live: muốn về sảnh phải bấm "Đã xem, bắt đầu đào" vào bàn rồi mới thấy "← Sảnh game".
   Gợi ý: nếu làm màn 2 cột thì thêm nút quay về; nếu giữ overlay thì bỏ qua (không bắt buộc).

Các phần đã khớp màn 01: tiêu đề "Vai bí mật của bạn" + phụ "Đừng cho ai thấy màn hình",
thẻ vai có "VAI CỦA BẠN" + tên vai "Thợ mỏ" + 3 icon dụng cụ (cuốc/đèn/xe) + pill "Đào tới vàng",
pill dưới thẻ "Thợ mỏ", nút "Đã xem, bắt đầu đào" (chữ + màu vàng khớp).

### Màn 02 — Vai Kẻ phá hoại

5. **[cao] Như #1: không có panel trái 2 cột.** Thiết kế: eyebrow "KẺ PHÁ HOẠI" + tiêu đề
   "Bạn là Kẻ phá hoại" + mô tả "Giả làm thợ mỏ, làm hỏng đường hầm và không để lộ thân phận."
   Live: cùng overlay 1 cột như màn 01, chỉ khác nội dung thẻ.
   Gợi ý/file: như #1 (`RoleRevealOverlay`).
6. **[thấp] Gradient thẻ vai khác ở đáy.** Thiết kế: `linear-gradient(165deg, #7F1D1D, #111827)` (đáy xanh đen).
   Live: `#7F1D1D → #450A0A` (đáy đỏ sẫm). Nhìn thực tế vẫn tối và ra chất phá hoại; khác tông nhẹ.
   Gợi ý: đổi đáy thành `#111827` cho khớp. File: `GameApp.tsx` ~L483.
7. **[thấp] Mèo hồng + mũ lưỡi trai đen (live) vs mèo cam + mũ đen (thiết kế).** Mũ đen khớp;
   màu mèo theo seed như #3. 3 icon dụng cụ đỏ sẫm + pill "Chặn đường, giấu mặt" + pill "Kẻ phá hoại" đều khớp.

### Màn 03 — Đặt lá đường

8. **[trung] Không có màn riêng "Đặt lá đường" — live làm inline trên bàn.**
   Thiết kế: màn riêng 2 cột, tiêu đề "Đặt lá đường / Chạm ô sáng để đặt", lá đã chọn phóng to giữa cột,
   nút "Xoay", banner "2 chỗ đặt được", nút "Huỷ / Đặt vào đây".
   Live: vẫn là bàn chơi 2 cột (mỏ trái + panel "Bài trên tay" phải); không có tiêu đề màn, không có panel trái.
   Đây là quyết định sản phẩm (PO chốt giữ inline hay làm màn riêng — audit cũ #29 đã nêu).
   Gợi ý: giữ inline (ít bước hơn) thì sửa file thiết kế theo live; làm màn riêng thì tách flow đặt lá
   ra khỏi bàn. File: `GameApp.tsx` — bàn chơi ~L1179, tay bài ~L1208.
9. **[trung] Nút "Xoay ↻" bị lá đã chọn che mất ~nửa nút trên laptop.**
   Live lúc chọn lá đường: lá được chọn nổi lên (viền vàng) và đè lên hàng nút phía trên — nút "Xoay ↻"
   chỉ còn thấy nửa trên, nửa dưới bị lá che (đã xác nhận bằng ảnh crop phóng to vùng tay bài).
   Vùng bị che bấm vào sẽ trúng lá chứ không trúng nút Xoay. Gợi ý: đẩy hàng nút "Xoay / Bỏ lá / Huỷ"
   lên trên hẳn vùng lá nổi, hoặc bỏ hiệu ứng nổi lên của lá đã chọn trên laptop.
   File: `GameApp.tsx` ~L1212–1231 (hàng nút + grid tay bài).
10. **[trung] Không có nút "Đặt vào đây" xác nhận.** Thiết kế: chọn ô rồi bấm "Đặt vào đây".
    Live: chạm ô sáng là đặt ngay, không xác nhận, không hoàn tác. Ít bước hơn nhưng đặt nhầm là mất lượt.
    Gợi ý: PO chốt — giữ chạm-trực-tiếp (đúng tinh thần ít thao tác) hay thêm nút xác nhận.
    File: `GameApp.tsx` — `onCellTap` ~L864.
11. **[thấp] Lá đã chọn chỉ hiện nhỏ trong tay bài, không phóng to giữa màn như thiết kế.**
    Live: lá chọn viền vàng trong grid 3 cột tay bài (~100px). Thiết kế: lá đường thẳng dọc phóng to
    (~120×170px) cạnh nút "Xoay". Gợi ý: nếu giữ inline thì chấp nhận (lá trong tay đã đủ đọc);
    nếu làm màn riêng thì phóng to như thiết kế.
12. **[thấp] Live thêm dòng caption dưới banner.** Live: "Đường góc — Đặt vào mỏ — phải nối liền về thang."
    Thiết kế không có dòng này. Ghi nhận: hữu ích, giữ nguyên.
13. **[thấp] Live thêm chrome chung (TopBar voice/?/VI-EN, "← Sảnh game", timer "60s", "Bộ rút: 35 lá").**
    Thiết kế không vẽ. Ghi nhận: chrome nền tảng chung, giữ nguyên.

Các phần đã khớp màn 03: lưới hầm **9×5** (khớp thiết kế mới), thang ở cột trái hàng giữa, 3 lá đích "?"
cột phải, ô đặt được **viền vàng nét đứt + dấu "+"** (lúc chụp đúng **2 ô**), pill **"2 chỗ đặt được"**
khớp cả chữ lẫn số thật, nút "Xoay" + "Huỷ" đều có, ô trống trên mỏ đã có nền + viền (audit cũ #17 đã sửa),
lá hành động trong tay đã có tên trên lá ("Phá Xe", "Đá lở" — audit cũ #24 đã sửa).

### Màn 04 — Phá dụng cụ

14. **[trung] Không có màn riêng "Phá dụng cụ" — live làm inline trên bàn.**
    Thiết kế: màn riêng với thẻ hành động đỏ lớn "Phá đèn" trên cùng + danh sách 4 người kèm 3 dụng cụ
    + ghi chú + nút "Huỷ / Phá đèn của Bơ". Live: chọn lá Phá trong tay bài rồi chạm chip người ngay
    trên bàn (chip mục tiêu viền xanh). Không có thẻ lớn, không có danh sách riêng.
    Gợi ý: PO chốt giữ inline hay làm màn riêng (như #8). File: `GameApp.tsx` — chip người chơi ~L1139,
    `onPlayerTap` ~L882.
15. **[thấp] Không có nút xác nhận "Phá đèn của Bơ".** Live: chạm chip là phá ngay, không hoàn tác.
    Gợi ý: giữ chạm-là-phá-ngay (1 chạm = 1 hành động, đúng tinh thần ít bước); chỉ thêm nút xác nhận
    nếu chuyển sang màn riêng.
16. **[thấp] Không có dòng ghi chú "Người đã hỏng đèn mới đi, không phá thêm được."**
    Logic live đã đúng: chip của người đã hỏng đúng dụng cụ đó thì không chọn được
    (`canTarget` loại người có `broken` chứa tool — `GameApp.tsx` ~L1141).
    Chỉ thiếu chữ giải thích; theo quy tắc hiệu ứng-thay-chữ thì trạng thái chip đã đủ nói.
    Chưa kiểm chứng bằng mắt: lúc chụp không ai bị hỏng dụng cụ nên chưa thấy chip "đã hỏng" trông ra sao.
17. **[thấp] Chip mục tiêu viền xanh, thiết kế viền vàng (người đang chọn Bơ).**
    Live dùng viền xanh cho chip chọn được khi đang cầm lá Phá; thiết kế dùng viền vàng cho người đang chọn.
    Gợi ý: đổi viền target khi phá sang vàng `#F5B02E` cho nhất quán với ô đặt được (một màu = một ý).
    File: `GameApp.tsx` ~L1145.
18. **[thấp] Danh sách thiết kế chỉ 4 người khác; live hiện cả 5 chip gồm chính mình.**
    Chip "(Bạn)" bị disabled (đã kiểm bằng DOM: `disabled: true`, 4 chip còn lại `disabled: false`) —
    tự phá đã bị chặn đúng luật (audit cũ #28 đã sửa). Chip mình mờ hơn nhưng vẫn tương đối giống chip khác;
    ghi nhận, không bắt sửa.

Các phần đã khớp màn 04: lá Phá có tên trên lá ("Phá Cuốc" — lúc chụp là phá cuốc, thiết kế vẽ phá đèn;
tên theo đúng lá rút được), caption "Phá dụng cụ · Cuốc — Phá Cuốc của một người — họ không đặt được đường.",
mỗi chip hiện đủ 3 icon dụng cụ, nút "Bỏ lá / Huỷ" có đủ.

### Màn 05 — Bản đồ

19. **[trung] Không có màn riêng "Bản đồ" và không có hộp kết quả bền vững.**
    Thiết kế: màn riêng + hộp viền vàng "Lá giữa có vàng / Chỉ mình bạn thấy" + nút "Xong, úp lại".
    Live: sau khi xem, chỉ hiện pill flash trên đầu mỏ khoảng **~4s** ("Chỉ là đá" / "Có vàng") rồi biến mất;
    sau đó chỉ còn icon 👁️ nhỏ xíu ở góc lá đích + `title` tooltip (trên cảm ứng không đọc được tooltip).
    Nếu người chơi chớp mắt/nhìn đi chỗ khác trong 4s là mất kết quả — chỉ còn nhớ bằng icon mắt.
    Gợi ý: giữ kết quả peek hiển thị bền vững tới hết lượt (pill nhỏ trên lá đích: "Có vàng" / "Chỉ là đá",
    chỉ người xem thấy), không chỉ flash 4s; thêm "Chỉ mình bạn thấy" vào pill.
    File: `GameApp.tsx` — `peekFlash` ~L658 + `MineBoard` `peek-result` ~L345, `GoalFace` ~L280.
20. **[thấp] Không có nút "Xong, úp lại".** Live: xem xong là hết lượt ngay, tự về bàn.
    Ghi nhận: không cần nút vì lượt đã kết thúc; chỉ thêm nếu làm màn riêng.
21. **[thấp] Không có tiêu đề màn "Bản đồ / Xem lén 1 lá đích".**
    Live chỉ có caption "Bản đồ — Xem lén 1 lá đích — chỉ mình bạn biết." dưới banner; ô đích viền đứt
    xanh khi chọn lá Bản đồ (khớp ý đồ). Ghi nhận: giữ nguyên, ô sáng xanh đã đủ nói.
22. **[thấp] Thẻ "Bản đồ" chỉ hiện nhỏ trong tay bài (có tên ✓), không phóng to giữa màn như thiết kế.**
    Như #11; giữ inline thì chấp nhận.

Các phần đã khớp màn 05: lưới 9×5 giống màn 03, 3 lá đích "?" viền đứt xanh khi chọn lá Bản đồ,
kết quả peek đã đọc được bằng chữ trên màn hình (audit cũ #35 đã sửa một phần — trước đây chỉ có tooltip).

### Màn 06 — Lật đích / tìm thấy vàng

23. **[trung] Màn khoảnh khắc che mất lưới hầm — không thấy lá đích lật thành vàng.**
    Thiết kế: lưới hầm vẫn thấy rõ, lá đích giữa lật thành ô cam cục vàng, 2 đích còn lại vẫn "?",
    vài hạt vàng bay quanh. Live: overlay `bg-[#1E1409]/95` làm tối gần như toàn bộ bàn (chỉ lờ mờ thấy
    bàn sau lưng), không đọc được ô đích nào, không có hạt vàng bay.
    Gợi ý: làm overlay trong suốt hơn ở vùng lưới (hoặc thu nhỏ khoảnh khắc thành banner trên bàn) để
    người chơi thấy rõ lá đích vừa lật; thêm vài hạt vàng bay.
    File: `GameApp.tsx` — `gold-found-moment` ~L1415.
24. **[thấp] Không có tiêu đề "Đã mở lá đích / Vòng N/3" trên màn khoảnh khắc.**
    Live chỉ có thẻ vàng + "Thợ mỏ tìm thấy vàng!" + nút "Chia vàng". Vòng hiện tại vẫn thấy mờ ở header
    sau lưng overlay ("Vòng 2/3"). Gợi ý: thêm dòng nhỏ "Đã mở lá đích · Vòng 2/3" trên thẻ vàng.
25. **[thấp] Không có hạt vàng bay / hiệu ứng ăn mừng quanh thẻ vàng.**
    Thiết kế vẽ vài hạt vàng bay. Live: thẻ vàng có glow (`shadow 0 0 40px`) nhưng tĩnh, không có hạt bay.
    Gợi ý: thêm 4–6 hạt vàng rơi/bay nhẹ quanh thẻ (hiệu ứng ≤600ms, tôn trọng `prefers-reduced-motion`).

Các phần đã khớp màn 06: thẻ vàng lớn gradient (`#FFD34D → #B45309`, gần thiết kế `#FDE68A → #B45309`),
dòng chữ lớn "Thợ mỏ tìm thấy vàng!" khớp từng chữ, nút "Chia vàng" khớp.
**Ngoài 6 màn (liên quan màn 06, đã sửa so với audit cũ):** màn Chia vàng live nay đã **chia ÚP**
(3 lá lưng giống nhau, "Chọn 1 lá úp.", "Hạt vàng giữ bí mật tới cuối game" — audit cũ #38 đã sửa)
và đã có **hàng thứ tự chọn** avatar + mũi tên (Mít > Hải > Sóc — audit cũ #39 đã sửa);
timer chia vàng ~30s (lúc chụp 29s).

## 3. Số liệu thiết kế vs số thật

| Số liệu | Thiết kế vẽ | Số thật (live / luật) | Kết luận |
|---|---|---|---|
| Lưới hầm | 9 cột × 5 hàng | 9×5 (`GOAL_POSITIONS [[8,2],[8,0],[8,-2]]`, `games/saboteur/logic.ts:232`) | Khớp |
| "Chỗ đặt được" (màn 03) | 2 | 2 ô hợp lệ lúc chụp (live đếm động; có lúc 3–4 ô) | Khớp lúc chụp |
| Bộ rút đầu vòng (5 người) | không vẽ | 37 lá (deck 67 − 5×6 lá; live "Bộ rút: 37 lá"; màn đặt lúc chụp 35 sau 2 lượt) | Đúng luật |
| Deck | không vẽ | 67 lá: 40 đường (31 thông + 9 cụt) + 27 hành động (9 phá, 9 sửa, 6 bản đồ, 3 đá lở) — `logic.ts:189` | Đúng luật |
| Role pool 5 người | không vẽ | 4 thợ mỏ + 2 phá hoại, 1 lá không chia (`rolePool`, `logic.ts:204`) — ván audit: Hải + Gấu phá hoại | Đúng luật |
| Vàng | không vẽ | 28 lá: 16×1, 8×2, 4×3 (`buildGoldDeck`, `logic.ts:194`) | Đúng luật |
| "Xem lén 1 lá đích" (màn 05) | 1 lá | 1 lá đúng; ván này peek lá giữa = đá ("Chỉ là đá"), không phải vàng như hình minh họa | Khác do ngẫu nhiên, không phải lỗi |
| "Vòng 1/3" (màn 06) | Vòng 1/3 | Ván audit tìm thấy vàng ở **Vòng 2/3** | Số vòng là động, không phải hằng số |
| Timer lượt | không vẽ số | 60s (live "60s" lúc bắt đầu lượt) | — |
| Timer chia vàng | không vẽ | 30s (lúc chụp 29s) | — |
| Vai trò lộ | 2 vai | Đủ cả 2 vai, 2 page khác nhau đã chụp | Khớp |

## 4. Số liệu fit các màn live (viewport laptop 1280×800)

Đo bằng inner-container `getBoundingClientRect().bottom` sau `scrollTo(0,0)` + settle; fit khi bottom ≤ 800
và `scrollHeight` = 800 (không scroll dọc).

| Màn live | innerBottom | scrollHeight | Kết luận |
|---|---|---|---|
| Lộ vai Thợ mỏ | 690 | 800 | Vừa, thừa 110px |
| Lộ vai Kẻ phá hoại | 690 | 800 | Vừa, thừa 110px |
| Bàn chơi | 690 | 800 | Vừa, thừa 110px |
| Đặt lá đường (đang chọn lá) | **786** | 800 | Vừa, **chỉ thừa 14px — chật nhất** |
| Phá dụng cụ (đang chọn lá Phá) | 750 | 800 | Vừa, thừa 50px |
| Bản đồ (đang chọn lá) | 750 | 800 | Vừa, thừa 50px |
| Bản đồ (sau khi xem — flash kết quả) | 690 | 800 | Vừa, thừa 110px |
| Tìm thấy vàng (khoảnh khắc) | 505 | 800 | Vừa, thừa 295px |
| Chia vàng (người chờ) | 580 | 800 | Vừa, thừa 220px |
| Kết quả chung cuộc | 720 | 800 | Vừa, thừa 80px |

Không màn live nào tràn. Màn đặt lá (786) là chật nhất — mọi thay đổi thêm nội dung ở màn này
(phóng to lá đã chọn, thêm nút "Đặt vào đây") đều phải đo lại fit.

## 5. Ảnh live đã chụp (trong `loop/saboteur-laptop-audit-shots/`)

- `live-role-miner-laptop.png` — lộ vai Thợ mỏ (Mít)
- `live-role-sab-laptop.png` — lộ vai Kẻ phá hoại (Hải)
- `live-table-laptop.png` — bàn chơi laptop đầu vòng 1 (lượt Bơ)
- `live-table-myturn-laptop.png` — bàn chơi lượt của mình (ván 2)
- `live-place-laptop.png` — đang chọn lá đường góc, 2 ô đặt được, "2 chỗ đặt được"
- `live-break-laptop.png` — đang chọn lá "Phá Cuốc", 4 chip mục tiêu viền xanh + chip Bạn disabled
- `live-map-select-laptop.png` — đang chọn lá Bản đồ, 3 đích viền đứt xanh
- `live-map-peek-laptop.png` — sau khi xem lá giữa: pill "Chỉ là đá" + icon 👁️ trên đích giữa
- `live-reveal-gold-laptop.png` — khoảnh khắc "Thợ mỏ tìm thấy vàng!" (vòng 2) + nút "Chia vàng"
- `live-reveal-gold-laptop-b.png` — khoảnh khắc trên page người chơi khác
- `live-goldpick-laptop.png` — modal "Chia vàng!" góc nhìn người chờ (thứ tự Mít > Hải > Sóc)
- `live-goldpick-laptop-b.png` — modal chia vàng góc nhìn người chọn (3 lá úp)
- `live-roundend-laptop.png` / `live-roundend-laptop-b.png` — hết vòng (phá hoại thắng vòng 1)
- `live-results-laptop.png` / `live-results-laptop-b.png` — kết quả chung cuộc (ván 2: Hải 6, Bơ 6, Sóc 6, Mít 0, Gấu 0)
- `_audit-probe-log.json`, `_gold-probe-log.json` — log probe (vai, fit, số ô hợp lệ, kết quả peek)

## 6. Điểm thiết kế sai (không làm theo)

1. **Cả 6 màn thiết kế đều tràn viewport laptop** (`scrollHeight` 860px vs 800px, nút cuối bị cắt
   khỏi ảnh chụp — chỉ thấy vệt nút vàng ở mép dưới). Live PHẢI vừa 1 viewport: mọi màn live đều fit
   (§4), màn chật nhất 786/800. Bản sửa thiết kế phải nén nội dung cột 520px xuống ≤800px
   (bớt ~60px) và chụp lại để chứng minh nút cuối hiện đủ.
2. **Nút quay về/CTA trong thiết kế trỏ sang file mobile** (`SB-Table.dc.html`, `SB-Lobby.dc.html`,
   `SB-Reveal.dc.html`, `SB-GoldPick.dc.html`) thay vì bản laptop `Desktop-SB-*.dc.html` ở cả 6 màn.
   Chỉ nút "Sảnh game" ở panel trái là đúng laptop. Live điều hướng trong app
   ("← Sảnh game" về hub, "Chia vàng" mở modal chia trong app) — không copy link sai này.
3. **Panel trái 6 màn đều trống phần lớn diện tích** (chỉ eyebrow + tiêu đề + 1–2 dòng mô tả trên nền
   gradient nâu, không có tranh minh hoạ lớn). Nếu giữ khung này, panel trái laptop sẽ trống trải
   (đúng như ghi chú của Hải Anh về panel trái). Đề xuất: khi làm màn 2 cột thì thêm art tĩnh vào
   panel trái (ví dụ lưới mỏ mẫu như lobby laptop) hoặc thu hẹp panel trái.
4. **Màn 04 ghi chú khó đọc:** "Người đã hỏng đèn mới đi, không phá thêm được." — chữ "mới đi" thừa/khó hiểu.
   Nếu làm màn riêng thì viết lại, ví dụ: "Người đã hỏng đèn thì không phá thêm được."
5. **Màn 03/05/06 vẽ thêm token đá xám giữa lưới hầm** (ô đá ở gần đỉnh lưới, không rõ là trạng thái gì —
   đá lở đã đánh hay vật cản). Luật không có vật cản cố định giữa hầm; đây chỉ là trạng thái minh họa
   giữa ván. Không làm theo; lưới lúc bắt đầu ván chỉ có thang + 3 đích "?".
6. **Màn 06 ghi "Vòng 1/3" như một phần cố định của màn**, nhưng khoảnh khắc tìm thấy vàng có thể xảy
   ra ở vòng 1, 2 hoặc 3 (ván audit: vòng 2). Số vòng phải là số động theo ván, không phải hằng số thiết kế.

## 7. Top 5 mismatch quan trọng nhất

1. **[cao] Màn lộ vai (01/02) không có layout 2 cột laptop** — thiếu toàn bộ panel trái
   ("‹ Sảnh game" / eyebrow / tiêu đề lớn / mô tả); live chỉ là overlay 1 cột giữa màn hình.
   Cần PO chốt: làm màn 2 cột theo thiết kế hay sửa thiết kế theo live.
2. **[trung] Nút "Xoay ↻" bị lá đã chọn che ~nửa nút** (màn 03) — lỗi hiển thị thật trên laptop,
   vùng bị che bấm vào trúng lá chứ không trúng nút. Sửa layout hàng nút/tay bài.
3. **[trung] Không có màn riêng cho Đặt lá / Phá / Bản đồ / Lật đích** — live làm inline trên bàn 2 cột.
   Đây là quyết định kiến trúc màn hình lớn nhất của đợt này; cần PO chốt một hướng cho cả 4 màn.
4. **[trung] Kết quả xem bản đồ chỉ flash ~4s rồi biến mất** (màn 05) — không có hộp kết quả bền
   + "Chỉ mình bạn thấy" như thiết kế; sau flash chỉ còn icon 👁️ nhỏ.
5. **[trung] Màn tìm thấy vàng che mất lưới hầm** (màn 06) — không thấy lá đích lật thành vàng;
   overlay tối 95% + không có hạt vàng bay, không có "Đã mở lá đích · Vòng N/3".
