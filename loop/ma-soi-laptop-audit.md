# Audit — 4 màn laptop MỚI của Ma Sói (đợt 28 màn laptop)

- Worker: render + audit (không sửa code, không deploy).
- Repo: `~/workspace/cheese-thief-game` (không phải git repo local).
- Baseline live: bundle `index-DBRaEWyn.js` (đã kiểm chứng trong `client/dist/index.html`),
  serve tại http://127.0.0.1:4173/ (python http.server có sẵn).
- Thiết kế: `loop/design-project/Desktop-MaSoi-{Role,Roles,Vote,Witch}.dc.html`.
- Probe live: `~/workspace/ct-harness/check/masoi-laptop-audit-probe.mjs` — 8 người chơi thật
  qua `file://` + broker aedes riêng (ws://127.0.0.1:9103), Playwright Chromium 1254,
  viewport laptop 1280×800 (1 page phone 390×844).

## Ảnh (đã mở xem bằng mắt — 9 ảnh)

Thiết kế (`loop/design-ma-soi-laptop/`): `01-role-laptop.png`, `02-roles-laptop.png`,
`03-vote-laptop.png`, `04-witch-laptop.png` (+ file `.txt` innerText từng màn).
Live (cùng thư mục): `live-role-laptop.png`, `live-roles-laptop.png`,
`live-vote-laptop.png`, `live-witch-laptop.png`, `live-role-phone.png`.

## Số liệu probe (ván audit, phòng YK7DJ, 8 người)

- Vai: An = Phù thủy (host, laptop), Binh = Tiên tri, Chi = Bảo vệ,
  Dung = Dân làng, Ha = Dân làng, Khanh = Sói, Linh = Dân làng, Minh = Sói (phone).
- Quorum nhận vai: **7/8 bấm "Đã xem vai" → vào Đêm 1** trong khi Minh chưa bấm
  → quorum all-but-one đã verify bằng chơi thật (fallback 30s không cần dùng tới).
- Đêm 1: sói Khanh + Minh chọn Dung → Tiên tri Binh soi → Bảo vệ Chi bảo vệ
  → Phù thủy An thấy "Đêm nay sói tấn công Dung", bấm "Không dùng thuốc đêm nay".
- Sáng ngày 1: **chỉ hiện tên Dung**, không có chuỗi "bị sói ăn / bị cắn / cách chết" → luật
  "chỉ liệt kê tên người chết" đã verify.
- Bỏ phiếu: lúc chụp **3/7 đã bỏ phiếu**, tick xanh hiện ở góc ô (An, Binh, Chi);
  "Bạn đã bầu cho Binh. Đang chờ mọi người…". Bỏ phiếu xong → vào Đêm 2.
- Fit live (đáy container so với viewport): reveal laptop 604/800, reveal phone 607/844,
  roles modal 800/800 (vừa khít), witch 717/800, vote 477/800 — **live không tràn màn nào**;
  `scrollHeight` live = 800 (không scroll trang).
- Fit thiết kế: cả 4 màn `scrollHeight = 860` ở viewport 800 → **tràn 60px** (canvas cố
  định 1280×860 trong file `.dc.html`).

## Đối chiếu số liệu thiết kế với game thật

| Số liệu | Thiết kế | Game thật | Kết luận |
|---|---|---|---|
| Số người chơi | Bàn 8 người (5/8 sẵn sàng; phù thủy 8 tên) | 6–12 người | Khớp, không sai |
| Số vai (bàn 8) | 4 loại: Sói, Dân làng, Tiên tri, Phù thủy; không có ×N | 5 loại: Sói ×2, Tiên tri ×1, Bảo vệ ×1, Phù thủy ×1, Dân làng ×3 | **Thiết kế sai — giữ số thật**: thiếu Bảo vệ, thiếu badge ×N |
| Thứ tự đêm | Pills: Sói → Tiên tri → Bảo vệ → Phù thủy | Thợ săn (chỉ khi có phát bắn chờ) → Sói → Tiên tri → Bảo vệ → Phù thủy → sáng | Đúng với bàn 8 (không có thợ săn) |
| Phù thủy | 1 cứu + 1 độc / ván; "còn 1 · còn 1" | 1 cứu + 1 giết / ván (`witchSaveLeft`/`witchKillLeft`); **mỗi đêm tối đa 1 lọ** (`witchActedNight`) | Đúng số lượng; thiếu luật 1 lọ/đêm (mismatch #8) |
| Hòa phiếu | "Hòa phiếu thì không ai bị loại" | `resolveVotes`: hòa → `lastVoteOut = null`, không ai bị loại | Nửa đầu đúng; nửa sau sai (mismatch #2) |
| Quorum nhận vai | Không ghi luật (chỉ snapshot 5/8) | All-but-one (`revealReady ≥ pool−1`) + fallback 30s; probe verify 7/8 → vào đêm | Không sai, chỉ không thể hiện |
| Sáng: lộ cách chết? | Không có màn sáng trong đợt này | Chỉ hiện tên, không lộ cách chết/vai (code + probe ngày 1) | Không vi phạm |
| Bot | Không vẽ nút bot (grep "bot" chỉ trúng "bottom") | **Ma Sói CÓ bot**: `games/ma-soi/logic.ts` `addBot` + `BOT_NAMES`, `games/ma-soi/bots.ts`, i18n `addBot: 'Thêm bot'`, lobby có "Thêm bot" | Không mismatch — các màn trong ván không cần nút bot |

## Mismatch (mức CAO / TRUNG / THẤP)

### CAO

**M1 — [Roles] Thiết kế thiếu lá BẢO VỆ và toàn bộ số lượng ×N.**
Bằng chứng: grep "Bảo" trong `Desktop-MaSoi-Roles.dc.html` = 0 kết quả; innerText chỉ có
Sói / Dân làng / Tiên tri / Phù thủy. Live bàn 8: Sói ×2, Tiên tri ×1, Bảo vệ ×1,
Phù thủy ×1, Dân làng ×3.
→ **Giữ live**: bổ sung lá Bảo vệ + badge ×N theo `roleTable(playerCount)`.
Lý do: sai nội dung luật/bộ vai; người chơi mới sẽ tưởng làng không có Bảo vệ.

**M2 — [Vote] Footer "Người bị loại sẽ lộ vai trước cả làng" là sai luật.**
Live: màn sáng chỉ hiện tên người bị loại (`"Hôm qua, làng đã loại: X."`,
`GameApp.tsx:1077`) và tên người chết đêm — KHÔNG lộ vai, KHÔNG lộ cách chết.
→ **Giữ live**: bỏ nửa sau của câu; chỉ giữ "Hòa phiếu thì không ai bị loại."
Lý do: câu này nếu áp sẽ đổi luật thông tin của game (lộ vai làm thay đổi chiến thuật
cả làng); vi phạm cả quy tắc "sáng chỉ liệt kê tên" của PO.

**M3 — [Roles] Thiết kế là màn riêng toàn màn hình; live là mục trong modal "Cách chơi".**
Live: "Các lá vai trong làng (8)" nằm trong modal Cách chơi (`max-h-[85vh]`, cuộn trong
modal), kèm 5 dòng hướng dẫn. Thiết kế: màn 2 cột riêng với lá bài minh họa lớn.
→ **Quyết định thuộc PM/coordinator**, không tự kết luận giữ live hay theo thiết kế.
Lý do: áp thiết kế = thêm route/màn mới + bỏ/đổi vị trí mục trong modal; vượt phạm vi
"so khớp nội dung". Ghi nhận: xét chuẩn art của PO (lá bài phải là hình minh họa đặc
trưng, không icon chung chung), lá bài lớn của thiết kế hợp chuẩn hơn hàng icon nhỏ
của live; nhưng live đã có và đang hoạt động.

**M4 — [Role] Nút host "Vào đêm ngay (chủ phòng)" bị cắt khỏi viewport 800.**
Trong ảnh `01-role-laptop.png` chỉ thấy tới dòng "5/8 người đã sẵn sàng" ở mép dưới;
nút host (có trong innerText) nằm ở vùng 800–860 của canvas. Live: nút này là link
vàng ngay dưới dãy chấm, thấy được trong viewport (đáy container 604/800).
→ **Theo thiết kế về nội dung, sửa fit**: đưa nút vào trong 800 (cùng lỗi canvas M7).
Lý do: chức năng host bị ẩn = lỗi chức năng, không chỉ lỗi thẩm mỹ.

### TRUNG

**M5 — [Vote] Trạng thái đã bỏ phiếu: thiết kế chỉ dùng chữ, không có tick xanh.**
Thiết kế: "Đã bỏ phiếu" / "Đang suy nghĩ…" bằng chữ dưới tên, ô không đổi màu.
Live: tick xanh tròn ở góc phải ô + chữ "✓ Đã bỏ phiếu" màu xanh + TurnDot.
Quy tắc PO: trạng thái đã bỏ phiếu phải nhìn rõ (tick xanh / đổi màu).
→ **Giữ live**: bổ sung tick xanh góc ô + (tùy chọn) đổi màu ô đã bỏ phiếu vào thiết kế.
Lý do: chữ nhỏ dưới tên dễ bỏ qua khi quét nhanh lưới 8–12 người.

**M6 — [Vote] Thiết kế không vẽ trạng thái người đã chết trong lưới vote.**
Thiết kế vẽ 5 người sống, không có ô người chết. Live: người chết (Dung) hiện ô xám,
tên gạch ngang, không có trạng thái, không bầu được.
→ **Theo live**: lưới vote gồm đủ người trong ván, người chết xám + gạch ngang.
Lý do: người chơi cần thấy ai đã chết ngay trên màn vote (đặc biệt khi số người
thay đổi giữa các đêm). Số 5 người trong thiết kế tự nó chỉ là snapshot, không sai.

**M7 — [Tất cả] Canvas thiết kế 1280×860 → tràn 60px ở viewport laptop 800.**
`scrollHeight = 860` cả 4 màn. Hậu quả: M4 (mất nút host), M8 dưới đây, và ở màn Roles
mất 2/4 lá vai. Màn Witch không mất nội dung nhưng trang vẫn cuộn được 60px thừa.
→ **Sửa thiết kế về 800** (lỗi hệ thống của file, đã gặp ở nhiều game).
Lý do: quy tắc PO "màn hình vừa 1 viewport, không scroll".

**M8 — [Roles] Ở viewport 800 chỉ thấy ~1,5/4 lá vai, danh sách không cuộn được.**
Panel phải `overflow:hidden`; `overflow-y:auto` duy nhất trong file nằm trong nội bộ
lá bài, không phải ở danh sách. Lá Tiên tri + Phù thủy không xem được bằng cách nào.
→ **Sửa thiết kế**: sau khi về 800, danh sách phải vừa hết hoặc có vùng cuộn rõ ràng.
Lý do: một nửa nội dung màn hình không tới được tay người dùng. (Gộp gốc với M7 nhưng
hậu quả nặng hơn màn khác nên tách riêng.)

**M9 — [Witch] Thiết kế không thể hiện luật "mỗi đêm chỉ dùng được 1 lọ".**
Live: `witchDesc` "Mỗi đêm chỉ dùng được 1 lọ." + `witchActedNight` (dùng cứu thì
khóa giết trong đêm đó và ngược lại). Thiết kế vẽ cả nút cứu + lưới giết cùng lúc
mà không có trạng thái khóa sau khi dùng.
→ **Giữ live**: sau khi phù thủy dùng 1 lọ trong đêm, vô hiệu hóa hành động còn lại.
Lý do: thiếu trạng thái này người chơi sẽ tưởng được dùng cả 2 lọ một đêm.

### THẤP

**M10 — [Vote] Banner "Bỏ phiếu kín. Không được bầu cho chính mình, không đổi được phiếu."**
Nội dung ĐÚNG (`castVote`: đã bầu thì không đổi được; không tự bầu). Nhưng live không
hiện banner này trên màn vote.
→ **Giữ live (bỏ banner)**, theo quy tắc PO "bớt chữ, hiệu ứng thay diễn giải".
Lý do: luật đã được thể hiện bằng hành vi (ô của mình không bầu được, phiếu không
đổi được); banner là chữ giải thích thêm.

**M11 — [Role] Thiết kế thêm dòng "Che màn hình lại, đừng để ai nhìn thấy."**
Live không có dòng này (chỉ kicker "VAI BÍ MẬT CỦA BẠN").
→ **Theo thiết kế được** (chấp nhận được, không bắt buộc).
Lý do: dòng cảnh báo riêng tư ngắn, không phải diễn giải luật; không vi phạm "bớt chữ"
một cách đáng kể.

**M12 — [Tất cả] Số liệu snapshot, không phải sai số.**
Vote "38s" vs live "50s" (đồng hồ đếm ngược theo thời điểm chụp); Witch "Đêm 2 / 18s"
vs live "Đêm 1 / 29s"; Role "5/8 sẵn sàng" vs live lúc chụp "0/8". Timer đêm live là
30s/bước; timer vote live ~60s. → Không phải mismatch, không cần sửa.

**M13 — [Tất cả] Avatar mỗi người một con vật (thiết kế) vs live mặc định cùng mèo cam.**
Probe: cả 8 người chơi (không chọn avatar) đều hiện avatar mèo cam giống nhau; thiết kế
vẽ chuột / gấu / cáo / thỏ / mèo / ếch / gấu trúc khác nhau mỗi người.
→ **Ghi chú, không tính là lỗi thiết kế**: nếu áp thiết kế thì cần avatar mặc định khác
nhau theo người chơi (live có `PlayerAvatar`/`MouseAvatar` theo seed — chưa kiểm chứng
hành vi khi không chọn avatar). Không sửa gì ở đợt này.

**M14 — [Roles] Thứ tự lá vai khác live.**
Thiết kế: Sói → Dân làng → Tiên tri → Phù thủy. Live: Sói → Tiên tri → Bảo vệ →
Phù thủy → Dân làng.
→ **Theo live** sau khi bổ sung Bảo vệ (M1). Thứ tự hiện tại của live là thứ tự chuẩn.

**M15 — [Role/Witch/Vote] Hero trái 2 cột (thiết kế) vs 1 cột giữa (live).**
Thiết kế dùng ngôn ngữ 2 cột (hero trái + nội dung phải 520px) — cùng ngôn ngữ đợt
28 màn laptop đã áp cho các game trước. Live hiện tại là 1 cột giữa (`max-w-3xl`).
→ **Không phán đúng/sai ở đây**: đây là quyết định ngôn ngữ chung của đợt redesign,
thuộc PM/coordinator. Chỉ ghi nhận: áp thiết kế sẽ đổi layout cả 4 màn; nội dung trong
cột 520px chật hơn live (đặc biệt màn Roles và Vote).

## Ghi chú kỹ thuật cho coordinator (phát hiện khi probe)

- Build hiện tại **không còn nút "Chốt lựa chọn"** sau khi sói chọn nạn nhân: chọn là
  chốt ngay (`maybeAdvance` khi cả 2 sói đã `wolfPick`). Probe đầu bị kẹt ~30s vì chờ
  nút này (timeout mặc định của Playwright). Mẫu `hunt-masoi-a.mjs` còn bấm nút này
  đã lỗi thời — đừng dùng lại cho sói.
- Sói: 1 chạm chọn nạn nhân; Tiên tri/Bảo vệ/Phù thủy/Bỏ phiếu: 1 chạm, không xác nhận lại.
  Phiếu bầu không đổi được (`castVote`: `hasVoted → false`).

## Chưa verify được ở đợt này

- Kịch bản **hòa phiếu** bằng chơi thật (đợt này vote đa số → Đêm 2; luật hòa đã verify
  ở hunt-masoi-a trước đây: màn sáng ngày 2 hiện "hòa phiếu", và `resolveVotes` đã đọc).
- **Phát súng thợ săn** trước khi kiểm tra kết thúc ván: bàn 8 không có thợ săn
  (cần ≥10 người). Luật đã đọc trong code (`logic.ts` order hunter-first,
  `hostEngine.ts` re-check `checkWin` sau phát bắn, `resolveNight` append không ghi đè
  nạn nhân của thợ săn) — chưa verify bằng ván chơi thật.
- Trạng thái khóa sau khi phù thủy dùng 1 lọ trong đêm (đã bấm "Không dùng thuốc" để
  qua đêm; luật đã đọc trong code).
- Màn Roles live ở bàn 6/10/12 người (chỉ chụp modal ở bàn 8; `roleTable(playerCount)`
  đã đọc trong code).
- Avatar mặc định khác nhau theo người chơi (M13).

## Kết luận ngắn

- Thiết kế đúng: thứ tự đêm, số lượng thuốc phù thủy (1+1/ván), luật hòa phiếu (nửa đầu),
  cấu trúc màn phù thủy, nút "Vào đêm ngay (chủ phòng)", không vẽ nút bot giả, không có
  panel "Diễn biến", không lộ cách chết.
- Thiết kế sai cần sửa trước khi áp: thiếu Bảo vệ + ×N (M1), câu "lộ vai" sai luật (M2),
  tràn canvas 860 → mất nút host + mất 2 lá vai + mất footer (M4/M7/M8), thiếu tick
  xanh ở màn vote (M5), thiếu trạng thái khóa 1 lọ/đêm của phù thủy (M9).
- Quyết định thuộc PM: màn Roles riêng vs mục trong modal Cách chơi (M3), ngôn ngữ
  hero 2 cột vs 1 cột giữa của live (M15).
