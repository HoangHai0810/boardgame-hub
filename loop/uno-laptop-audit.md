# Audit màn laptop mới — Uno: Chọn màu

- **Ngày:** 2026-12-01
- **Phạm vi:** chỉ màn **Chọn màu** (và màn liên quan trực tiếp: prompt +4/thách thức). Các màn laptop khác (Home/Lobby/Table/Results) đã có từ trước, không audit lại.
- **File thiết kế:** `loop/design-project/Desktop-Uno-Color.dc.html` (canvas 1280×860) + file phone đối chiếu `loop/design-project/Uno-Color-ot0n.dc.html` (390×844)
- **Bản live đối chiếu:** dist local cổng 4173, bundle `index-DBRaEWyn.js` (đã kiểm bằng curl trước khi probe)
- **Cách làm:** render file thiết kế bằng playwright-core + chromium-1254; chơi Uno live 2 người (An laptop 1280×800 + Bình phone 390×844, broker aedes riêng, ưu tiên đánh wild) tới khi màn chọn màu hiện, chụp trước khi chọn màu; đo fit bằng inner-container `getBoundingClientRect().bottom` sau `scrollTo(0,0)` + animations settle.
- **Script:** `ct-harness/check/render-uno-color-design.mjs`, `ct-harness/check/probe-uno-live-color.mjs`, `ct-harness/check/probe-uno-draw4-prompt.mjs`
- **Ảnh:** `loop/design-uno-laptop/00-color-phone-design.png`, `01-color-laptop.png`, `02-live-color-laptop.png`, `03-live-color-phone.png` (ảnh `04-live-draw4-prompt-laptop.png` KHÔNG chụp được — xem "Chưa verify")

## Số liệu fit

| Màn | Viewport | Đo | Kết quả |
|---|---|---|---|
| Thiết kế laptop | 1280×800 | `documentElement.scrollHeight` | **860 → TRÀN +60px** (canvas cố định 1280×860, `$preview` 1280×860) |
| Thiết kế laptop | 1280×800 | ảnh `01-color-laptop.png` | quạt bài đáy bị cắt ngang thân lá; sheet kem bị cắt — dòng gợi ý "Bạn còn 6 lá…" **không thấy** (nằm dưới fold); `scrollWidth = 1280` (không tràn ngang) |
| Thiết kế phone | 390×844 | `scrollHeight` | 844 → vừa khít, toàn bộ nội dung thấy được |
| Live laptop | 1280×800 | hint bottom / wheel bottom | **632/800, wheel 588/800** → vừa, thừa 168px; `scrollW = 1280` |
| Live phone | 390×844 | hint bottom / wheel bottom | **654/844, wheel 610/844** → vừa, thừa 190px; `scrollW = 390` |

## Kết luận nhanh

**KHÔNG rebuild màn này theo file thiết kế.** File thiết kế tự vi phạm 2 quy tắc PO ở mức CAO (tràn viewport 800px; thêm chữ diễn giải luật) và đổi cơ chế tương tác cốt lõi (bánh xe từ nút bấm thành đồ trang trí quay). Màn live hiện tại **không có lỗi chức năng nào**: vừa viewport, chữ ngắn, bánh xe 288px chính là nút bấm (4 ô 140×140px). Đề xuất: **giữ layout live, không sửa màn Chọn màu**; chi tiết phạm vi cho worker 2 ở cuối file.

Lưu ý nền: live **cũng che toàn bộ bàn** khi chọn màu (overlay `fixed inset-0`, nền `#15122B` đặc — `GameApp.tsx:259`), nên thiết kế không tạo thêm regression "bỏ ngữ cảnh bàn" ở bước này; cả hai đều che bàn. Hướng 2-pane của thiết kế (tận dụng chiều rộng laptop — live để trống rất nhiều khoảng navy hai bên) là ý đúng, nhưng cách làm trong file (canvas 860, quạt bài giả, chữ diễn giải) thì sai.

## CAO

### C1 — Thiết kế tràn viewport laptop 800px (+60px), nội dung bị cắt
- **Thiết kế:** canvas cố định `width:1280px;height:860px`; `scrollHeight = 860` ở viewport 800. Trong `01-color-laptop.png`: quạt 5 lá ở đáy bị cắt ngang thân lá; sheet kem bị cắt — dòng gợi ý "Bạn còn 6 lá. Bơ chỉ còn 1 lá — nên chọn màu Bơ khó đánh." hoàn toàn không thấy ở 1280×800.
- **Live:** overlay `fixed inset-0`, hint bottom 632/800 (thừa 168px), không scroll.
- **Vi phạm:** quy tắc PO "màn hình vừa 1 viewport, không scroll". Nguyên nhân gốc: file preview ở 1280×860 (`$preview` trong file), không phải 1280×800.
- **Đề xuất:** không build theo file. Nếu vẫn muốn dùng bố cục này thì phải vẽ lại ở canvas 1280×800 và đo lại — nhưng xem C2/C3 trước: kể cả sửa tràn, file vẫn vi phạm quy tắc chữ và đổi cơ chế bấm.

### C2 — Thiết kế thêm chữ diễn giải luật (vi phạm quy tắc PO "bớt chữ, hiệu ứng thay diễn giải")
- **Thiết kế thêm 2 đoạn live không có:**
  1. Hero pane trái: "Lá đa sắc cho bạn quyền đổi màu cho cả bàn."
  2. Note pane phải kéo dài: "Lá +4: người kế tiếp bốc 4 lá và mất lượt. **Bạn chọn màu cho lượt sau; màn này ở lại đến khi bạn chọn.**" — nửa sau là meta-giải thích về chính cái màn hình ("màn này ở lại đến khi bạn chọn"), tức là chữ giải thích việc không cần giải thích.
- **Live:** note +4 chỉ một mệnh đề: "+4: người kế tiếp bốc 4 lá và mất lượt, bạn chọn màu." (`i18n.ts:32`); gợi ý chỉ một câu ngắn: "Mẹo: chọn màu bạn đang có nhiều lá nhất."
- **Quy tắc PO thắng file thiết kế khi xung đột** → 2 đoạn trên KHÔNG được build. Giữ chữ live.

### C3 — Bánh xe màu: live là nút bấm, thiết kế biến thành đồ trang trí quay (đổi cơ chế tương tác cốt lõi)
- **Live:** bánh xe 288px **CHÍNH LÀ** 4 nút bấm — mỗi quadrant 140×140px, oval trắng + tên màu (`GameApp.tsx:263-271`, `data-testid="color-pick"`). Một affordance duy nhất, mục tiêu bấm lớn.
- **Thiết kế:** bánh xe thu nhỏ còn 120px, quay liên tục 8s, **không bấm được**; thao tác thật chuyển sang 4 nút chữ nhật riêng (112px) trong sheet kem. Một màn hình có 2 "bánh xe màu" (1 cái quay cho đẹp + 4 nút) — người chơi quen live sẽ chạm vào bánh xe quay và không có gì xảy ra (bẫy chạm).
- **Đề xuất:** giữ cơ chế live (bánh xe = nút bấm). Không tách bánh xe trang trí ra khỏi nút bấm.

## TRUNG

### T1 — Tiêu đề trùng lặp: "Chọn màu tiếp theo" xuất hiện 2 lần trên cùng một màn
- **Thiết kế:** hero trái "Chọn màu tiếp theo" 46px + pane phải h1 "Chọn màu tiếp theo" 40px; từ "đa sắc" xuất hiện 3 lần (eyebrow "ĐA SẮC" + "Lá đa sắc cho bạn…" + "BẠN VỪA ĐÁNH LÁ ĐA SẮC").
- **Live:** tiêu đề chỉ 1 lần ("BẠN VỪA ĐÁNH LÁ ĐA SẮC" + "Chọn màu tiếp theo").
- **Đề xuất:** nếu dùng bố cục 2 pane thì bỏ hero text bên trái, chỉ giữ 1 tiêu đề.

### T2 — Quạt bài ở đáy pane trái là tay bài GIẢ (dữ liệu mẫu cố định), không phải tay bài thật
- **Thiết kế:** quạt 5 lá (5 xanh dương, 9 xanh lá, 7 đỏ, +2 vàng, +4 đen) là HTML tĩnh, không gắn với tay bài thật của người chơi. Live che bàn hoàn toàn nên không có dữ liệu giả nào.
- **Hệ quả nếu build y file:** màn hình hiển thị "tay bài" không phải của người chơi — sai trạng thái game. Muốn hiện tay bài thật thì phải render từ state (live hiện không làm ở màn này), tốn công và không thêm giá trị cho quyết định chọn màu.
- **Đề xuất:** bỏ quạt bài; giữ overlay che bàn như live.

### T3 — Dòng gợi ý chiến thuật theo tên đối thủ cụ thể, thay tip chung của live
- **Thiết kế:** "Bạn còn 6 lá. Bơ chỉ còn 1 lá — nên chọn màu Bơ khó đánh." (kèm trong sheet kem).
- **Live:** "Mẹo: chọn màu bạn đang có nhiều lá nhất." — tip chung, không nêu tên ai.
- **Vấn đề:** (a) tên đối thủ "Bơ" là hardcode trong file mẫu — bản build phải lấy tên + số lá đối thủ thật theo state; (b) đây là **lời khuyên chiến thuật** (chọn màu đối thủ 1 lá khó đánh), nâng mức trợ giúp của game so với live — quyết định này thuộc PO, không tự ý thêm; (c) ở bản laptop dòng này **nằm dưới fold** (xem C1) nên tính năng thêm vào cũng không thấy được.
- **Đề xuất:** giữ tip chung của live. Nếu PO muốn gợi ý theo đối thủ thì đó là tính năng mới, cần quyết riêng — không nhét vào đợt redesign màn này.

### T4 — Link "Sảnh game" cho phép thoát game giữa lượt chọn màu (live không có lối thoát này)
- **Thiết kế:** nút "Sảnh game" góc trên-trái pane trái, link về Hub. File phone **không có** link này (thiết kế laptop/phone không nhất quán).
- **Live:** overlay là modal bắt buộc — phải chọn màu mới tiếp tục, không có nút rời game ở màn này.
- **Vấn đề:** bấm "Sảnh game" giữa lượt = bỏ ván khi người khác đang chờ; ở ván 2 người, ngắt kết nối = thua (luật đã build). File không định nghĩa "rời game giữa lượt" sẽ làm gì (về sảnh? tính thua?).
- **Đề xuất:** bỏ link. Không thêm flow rời game vào màn chọn màu.

### T5 — Câu chữ +4 khẳng định tuyệt đối, lược mất quyền thách thức (sai lệch luật)
- **Thiết kế:** "Lá +4: người kế tiếp bốc 4 lá và mất lượt." — trình bày như kết quả chắc chắn.
- **Live/luật thật:** sau khi chọn màu, người kế tiếp được **quyết định**: "Nhận 4 lá" hoặc "Thách thức!" (`GameApp.tsx:1224-1231`, prompt "Nhận N lá, hoặc thách thức nếu nghi họ còn lá đúng màu."). Thách đúng → người đánh +4 gian lận rút 4 lá, người thách giữ lượt; thách sai → người thách rút toàn bộ debt + 2 (`games/uno/logic.ts: challengeWild4`, `takeDraw4`).
- **Lưu ý:** UI thách thức nằm ở màn của **nạn nhân sau khi chọn màu**, không nằm trên màn chọn màu — nên thiết kế không thiếu UI ở màn này; lỗi là ở **câu chữ** (khẳng định tuyệt đối). Giữ câu chữ live ("+4: người kế tiếp bốc 4 lá và mất lượt, bạn chọn màu.") hoặc không thêm gì.
- **Bằng chứng:** code + chuỗi i18n (`challengeWin`/`challengeLose`); ảnh prompt thách thức live **chưa chụp được** (xem "Chưa verify").

## THẤP

### L1 — Mâu thuẫn nội bộ trong file thiết kế: chữ nói "Bạn còn 6 lá", quạt bài chỉ có 5 lá
- Quạt: 5, 9, 7, +2, +4 = 5 lá; dòng gợi ý: "Bạn còn 6 lá". Nếu quạt là tay bài thì số không khớp. (Quạt còn chứa lá +4 trong khi người chơi vừa đánh lá đa sắc — có thể cầm 2 lá +4, nhưng đây là dữ liệu mẫu nên không kiểm chứng được.)

### L2 — File chỉ mô tả biến thể +4; live có 2 biến thể màn chọn màu
- Live có 2 overlay cùng component: wild trên tay (`color-pick`, title "BẠN VỪA ĐÁNH LÁ ĐA SẮC") và lá đầu ván là wild (`color-pick-first`, title "LÁ ĐẦU LÀ BÀI ĐỔI MÀU", sub "Bạn chọn màu bắt đầu ván", không có note +4). File thiết kế hardcode note +4 — bản build phải giữ logic điều kiện của live (wild thường không có note +4).

### L3 — Nút màu trong file thiết kế là link tĩnh, không phải button
- 4 ô màu là `<a href="Uno-Table-q0c6.dc.html">` (link tới file Table mẫu). Khi build phải là button gọi logic chọn màu như live (`data-testid="color-pick"`), không phải điều hướng.

### L4 — Vòng xoay quay liên tục 8s trong lúc chờ quyết định
- Live không có chuyển động liên tục ở màn này. Vòng quay trang trí (dù có `prefers-reduced-motion`) gây xao nhãng trên màn quyết định; nếu giữ thì nên dừng xoay sau khi hiện.

### L5 — Accessibility: live là `role="dialog"` có `aria-label`; file thiết kế dùng link + div, không có semantics tương đương
- Khi build lại màn này (nếu có) phải giữ `role="dialog"` và nút bấm thật như live.

## ĐẠT — kiểm tra rồi, không mismatch

| Element | Thiết kế | Live | Kết luận |
|---|---|---|---|
| 4 màu + tên | Đỏ, Vàng, Xanh lá, Xanh dương | giống hệt (`COLOR_LABEL`) | Đạt |
| Mã màu | #C23B32 / #F5B02E / #0E7C6B / #2B63D1 | giống hệt (`FLAT_COLORS`, `GameApp.tsx:48`) | Đạt |
| Thứ tự 2×2 | Đỏ, Vàng / Xanh lá, Xanh dương | giống hệt | Đạt |
| Oval trắng trên nút màu | có | có (oval trắng trong quadrant) | Đạt |
| Số +4 | "bốc 4 lá" | đúng luật (4 lá) | Đạt |
| "mất lượt" (+4) | có | đúng (nạn nhân mất lượt sau khi nhận/không thách) | Đạt |
| Nút chữ "Hô UNO" | **không có** | không có ở màn này (UNO gọi bằng **chuông** trên bàn, trước khi đánh lá áp chót) | Đạt — đúng luật |
| Nút bot | **không có** | không có ở màn này | Đạt |
| Pill sẵn sàng / flow ready-up | **không có** | Uno không có ready-up | Đạt |
| Panel "Diễn biến" | **không có** | không có ở màn này | Đạt |
| 108 lá / chia 7 | file không nêu | không nêu ở màn này | Không có claim để đối chiếu |
| Hiển thị lá vừa đánh | không (chỉ chữ "BẠN VỪA ĐÁNH…") | không (overlay che bàn) | Giống nhau |

## Chưa verify được

1. **Ảnh prompt +4/thách thức live** (`04-live-draw4-prompt-laptop.png` — không chụp được). Đã thử 2 probe: probe 1 (`probe-uno-live-color.mjs`, 582 lượt đánh, cả 2 màn chọn màu đều bắt được) thoát ngay khi đủ 2 ảnh nên chưa kịp thấy prompt nạn nhân; probe 2 (`probe-uno-draw4-prompt.mjs`, 54 pass / 5 phút) không có lá +4 nào được đánh nên `pendingDraw4` không xuất hiện lần nào (log chẩn đoán: `take4count=0`, `draw4Text=false` suốt). **Đã verify bằng code thay cho ảnh:** `GameApp.tsx:1224-1231` (2 nút `take-4` + `challenge-btn` + prompt), `i18n.ts:35-38` (`draw4Title`/`draw4Prompt`/`challengeWin`/`challengeLose`), `games/uno/logic.ts:491-517` (`takeDraw4`/`challengeWild4` đúng luật: thách đúng → người đánh rút 4, thách sai → người thách rút debt+2). Hành vi cũng được chứng minh gián tiếp: ván ở probe 1 tiếp tục trôi qua nhiều lá +4 (phải có người bấm Nhận 4 thì game mới đi tiếp).
2. **Biến thể lá đầu là wild** (`color-pick-first`): không chụp được ảnh live (xác suất lá đầu là wild thấp); đã verify bằng code (`GameApp.tsx:1412-1416`, `i18n.ts:44-45`).
3. **"Uno KHÔNG có bot" trong brief vs live:** thiết kế không vẽ nút bot (đạt). Nhưng theo code + script probe v60 trước đây, **lobby live CÓ nút "Thêm bot"** (`hostEngine.ts: addBot`, `games/uno/bots.ts`, probe v60 thêm 8 bot). Đây là mâu thuẫn giữa brief và bản build, **ngoài phạm vi màn Chọn màu** — cần coordinator xác nhận có phải PO muốn bỏ bot ở lobby không; không tự sửa trong đợt này.

## Đề xuất phạm vi sửa cho worker 2

**Phạm vi: KHÔNG SỬA màn Chọn màu. Giữ nguyên layout live.**

- **Giữ:** overlay 1 cột giữa hiện tại (tiêu đề + note +4 ngắn + bánh xe 288px là nút bấm + tip 1 câu); toàn bộ chữ live; cơ chế bánh xe = nút bấm; không thêm link "Sảnh game", không thêm quạt bài, không thêm gợi ý theo tên đối thủ, không thêm đoạn diễn giải.
- **Không làm:** không rebuild theo `Desktop-Uno-Color.dc.html` (tràn 60px, chữ diễn giải, bánh xe trang trí, tay bài giả, link thoát giữa lượt).
- **Nếu coordinator vẫn muốn tận dụng chiều rộng laptop** (live đang để trống nhiều khoảng navy hai bên): đó là cải tiến mỹ thuật tùy chọn, không phải sửa lỗi — làm tối thiểu: giữ nguyên overlay 1 cột, chỉ tăng bánh xe (vd 288→320px ở ≥1024px) hoặc thêm khoảng đệm, rồi đo lại fit 1280×800. Không tách bánh xe khỏi nút bấm, không thêm pane trái.
- **Việc khác (ngoài màn này):** câu hỏi bot ở lobby (mục 3 "Chưa verify") để coordinator quyết, không tự làm.
