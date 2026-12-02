# Audit Chuột Phô Mai — đợt thiết kế lại 2026-12-02

Trạng thái: **HOÀN TẤT sửa + verify** — probe 8 trang người thật PASS toàn bộ **106/106** trên bundle cuối `index-CdauU3-v.js` (đã build, serve local 4173 khớp bundle). File sửa: `client/src/games/cheese-thief/GameApp.tsx`, `i18n.ts`, `client/src/index.css` (1 rule ngưỡng ẩn standings 740→600px, chỉ CT dùng class này). Không động logic.ts, hostEngine.ts, server/ (đường `?server=` nguyên vẹn). Chưa deploy — parent deploy sau báo cáo.

Board: Main/Desktop-Home, Lobby, Role, Night, Recruit, Day, Vote, Results
(phone + laptop). Render: renders-cheesethief/. Live baseline:
live-cheesethief-before/ (probe-ct-design.mjs, 8 người thật).

## Lỗi/thiếu thật của live → sửa

1. **Invite `?room=CODE` lệch mẫu InviteJoinPanel**: mở link mời là thấy
   viền đỏ + "Nhập tên để tiếp tục" ngay từ đầu (mẫu: trung tính tới lần
   gửi đầu, nút mờ nhưng bấm được → lỗi + focus). Nút Vào phòng bị
   disabled nên không có trạng thái "thử gửi". Thêm dòng inviteNote
   ("Bạn mở link mời nên mã phòng đã được điền sẵn.") lặp lại eyebrow/sub.
   → Dùng InviteJoinPanel dùng chung cho link mời thật; bỏ inviteNote.
   Luồng gõ mã tay: cùng chuẩn trung tính → lỗi sau lần bấm đầu.
2. **Landing zoom 125% (312×675) tràn**: sâu nhất 791/675, nút Vào Phòng
   bị cắt; hàng trên cùng tràn ngang (chip "← Sảnh game" bị cắt chữ,
   kicker bị chip che). → Nén hero/form ở chiều cao ngắn; hàng trên co
   gọn ở bề rộng hẹp (chip quay lại thành icon ←, kicker không bị che).
3. **Invite zoom tràn** (750/675, nút Cách chơi dưới màn hình) → panel
   dùng chung + nén chiều cao ngắn.
4. **Nhận vai zoom tràn nặng**: sâu nhất 810/675, nút "Đã xem vai" dưới
   màn hình (chỉ thấy mép trên) — người chơi zoom 125% không bấm sẵn
   sàng được bằng mắt. → Thu nhỏ thẻ vai + panel xúc xắc ở chiều cao
   ngắn (thẻ vẫn to, đọc rõ).
5. **Lobby zoom: segmented "Thời gian thảo luận" bị cắt** — lựa chọn
   3:00 tràn khỏi mép phải (chỉ thấy "3:"). Root overflow-hidden nên đo
   scrollWidth không bắt được. → Thu padding/nút ở bề rộng hẹp, nhãn
   không ép control tràn.
6. **Lobby host zoom nguy cơ tràn**: bản khách zoom vừa sát (chữ chờ
   ~640/675); host thay bằng nút Bắt đầu (+36px) và ở <8 người còn nút
   Thêm bot → tràn. → Nén lobby ở chiều cao ngắn (ô mã, hàng người
   chơi, nút).
7. **Đêm: trùng lặp chữ** — dải bí mật ghi "Bạn thức dậy một mình" +
   thẻ thức ghi lại y hệt; banner "Phô mai đã biến mất!" + thẻ ghi lại
   "Bạn thức dậy — phô mai đã BIẾN MẤT!". Board Night: dải bí mật chỉ
   vai + xúc xắc + giờ thức; thẻ thức chỉ tiêu đề + chọn người. → Bỏ
   hai dòng trùng (banner bàn + tiêu đề thẻ đã nói).
8. **Hero landing: miếng phô mai bị bàn che** — chỉ thấy góc tam giác
   nhỏ ở mép dưới phải; board đặt phô mai trên bàn, thấy rõ. → Đưa
   phô mai lên mặt bàn.

## Baseline live (probe-ct-design, 8 trang người thật, aedes local)

Probe chạy 2 ván trọn trên bản trước sửa (95/99; 4 FAIL = landing zoom, invite zoom, chat ngày ×2 — chat FAIL là lỗi selector harness: input của aside laptop display:none cũng khớp placeholder; đã sửa selector `:visible`). Hàm đo fit vòng đầu clip theo root full-viewport nên các màn game báo PASS giả (deepest=675/800) — ảnh chụp chứng minh các tràn thật bên dưới; hàm đo đã sửa (clip theo container con, bỏ root full-viewport) cho lần verify sau.

Tràn thật ở zoom 312×675 (ảnh baseline):
- Landing: deepest 791/675, nút Vào Phòng bottom=683; hàng trên tràn ngang — chip "← Sảnh game" bị cắt, kicker bị mặt trăng che chữ đầu.
- Invite `?room=CODE`: deepest 750/675; mở link thấy ngay viền đỏ + "Nhập tên để tiếp tục" (lệch mẫu InviteJoinPanel: phải trung tính tới lần gửi đầu); nút Vào phòng disabled nên không có trạng thái thử gửi; dòng inviteNote lặp eyebrow/sub.
- Nhận vai: nút "Đã xem vai" bottom=758 (deepest 810) — nút chính ngoài màn hình.
- Lobby 8p phía khách vừa sát (~640/675) nhưng segmented "Thời gian thảo luận" bị cắt mép phải (3:00 tràn); phía host (nút Bắt đầu +36px, <8 người thêm nút bot) tràn.
- Kết quả: hàng thứ 8 + standings + nút dưới màn hình; tiêu đề Chuột Chết thắng dài wrap 3 dòng + sub lặp lại.
- Ngày phone 8 người ở zoom: avatar 36px bị ép oval hẹp, tên cắt "L…".
- Bỏ phiếu zoom: chữ trạng thái cắt giữa âm ("Đang su…").
- Đêm/ngày/bỏ phiếu laptop: avatar lệch trái trong thẻ căn giữa (Tailwind preflight img display:block).
- Đêm trùng chữ: dải bí mật ghi "Bạn thức dậy một mình"/"Bạn đang ngủ…" lặp lại banner + thẻ thức; thẻ thức lặp trạng thái phô mai của banner.
- Chiêu mộ: tiêu đề thẻ lặp y hệt h2 "Chọn đồng minh của bạn!".
- Hero landing: phô mai bị bàn che, chỉ thấy góc tam giác ở mép dưới phải (board: phô mai trên bàn, thấy rõ).
- Kết quả laptop: cột phải trống nửa màn (chỉ nút ở đáy).

## Sửa đã áp dụng (GameApp.tsx + i18n.ts; logic/hostEngine/server không động)

1. Invite dùng `InviteJoinPanel` chung (chuẩn mẫu) cho link mời thật; bỏ inviteNote; luồng gõ mã tay: trung tính → lỗi sau lần bấm đầu (joinTried + shake + focus), nút muted nhưng bấm được khi chưa có tên.
2. Landing nén chiều cao ngắn (`max-height:700px`): hero pt 76→60, title 54→38, art 132→84, chuột 72→54, bàn 52→36; form: input h-14→h-12, nút 58→50, giảm margin; hàng trên <480px: chip quay lại chỉ "←", chip hẹp hơn; kicker px-8 tránh mặt trăng.
3. Phô mai hero lên mặt bàn (right 13%, bottom 42px; zoom 26px scale .78).
4. Nhận vai zoom: thẻ vai scale .75 trong slot cao 208px, xúc xắc 76→48, panel gọn, nút py-2.5, dots sát — nút Sẵn sàng + nút ép đêm của host đều trong màn.
5. Lobby: segmented px-2.5 <480px + nhãn text-[15px] leading-tight (3 lựa chọn đủ trong 312px); nén chiều cao ngắn (ô mã h-9, hàng người chơi py-1, nút Bắt đầu py-2.5…) để host zoom vừa.
6. Đêm bỏ trùng chữ: dải bí mật chỉ vai + xúc xắc + giờ thức; thẻ thức bỏ dòng trạng thái phô mai (banner bàn là nguồn duy nhất); giữ dòng fellow (lý do không có nút kiểm tra).
7. Căn giữa avatar: bọc PlayerAvatar bằng span flex justify-center ở lưới đêm, dải ngày phone, lưới ngày laptop, thẻ bỏ phiếu.
8. Chiêu mộ: bỏ tiêu đề thẻ trùng, recruitHint làm dòng chính; nén zoom (hàng ứng viên py-1.5, avatar 36, thẻ py-3, tiêu đề 22px).
9. Ngày phone >6 người: lưới 4 cột × 2 hàng (chat co lại); ≤6 giữ hàng ngang.
10. Bỏ phiếu ≤360px: ẩn chữ trạng thái, giữ TurnDot (aria-label giữ nguyên).
11. Kết quả: i18n tách fallWin/winSubFall (VI: "Chuột Chết thắng MỘT MÌNH!" + sub "Bị mọi người bầu chọn — đúng kế hoạch!"; EN tương tự); nén zoom (header gọn, hàng py-0, dice 24px, standings p-1, nút py-1); standings + MyRecord chuyển sang cột phải (laptop hết trống; phone giữ thứ tự vai → standings → nút, nút ghim đáy bằng mt-auto).
12. Đêm laptop lấp khoảng trống: chấm giờ 44px, banner py-3 + phô mai scale-125, lưới gap-2.5, thẻ py-3, tên text-sm.
13. (Phát hiện khi verify) Đêm thức zoom tràn 26px + chiêu mộ phone tràn 24px + chiêu mộ zoom tràn 121px (baseline đo PASS giả che mất): nén đêm zoom (chấm giờ 32px, phô mai banner 44px, nút kiểm tra gọn), chiêu mộ nén mọi chiều cao phone (hàng py-1.5, avatar 36) + zoom (avatar 30, nút Mời py-1, tiêu đề 20px, sub 11px).
14. (Phát hiện khi verify) Standings kết quả bị ẩn ở zoom bởi rule cũ `index.css @media (max-height:740px) .results-standings{display:none}`: hàng kết quả bị đội cao ~14px/hàng do line-box strut của pill inline-block — thêm leading-none cho khối tên+pill (tiết kiệm ~112px), standings xếp toàn chiều ngang ở zoom (col-span-2, chip 3/hàng), hạ ngưỡng ẩn xuống 600px. Standings + thành tích hiện đầy đủ ở 312×675 kể cả ván 2 nhiều người thắng (h=145, đáy 630/675).
15. Avatar bị flex shrink bóp hẹp (header chiêu mộ): thêm flex-none cho mọi span bọc avatar theo chiều cao.
16. EN nhất quán tên vai: fallCardLabel 'THE FALL MOUSE IS' → 'THE DEAD MOUSE IS' (khớp pill DEAD MOUSE + tiêu đề thắng).

## Verify (probe-ct-design, 8 trang người thật, aedes local, 2 ván trọn/vòng)

- Baseline trước sửa: 95/99 (4 FAIL: landing zoom, invite zoom, chat ×2 do selector harness; hàm đo vòng đầu PASS giả ở màn game — ảnh chứng minh tràn thật).
- Sau sửa vòng 1: 104/108 (đêm thức zoom +26px, chiêu mộ phone +24px, đêm trộm zoom +6px, chiêu mộ zoom +121px) → sửa tiếp.
- Vòng cuối: **106/106 PASS** trên bundle `index-CdauU3-v.js` — mọi màn (landing/invite/lobby 8p + host zoom/nhận vai + host zoom/đêm ngủ-thức-trộm/kiểm tra riêng tư/chiêu mộ + zoom cưỡng bức/ngày/chat/bỏ phiếu/kết quả + standings zoom/EN) vừa một màn hình ở laptop 1280×800, phone 390×844, zoom 312×675; invite trung tính → lỗi sau lần bấm; kiểm tra xúc xắc không lộ cho người ngủ; trộm tự động; Chuột Chết thắng một mình; bắt kẻ trộm làng thắng; chơi lại về lobby.
- tsc -b sạch; npm run build pass (bundle cuối index-CdauU3-v.js; chunk CT GameApp-B9HnhYkt.js chứa chuỗi mới); test logic 32/32 PASS (logic không động). Server không động → không chạy tsc server.
- Ảnh đã mở xem bằng mắt: landing laptop/phone/zoom, invite phone + invite-error, lobby host zoom, nhận vai zoom, đêm thức zoom, chiêu mộ laptop/phone/zoom, ngày zoom, bỏ phiếu zoom, kết quả laptop/phone/zoom, kết quả EN laptop.

## Thiết kế sai / không chép (lý do)

- **Results board cao 1340px (phone) / 900px (laptop)** — tự tràn một
  màn hình; live đã nén vừa 8 người. Giữ bố cục live nén.
- **Panel "Diễn biến đêm qua" ở Results** — panel diễn biến bị cấm ở
  mọi game (2026-11-29); live đã bỏ từ v58. Không thêm lại. (Dữ liệu
  recap vẫn trong pub cho host engine, chỉ không render.)
- **Thẻ vai board có dải tên ngược ở đáy** — đáy thẻ vai đã làm sạch
  2026-12-01 (dải ngược đọc như lỗi, dấu tiếng Việt chúc xuống). Giữ
  RoleCard hiện tại + RoleGlyph SVG theo vai.
- **Vote board: thẻ hướng dẫn "Chạm vào người bạn nghĩ là…" + dòng luật
  hòa phiếu cuối màn** — chữ hướng dẫn bước hiển nhiên + luật giữa ván;
  lưới thẻ + TurnDot + "Không tự bầu" đã tự nói, luật ở Cách chơi.
  Không chép.
- **Vote board lưới 2 cột phone / 3 cột laptop ở 6 người** — live 3/4
  cột vừa 8 người một màn hình tốt hơn. Giữ lưới live.
- **Night board lưới 3 cột ở 6 người** — live 4 cột vừa 8 người; giữ.
- **Day board dòng đỏ "Phô mai đã biến mất! Ai là kẻ trộm?"** — trạng
  thái pha ngày đã rõ (mặt trời + "Ban ngày" + chat); không thêm chữ.
- **Lobby board không có nút Thêm bot / kick** — chức năng thật của
  live (bot có thật), giữ nút; chỉ nén cho vừa.
- **Role board không có đồng hồ 30s** — live tự vào đêm sau 30s nên
  pill đếm ngược là trạng thái thật; giữ.
- **Main board không có nút quay lại sảnh** — điều hướng thật về sảnh
  WePlay; giữ (thu thành icon ở bề rộng hẹp).
- Số liệu board đúng: 4–8 người, 5–15 phút, giờ 1–6, chia vàng/recruit
  14s mẫu (thật: RECRUIT_MS 20s — live hiện đồng hồ thật), vote 38s mẫu
  (thật 60s — live hiện thật), thảo luận 1:24 mẫu (thật theo cài đặt
  1:00/2:00/3:00 — live hiện thật).

## Giữ nguyên live (bằng hoặc hơn board)

- Đồng hồ đêm 6 giờ: chấm giờ cụm giữa + thanh tiến trình trượt liên
  tục 1s (v58.1), giờ của mình vàng nổi bật, thẻ người thức xanh, "z"
  cho người ngủ, badge xúc xắc đã nhìn trộm riêng tư.
- Kiểm tra xúc xắc 1 chạm (nút avatar + tên), kết quả riêng tư, phô mai
  bay tới avatar kẻ trộm khi trộm (FlyCheese) cho người thức chứng kiến.
- Recruit: hàng Mời 1 chạm phone / lưới thẻ laptop; màn chờ cho người
  không phải kẻ trộm; thông tin đồng minh theo luật thông tin chính thức.
- Ngày: dải người chơi phone / lưới laptop, chat + quick chips, nút
  "Xong rồi — bỏ phiếu ngay!" + đếm người sẵn sàng, host kết thúc sớm.
- Bỏ phiếu kín: lưới giữ nguyên sau khi bầu (mờ + tick xanh lá đã chọn),
  TurnDot trạng thái đã bầu, không tự bầu (disabled).
- Kết quả: header navy + thẻ kẻ trộm (+ thẻ Chuột Chết), hàng vai đầy
  đủ (tên + vai + số phiếu + xúc xắc), standings cả buổi + thành tích
  cá nhân, confetti SVG, hiệu ứng bắt kẻ trộm, chia sẻ kết quả.
- `?server=` (Socket.IO referee) — không động phía server/giao thức;
  chỉ sửa client hiển thị. hostEngine/logic không đổi luật.

## Quyết định tự chốt

- Invite dùng InviteJoinPanel dùng chung (chuẩn mẫu) thay cho form tự
  chế hiện tại của CT; hàng icon trên cùng của CT giữ nguyên phía trên
  panel (đúng hợp đồng component).
- Bỏ inviteNote (lặp eyebrow/sub/mã phòng).
- Nén chiều cao ngắn bằng biến thể max-height:700px, không đổi bố cục
  ở khổ chuẩn.
