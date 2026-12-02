# Audit redesign The Resistance 2026-12-02 (13 board TR, design-lobby-2026-12-02)

Baseline live: bundle index-DTtm0KOq.js. Renders: renders-resistance/.
Số liệu thiết kế: ĐÚNG gần hết (chia vai 7p 4/3, cỡ đội 2/3/3/4/4 + ×2 NV4,
Guide 2 bảng đúng rulebook). Hai điểm sai/mơ hồ phía thiết kế:
- TR-Table dòng sự kiện mẫu "Đội của Gấu bị từ chối · 4 đồng ý, 3 từ chối"
  — 4>3 là ĐƯỢC DUYỆT, thiết kế ghi sai. Live đúng (engine quyết).
- "Điệp viên cần thắng 3" ở tỉ số 1–1: điệp viên còn cần 2. → triển khai
  dòng động "Kháng chiến cần thắng A · Điệp viên cần thắng B" (A=3−resWins).

## Quyết định theo board (a=sửa live, b=thiết kế sai/không chép, c=nguyên tắc thắng)

### TR-Home (landing)
- (a) Nút Vào phòng: đỏ/xám → xanh #2E7CD6 như thiết kế.
- (a) Divider "HOẶC VÀO PHÒNG CỦA BẠN BÈ" → "HOẶC VÀO PHÒNG" (ngắn hơn).
- (a) Input mã phòng thêm letter-spacing.
- (a) Laptop hero: tiêu đề 2 dòng lớn hơn, fan thẻ lớn hơn (nén trong 800).
- (a) Gắn InviteJoinPanel cho ?room= (bắt buộc của task).
- (b/c) Thiết kế bỏ nút loa + back chỉ chevron: GIỮ live (loa là chức năng,
  pill "← Sảnh game" nhất quán hub). Giữ hint nameFirst + landingFoot (mẫu hub).
- (c) Link "Xem cách chơi và số đội mỗi nhiệm vụ" → giữ "Cách chơi" ngắn.

### TR-Lobby
- (a) Gộp panel chia-vai + timer thành MỘT panel; bỏ tiêu đề "Cài đặt ván".
- (a) Laptop hero có khung panel + skyline đáy + đường nối track.
- (a) Laptop: nút "Cách chơi" cạnh "Bắt đầu ván".
- (b) Thiết kế không vẽ Thêm bot/kick/count: GIỮ live (chức năng host).
- (b) Phone thiết kế tràn đáy ở 7p/844: giữ nén lobbyCrowded của live.

### TR-Role / TR-Role-Spy
- (a) Thẻ rộng hơn + watermark icon phe lớn; BỎ dòng mô tả trên thẻ.
- (a) Header trên cùng (trái), nút ghim đáy; laptop giữ hero 2 cột.
- (c) Chevron back trên overlay: không thêm (overlay chỉ đóng bằng nút chính).
- Avalon: giữ testid role-reveal/fellows/split + slot thông tin dưới thẻ;
  thẻ mở rộng được cho tên vai đặc biệt (slot tên phe → tên vai + phe).

### TR-Table
- (a) Header: "Nhiệm vụ X/5" + dòng cần-thắng động + timer pill phải.
- (a) Hàng từ chối căn giữa dưới track; giữ cảnh báo khi ≥3.
- (a) Thẻ người chơi bỏ hàng chip chữ (Leader/Trong đội/Đã bỏ phiếu):
  vương miện+vòng vàng (leader), viền vàng (trong đội), TurnDot (đã hành động).
- (a) Bỏ thẻ vai lớn; pill vai duy nhất (phone: thanh đáy như cũ; laptop:
  header rail chat). Pill điệp viên kèm tên đồng đội.
- (a) Dòng sự kiện mới nhất thêm icon SVG theo loại.
- (c) 3 dòng lịch sử + panel "Diễn biến" laptop: KHÔNG chép (cấm Diễn biến).
  Giữ 1 dòng sự kiện mới nhất + ChatPanel rail.
- (a) Banner leader bỏ "· Đội N người" (track đã hiện cỡ đội).

### TR-Pick
- (a) Leader chọn đội: màn riêng phone (full) + sheet giữa màn laptop trên
  nền bàn mờ. Hàng dọc tick tròn; bỏ crown pill trên hàng (leader là mình);
  bỏ hint "Chạm tên để chọn".
- Giữ testid pick-row/confirm-team/pick-banner/propose-laptop.

### TR-Vote (không có board Desktop)
- (a) Màn bỏ phiếu riêng: header "{leader} đề cử đội này", thẻ đội
  (avatar+tên từng cột), nút vote lớn, strip avatar đã-bỏ-phiếu (màu+vòng
  xanh / xám), hàng từ chối đáy. Laptop: sheet như Pick (suy từ mẫu).
- (b) Board mẫu hiện nút vote dù Hải đã bỏ phiếu: giữ live (bỏ phiếu xong
  ẩn nút, hiện trạng thái đã bỏ).
- Giữ testid vote-approve/vote-reject/vote-team-card.

### TR-VoteReveal
- (a) Thẻ phiếu: icon trong vòng tròn; avatar dưới thẻ vòng màu theo phiếu.
- (a) Phone lưới 4 cột; laptop hàng ngang rộng, số đếm kẹp banner.
- (a) Eyebrow/sub kèm tên người đề cử: "Đội của {leader}: {names}".
- Header trên + nút đáy (phone).

### TR-Mission / TR-Mission-Spy
- (a) Màn nhiệm vụ riêng phone + sheet laptop. Thẻ lớn.
- (a) Thẻ Thất bại khóa: art burst mờ + huy hiệu khóa góc (thay icon khóa to).
- (a) Thẻ chọn: viền vàng dày, bỏ huy hiệu tích góc.
- (a) Trạng thái chờ (không trong đội/đã chơi): hàng đội với dấu đã-chơi.
- (c) Dòng chữ "Kháng chiến chỉ được chọn Thành công": bỏ (khóa đã nói).
  Giữ dòng needsTwoFails (trạng thái chiến thuật + probe m4 kiểm).
- Giữ testid mission-success/fail/confirm/mission-laptop.

### TR-MissionResult
- (a) Thêm MissionTrack trên đầu overlay/sheet.
- (a) Stamp đặc (nền tối + chữ hồng/xanh), thẻ fan lớn hơn.
- (a) Dòng điểm icon sao/burst thay đuốc/mắt.
- Laptop: sheet trên bàn mờ (theo thiết kế), phone full màn.

### TR-Results
- (a) Banner: "Kháng chiến thắng!"/"Điệp viên thắng!" + sub ngắn
  ("3 nhiệm vụ thành công"/"3 nhiệm vụ thất bại"/"5 đội liên tiếp bị từ chối").
- (a) Track đầy đủ cỡ đội + ×2 (biến thể final, không glow current).
- (a) Hàng vai theo thiết kế: viền phe, avatar vòng phe, pill outline.
- (a) Laptop: cột trái eyebrow + icon phe lớn + tiêu đề + track + nút;
  bỏ fan HeroMissions ở results. Phone: nút xếp dọc full-width.
- (a) "Ván N": đếm phiên phía hostEngine (Pub cộng thêm sessionGame).
- (task) GIỮ recap "Kết quả 5 nhiệm vụ" (hành vi đã kiểm chứng) dù thiết
  kế bỏ; nén hàng khi ≥8 người để vừa 844.
- Bỏ scoreLine (track + sub đã nói).
- Avalon: giữ khối banner/track/roles/recap/actions tách rõ để chèn pha
  ám sát; giữ testid results-title/results-player(+data-role).

### TR-Guide
- (a) Overlay toàn màn 2 trang (không cuộn), restyle: thẻ phe icon lớn,
  bảng vai chữ cột màu (xanh/đỏ), vòng số bước xanh, laptop hero
  "Ai là điệp viên?" + fan.
- (b) Thiết kế cuộn dài: không chép cuộn (giữ pager).
- Giữ testid howto-modal/next/back/ok + data-page.

## Điểm neo Avalon giữ nguyên
- Hợp đồng engine: tên pha/stage, cấu trúc privateState/publicState
  (chỉ CỘNG sessionGame vào Pub phía host).
- data-testid: role-reveal, role-reveal-fellows, role-reveal-split,
  mission-slot, pick-row, confirm-team, vote-approve/reject,
  vote-flip-card, vote-reveal-overlay/continue, mission-success/fail/
  confirm, mission-result-overlay/card/continue, results-title,
  results-player, reject-dot, add-bot, room-code, turn-seconds-*,
  role-card (chuyển sang pill), propose-laptop, mission-laptop.
- Màn nhận vai: slot tên + slot thông tin đêm dưới thẻ mở rộng được.
- Results: khối tách sẵn cho pha ám sát + lật Merlin/Assassin.
- Lobby: panel cài đặt còn chỗ cho toggle chế độ Avalon (panel gộp vẫn
  là nơi đặt toggle sau này).
