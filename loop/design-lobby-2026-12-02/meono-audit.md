# Audit Mèo Nổ — đợt thiết kế lại 134 board (2026-12-02)

Board: Meo-Home/Lobby/Table/Nope/Explode/Insert/Future/Results/Guide
(phone + Desktop). Render: `renders-meono/` (kèm design-text.json).
Live hiện tại đã hấp thụ đợt thiết kế MN trước (comment "design MN1..MN9"
trong GameApp.tsx) nên phần lớn board trùng live; audit dưới đây ghi
phần tử lệch nhau.

## (a) Lỗi/thiếu thật của live → sửa

1. **Chưa có InviteJoinPanel** cho link mời `?room=CODE` (live chỉ có
   joinMode cũ: ẩn nút Tạo khi mã ≥4 ký tự, nút Vào Phòng disabled khi
   chưa nhập tên — không có trạng thái lỗi đỏ như chuẩn hub). → Gắn
   InviteJoinPanel như Love Letter/Gián Điệp; thêm i18n
   invitedEyebrow/invitedSub/nameLabel/nameHint/nameRequired/
   joinRoomCode/orCreateNew (VI+EN).
2. **Tràn màn zoom 125% (312×675)** — baseline probe:
   - Landing: deepest 795/675, scrollW 338/312 (quạt 3 lá lg 330px > 312).
   - Lobby 5p: 840/675 (tiêu đề 2 dòng, tile người chơi cao, panel Luật bị cắt).
   - Bàn chơi: 710/675, scrollW 328/312 (hàng header bẻ 2 dòng; thanh
     nguy cơ "Nguy cơ nổ ~21%" bị cắt ngang vì nowrap; chip đối thủ tên
     còn 1 ký tự ở 5p/312px; nút bị cắt đáy).
   - Peek: 3 lá lg = 370px > 358px khả dụng ở phone 390 (và 280px ở
     zoom) → tràn ngang. → cỡ lá theo bề rộng đo được (lg/md/sm).
   - Favor-give: modal `overflow-auto`, tay nhiều lá → cuộn nội bộ
     (picker phải vừa một màn hình). → lá sm + tag khi tay >7 hoặc hẹp,
     nén ở chiều cao ngắn.
   - (chờ baseline: reinsert/explode/eliminated/results zoom)
3. **Guide thiếu luật cặp mèo**: tutorial dòng 5 "Mèo thường chưa có
   hiệu ứng riêng" — không dạy cướp lá bằng cặp mèo (luật thật đang
   chạy). → sửa tutorial VI+EN thêm luật cặp.
4. **i18n chết**: 26 khóa không còn dùng (nope* sheet cũ, attackBanner,
   gotIt, feedTitle, viewResults, attackedNote, nameFirst, botHint,
   yourHand, cardsLeft, wins, points, ekNoDefuseNone, drawCardBtn,
   connecting, results) + 15 khóa feed* (feed chỉ lái hiệu ứng theo
   kind, chữ không render). → xoá cả hai dict (giữ voice* vì TopBar dùng).
5. **Glyph chữ còn sót**: "▶" trước nút bắt đầu/chơi nữa, "+" trong
   "+ Tạo phòng", "‹" nút quay lại lobby → icon SVG local (Play/Plus/
   Chevron) như Saboteur đã làm với Plus.
6. **Placeholder tên "VD: An" cứng cả ở EN** → khóa i18n namePlaceholder.
7. **Eyebrow cứng theo lang** ở modal nổ ("BẠN VỪA BỐC ĐƯỢC") và peek
   ("CHỈ MÌNH BẠN THẤY") → đưa vào i18n.
8. **maxLength tên = 20 cứng** → dùng NAME_MAX dùng chung.
9. **Màn chèn mèo**: thiết kế tô "Trên cùng" (chip số đỏ + viền vàng);
   live đồng nhất tím. → áp dụng (trình bày lựa chọn tấn công nhất).
10. **Chip đối thủ**: thiết kế dạng tile (avatar giữa, tên dưới, badge
    số lá góc) đọc rõ hơn chip ngang hiện tại khi 5p. → đổi sang tile,
    giữ TurnDot + chấm đang nói + ring lượt.

## (b) Thiết kế sai → KHÔNG chép

- Tên lá **"KHÔNG!"** ở mọi board (home fan, lobby "Cho phép Không!",
  Nope, Guide) → live là **NOPE** (quy tắc Hải Anh 2026-11-29).
- **Meo-Nope**: modal "Chặn lại?" + nút KHÔNG!/Để nó qua + đoạn giải
  thích dài + nhắc "Nhật ký" → đã bị bác ở laptop sweep; live giữ
  dòng đếm ngược tím 3px + lá NOPE phát sáng trong tay, cửa sổ đủ 8s.
- **Panel "Nhật ký ván"** ở mọi board laptop → panel Diễn biến đã bỏ
  ở mọi game; live giữ rail chat.
- **Table**: banner "Mít đánh Tấn công… bạn phải bốc 2 lá liên tiếp"
  + nút "Đã hiểu" → chữ sai bản chất (Tấn công = 2 lượt, không phải
  bốc 2 lá ngay) + thêm chạm; live giữ pill nợ bốc trên chồng bài.
  Thanh "Chồng còn 17 lá · 3 mèo nổ · Nguy cơ nổ ~18%" — live ĐÃ có
  (ekInDeck công khai theo toán học ván: mèo nổ bị loại là lá công
  khai) → giữ live.
- **Explode**: nút phụ "Không có Gỡ bom — xem cảnh bị loại" → lựa chọn
  giả (engine không có hành động từ chối Gỡ bom; không có Gỡ bom thì
  cảnh loại tự chạy) → giữ live.
- **Insert**: footer dài "Màn này ở lại đến khi bạn chọn xong…" →
  live reinsertFoot ngắn hơn, giữ.
- **Future**: câu "bạn xem lại được trong Nhật ký" → không có Nhật ký;
  hộp gợi ý "Hãy cân nhắc Bỏ lượt hoặc Xáo bài" live đã có (peekHint).
- **Results**: board phone tràn 960px, laptop 900px → nén ≤844/800;
  live đã có xếp hạng + "Số ván thắng cả buổi" + chia sẻ + chơi nữa.
- **Guide**: trang cuộn 2254px → giữ HelpModal chuẩn hub (nội dung
  khớp: tutorial + lưới lá), chỉ sửa thiếu luật cặp (mục a3).
- **Lobby**: board không có Thêm bot/đuổi → live có bot thật, giữ.
- **Home**: quạt lá có lá "KHÔNG!" → live quạt dùng lá NOPE thật.

## (c) Xung đột nguyên tắc → nguyên tắc thắng

- Chữ giải thích bước hiển nhiên ở Nope/Table → hiệu ứng đã nói (lá
  NOPE phát sáng, pill nợ, dòng đếm ngược).
- Board laptop tràn canvas 860–1059px → nén ≤800; mọi màn vừa một
  màn hình kể cả zoom 125%.
- Icon chỉ báo SVG (đã dọn 2026-12-01; đợt này dọn nốt ▶/+/‹).

## Giữ nguyên live (tốt hơn/bằng design)

Kéo lá ≥60px để đánh + bay lá; tag công năng ngắn trên quạt; mèo
thường chỉ tên; spotlight lá vừa đánh; boom overlay + red flash +
rung bàn; banner cướp lá nêu tên lá bị cướp; pill nợ Tấn công; thanh
nguy cơ nổ; defuse-fly (lá Gỡ bom đáp lên mèo nổ); cảnh loại tự chạy;
chat aside laptop + nút chat phone luôn hiện; standings + thành tích
cá nhân ở kết quả.

## Verify cuối (2026-12-02, bundle local index-DlfiQy8s.js)

- tsc -b sạch; npm run build pass. Test logic 40/40, bots 15/15,
  hostEngine 5/5 (logic.ts/hostEngine.ts không động).
- probe-meono-design (Chromium thật, broker aedes local, ván 5 người
  trọn tới kết quả ở từng viewport): invite 5/5 (panel hiện, trống
  tên → viền đỏ + "Nhập tên để tiếp tục", nhập tên vào được lobby);
  zoom 312×675: 22/22 (lượt chạy cuối không phát sinh Xin 1 nên
  thiếu 2 capture favor — favor-target 584/675 + favor-give 515/675
  đã PASS ở lượt zoom trước, code favor không đổi từ đó); phone
  390×844: 24/24; laptop 1280×800: 19/19. Mọi màn: landing, lobby
  5p, bàn lượt mình, cửa sổ NOPE, Xem 3, chọn mục tiêu Xin 1/cặp,
  đưa lá Xin 1, nổ có Gỡ bom, đặt lại mèo nổ, nổ bị loại, kết quả
  5p + standings. Mỗi ván đều có: NOPE chặn thành công ×2, cặp mèo
  cướp lá, Xem 3, Gỡ bom + đặt lại, nổ bị loại.
- verify-meo-no: 26/26 PASS (hub 11 thẻ live, mặc định lobby
  NOPE/counts BẬT + timer TẮT, tay ngoài lượt không xám, mèo chỉ
  tên, NOPE không "Không!", modal Nope cũ không bao giờ hiện, dòng
  tím + lá phát sáng chặn được, kết quả + standings).
- EN (en-meono-check): 8/8 — landing/invite/lobby/bàn zoom + bàn
  phone vừa một màn; ván bot EN chạy tới cuối 2 người. EN zoom ban
  đầu tràn (lobby 722, bàn 687) do chữ EN dài → rút ngắn 5 chuỗi EN
  (ruleNopeSub, ruleCounts/Sub, pileLeft, playSelected "Play card")
  + thu chữ ở chiều cao thấp; sau sửa 675/675.
- Đã mở xem bằng mắt: invite-landing, invite-error, zoom/phone/
  laptop table, zoom-reinsert ("Trên cùng" viền vàng + chip đỏ),
  phone-results5 (hàng một dòng đọc rõ, confetti), en-zoom-lobby,
  en-zoom-table, laptop-table (chat aside, lá to rõ tag).

### Sửa harness (khai rõ)

- verify-meo-no: số thẻ hub 8→11; kiểm "tay không xám" chờ hết
  animation chia bài (anim-deal-in làm opacity=0 thoáng qua → FAIL
  giả ở lượt chạy trước, đã chẩn đoán bằng script riêng).
- probe-meono-design viết mới; driver sửa 3 vòng vì kẹt thật trong
  harness (bấm tâm lá chồng nhau; picker 0 mục tiêu; chạm lá cặp bị
  lá đang chọn che) — điểm chạm nay chứng minh bằng elementFromPoint.
- en-meono-check viết mới (driver EN ban đầu thiếu xử lý đưa lá
  Xin 1 → bổ sung; assertion "dòng NOPE" đổi thành tự đánh 1 lá).

### Chưa kiểm chứng

- Multiplayer qua broker công cộng + voice trên máy thật (sandbox
  không chạm được; mic Hải Anh đã xác nhận chạy trên máy thật
  2026-12-02, không liệt kê là giới hạn nữa).
- Chế độ ?server= vẫn chỉ Chuột Phô Mai (Mèo Nổ GAME_NOT_SUPPORTED).
- Màn đưa lá Xin 1 với tay >12 lá: nén bằng zoom 0.85 theo cấu tạo,
  chưa có capture ở cỡ tay đó (tay lớn nhất bắt được: 8 lá; ván EN
  tay 13 lá không phát sinh Xin 1 vào tay đó).
- Zoom 125% trên Safari iPhone thật (kiểm bằng Chromium 312×675).
