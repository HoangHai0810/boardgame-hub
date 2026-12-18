# Ai là Gián Điệp? — đối chiếu thiết kế p1 (SP-* + Desktop-SP-*) với live, 2026-12-18 (đợt 6)

Ảnh thiết kế: `batch6-shots/design/` (8 màn phone + 8 màn desktop).
Ảnh live sau sửa: `batch6-shots/live/` hậu tố `-new` (thêm SP-Guide,
SP-Guess, SP-Lobby-Solo, SP-SessionResults(-Solo) — thiết kế không có
màn riêng cho các màn này).
Luật giữ nguyên `games/gian-diep/logic.ts` (không sửa, không thấy lỗi
luật thật): **Cryptozoic Spyfall, 3–8 người, 1 gián điệp**, vòng
3/5/7 (mặc định 5), giờ 6/8/12 phút (mặc định 8), hỏi bằng chữ gõ
(không bắt buộc) hoặc voice/chat, buộc tội cần **nhất trí** (trừ người
bị buộc), mỗi người buộc tội 1 lần/vòng, gián đoán địa điểm bất cứ lúc
nào trừ lúc bỏ phiếu, hết giờ lần lượt tố cáo từ người chia bài.
Điểm (bảng chính thức): bắt đúng gián → mỗi người thường +1, người
buộc tội đúng +2; buộc nhầm người vô tội → gián +4; gián đoán đúng
+4; gián đoán sai → mỗi người thường +1; hết giờ không kết tội được
→ gián +2. Đúng **12 địa điểm**: Bãi biển, Bệnh viện, Trường học, Nhà
hàng, Sân bay, Ga tàu, Rạp chiếu phim, Công viên, Siêu thị, Khách
sạn, Văn phòng, Phòng tập gym. Có bot (lobby "Thêm bot") — giữ.
Live trước đợt này đã qua redesign 2026-12-02 + v58/v60 theo chính bộ
thiết kế này nên bố cục phần lớn đã đúng; đợt này sửa các chỗ lệch đo
được bằng probe (tràn màn thấp/zoom laptop, thẻ úp lộ bí mật qua
innerText, panel nhật ký hỏi đáp, viền lượt hỏi, nút vote không ghim
đáy, chữ bị cắt).

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone | Hero gián điệp tia nắng, kicker "3–8 NGƯỜI", tên + Tạo phòng mới + mã/Vào phòng, hàng 4 avatar | Đã giống; placeholder mã "MÃ PHÒNG (VD: K7…" bị cắt; 800×600 tràn | Placeholder rút còn "Mã phòng"; nén màn thấp (art 92px, ẩn phụ đề/dòng chân/dòng nhắc tên ở ≤760px cao, laptop giữ) → vừa 600; giữ chân "3–8 người · ~1 giờ" (dưới) |
| Home desktop | Hero trái, form phải "Vào bàn nào!", chân "3–8 người ~15 phút Hỏi đáp & bỏ phiếu", canvas trắng đáy | Đã giống 2 cột + hàng avatar; không trắng đáy | Giữ; từ chối "~15 phút" + trắng đáy (dưới) |
| Lobby phone | Mã phòng + Chép link, hàng người kèm "Chủ phòng/Sẵn sàng/Đang chờ", chip "Thời gian 8 phút · 12 địa điểm · 1 gián điệp", Bắt đầu ván | Mã + Chép link, lưới 2 cột 8 người (vừa một màn), chip đúng + pill 6/8/12 phút, 3/5/7 vòng, toggle vai/điểm, Thêm bot/BOT/Bỏ bot; tên mình "Hải Anh (…" bị cắt; 800×600 tràn 606, zoom laptop tràn 756/720 | Ngưỡng nén màn thấp 700→760px (zoom 720 trước lọt lưới) + thẻ/nút gọn hơn → 598/646; ẩn "(Bạn)" ở màn <480px (viền amber đã đánh dấu mình); từ chối trạng thái Sẵn sàng (dưới) |
| Lobby desktop | Hero trái, mã + người phải, nút Bắt đầu khổng lồ chiếm nửa cột phải | Hero trái, mã + người + cài đặt + Bắt đầu phải | Giữ; từ chối nút khổng lồ (như Love Letter đợt 5) |
| Role phone/desktop | Thẻ amber "ĐỊA ĐIỂM · Ván 2/5", art cloche, "Nhà hàng / Vai của bạn: Đầu bếp", "Đã xem, sẵn sàng"; desktop hero trái "Xem thẻ của bạn" | Thẻ lật 3D úp→ngửa (chạm xem, tự úp sau 5s + thanh drain), art riêng từng địa điểm (cloche chỉ Nhà hàng), hero laptop trung tính; **mặt úp vẫn đọc được địa điểm/vai qua innerText** (opacity 0); zoom laptop tràn 756/720 | Mặt úp `visibility:hidden` (+aria-hidden) — bí mật không đọc được trước khi lật, hiện lại tức thì khi lật lên, ẩn sau transition khi úp xuống; ngưỡng 760px → zoom vừa 689 |
| Spy phone/desktop | Thẻ teal "BẠN LÀ · Gián điệp", "Bạn không biết địa điểm…", tip đoán; desktop hero trái chữ khổng lồ "Bạn là gián điệp" | Như Role, thẻ gián điệp + tip đoán; hero laptop trung tính giống người thường; innerText lộ thân phận trước khi lật; zoom tràn 771/720 | Như Role (visibility + 760px); giữ hero trung tính, từ chối hero lộ thân phận (dưới) |
| Round phone | Thanh thẻ bí mật + mắt, banner "Mít hỏi Bơ…", lưới 3 cột địa điểm gạch chéo đỏ, nút đỏ "Tố cáo một người"; không có ô người chơi | Thanh thẻ chạm-giữ-để-ẩn, banner câu hỏi gần nhất kèm chữ gõ + cung tên avatar→avatar, 8 ô người (chạm để hỏi/buộc tội), lưới 4 cột 12 địa điểm đúng, nút đỏ; viền người đang hỏi màu teal, ô mình viền amber dễ lẫn | Người đang hỏi viền vàng thở (`anim-turn-glow`) + chấm vàng/mũi tên TurnDot; ô mình viền teal; giữ ô người + lưới 4 cột (3 cột + ô người tràn zoom) |
| SpyRound phone | Thanh "Bạn là Gián điệp", banner, lưới (ô chọn viền amber), "Tố cáo" outline + "Đoán địa điểm" amber | Đã giống (chạm lưới để chọn trước, nút Đoán mở sheet chốt) | Giữ |
| Round desktop | Ô người hàng ngang (ĐANG HỎI/ĐANG ĐƯỢC HỎI), lưới 4 cột, rail phải "THẺ CỦA BẠN" + "Câu hỏi gần đây", nút đỏ đáy | Bàn trái + rail thẻ của bạn + Câu hỏi gần đây + Chat; trống giữa cột bàn | **Bỏ panel "Câu hỏi gần đây"** (nhật ký mini — cấm Diễn biến 2026-11-29; banner câu hỏi gần nhất + chat đã đủ), chat lấy chỗ trống; tile địa điểm/người cao hơn ở màn ≥820px cao |
| SpyRound desktop | Hero trái "Hỏi đáp gián điệp" + cột phone phải, không ô người/chat | Bàn đầy đủ như người thường + rail thẻ gián điệp + chat | Giữ live; từ chối hero lộ thân phận + cột phone (dưới) |
| Vote phone/desktop | Danh sách ứng viên kèm "N phiếu" + tick, "Chốt phiếu cho Bơ", "Hủy, quay lại hỏi đáp", đồng hồ đỏ 00:20; desktop modal trên bàn mờ | Modal (phone toàn màn, laptop sheet trên bàn mờ): người bị nghi hàng amber, từng người bỏ phiếu tick xanh/đang chờ, "cần thêm N phiếu", 2 nút Đúng/Không; nút vote lơ lửng giữa màn phone, trống đáy lớn | Nút ghim đáy như thiết kế (inner flex-1); giữ cơ chế nhất trí, từ chối đếm phiếu ứng viên + chốt/hủy (dưới); đồng hồ đỏ ≤10s giữ |
| Results phone/desktop | "KẾT THÚC VÁN 2 / Bắt được gián điệp!", thẻ địa điểm, hàng người: gián pill đỏ 0, mọi người thường **+2**, "Chơi ván tiếp / Về phòng chờ"; nút phone bị cắt đáy ảnh | Hết vòng: hero gián điệp, lý do + người buộc tội, thẻ địa điểm, 8 hàng (vai/pill Gián điệp/điểm cuộn), Chơi ván tiếp/Về Phòng Chờ + chat; 800×600 tràn 610 | Hero art màn thấp 56→38px → vừa 600; giữ điểm thật (dưới); kết quả chung cuộc là màn riêng (medallion người thắng + bảng tổng điểm + chia sẻ) — thiết kế không vẽ |

## Từ chối thiết kế

- **Địa điểm bịa** (mọi màn Round/SpyRound): Tàu ngầm, Ngân hàng,
  Trạm vũ trụ — và thiếu Ga tàu, Văn phòng, Phòng tập gym. Live giữ
  đúng 12 địa điểm chính thức; lưới ghi ngắn "Rạp phim/Phòng gym"
  chỉ là nhãn hiển thị, tên đầy đủ ở thẻ/aria/sheet đoán.
- **Điểm +2 cho mọi người thường** (Results): sai bảng điểm — bắt
  đúng gián mỗi người thường +1, riêng người buộc tội đúng +2 (hàng
  điểm + dòng lý do nêu rõ). Gián thắng: đoán đúng/buộc nhầm +4, hết
  giờ +2 — không phải mọi trường hợp đều 2.
- **Bỏ phiếu đếm phiếu ứng viên** (Vote): "Mít 1 phiếu / Bơ 3 phiếu /
  Chốt phiếu cho Bơ / Hủy, quay lại hỏi đáp" là cơ chế khác — luật
  thật là một người buộc tội một người, cả bàn (trừ người bị buộc)
  bỏ phiếu Đúng/Không, phải nhất trí mới kết tội, không hủy quay lại
  (đồng hồ dừng lúc vote, vote hỏng đồng hồ chạy tiếp). Không hiện
  tally từng ứng viên; chỉ "cần thêm N phiếu" và tick đã bỏ phiếu
  (phiếu kín, không lộ Đúng/Không của người khác).
- **Trạng thái "Sẵn sàng/Đang chờ"** ở Lobby: live không có bước sẵn
  sàng — chủ phòng bắt đầu khi đủ ≥3 người kết nối; thẻ bí mật có
  bước "Đã xem, sẵn sàng" riêng (quorum n−1, hết 30s tự vào). Thêm
  toggle sẵn sàng là thêm chạm, không có engine tương ứng.
- **Hero desktop lộ thân phận**: Spy "Bạn là gián điệp" chữ khổng lồ
  và SpyRound "Hỏi đáp gián điệp" chiếm nửa màn — ai liếc màn hình
  cũng biết; hero laptop giữ trung tính giống hệt cho gián và người
  thường, bàn chơi đầy đủ thay cột phone.
- **Panel "Câu hỏi gần đây"** Desktop-Round: nhật ký hỏi đáp mini —
  bỏ panel Diễn biến/nhật ký ở mọi game (2026-11-29). Câu hỏi gần
  nhất hiện ở banner + cung tên trên bàn, toàn bộ trao đổi ở chat.
- **"~15 phút"** Desktop-Home: một vòng mặc định đã 8 phút, buổi 5
  vòng ~40 phút + lật thẻ/vote — chân live "~1 giờ" đúng hơn cho cả
  buổi. Canvas desktop trắng đáy + nút Bắt đầu khổng lồ + nút
  Results phone bị cắt trong chính ảnh thiết kế: không chép lỗi fit.
- **Không ô người chơi** ở Round phone và **lưới 3 cột**: hỏi bằng
  chạm người + gõ chữ cần ô người; 8 ô người + lưới 3 cột tràn màn
  zoom — live lưới 4 cột, ô người 2 hàng.
- Chip lobby thiết kế chỉ hiển thị (8 phút/12 địa điểm/1 gián điệp):
  live giữ chip + điều khiển thật (pill phút/vòng, toggle vai/điểm,
  Thêm bot) vì engine có các cài đặt này.

## Ghi chú luật / bí mật

- Không UI giả: Thêm bot/Bỏ bot/Đuổi, pill 6/8/12 + 3/5/7, toggle
  vai/điểm, chép link, chat/voice, đoán địa điểm (sheet 12 ô + hiệu
  ứng sáng chạy vòng rồi chốt), buộc tội/vote nhất trí đều có engine
  thật. Bot vote YES ~25% (vote cuối ~50%), bot gián bị buộc tội mà
  vote hỏng thì tự lộ diện đoán bừa 1/12.
- Bí mật: gián không nhận địa điểm/vai (privateState), lưới 12 tên
  là danh sách công khai — probe kiểm thanh thẻ/rail của gián không
  chứa địa điểm/vai thật và không ô nào được đánh dấu sẵn; người
  thường không có nút Đoán và không thấy thân phận gián trước hết
  vòng; thẻ lật mặt úp không đọc được qua innerText (đợt này sửa).
- Avatar giống hệt nhau trong ảnh probe đợt đầu là do profile mới
  mặc định cat-orange; probe đợt cuối set avatar khác nhau cho từng
  khách như người thật đã chọn ở sảnh.

## Verify 2026-12-18 (đợt 6)

- `tsc -b` (client) sạch; `npm run build` pass.
- Logic 27/27, bots 13/13 (esbuild logic plain + bots --bundle rồi
  node tests, xoá .mjs sinh ra sau khi chạy).
- Probe Chromium thật `~/workspace/ct-harness/check/batch6-gian-diep-probe.mjs`
  (serve `client/dist` 4173 — server cũ cwd đúng dist, broker aedes
  local cổng 9067): pre **69/69 PASS** sau sửa (trước sửa 61/69:
  landing/lobby/reveal/round-end tràn màn thấp + zoom laptop, thẻ úp
  lộ innerText); full **87/87 PASS** trên build cuối (lần full đầu
  86/87: kết quả chung cuộc 8 người tràn 800×600 = 625, nén hero/
  medallion/bảng điểm màn thấp → 557).
  - Fit 5 viewport (390×844, 1440×900, 800×600, 312×675, 1152×720)
    cho landing, help (modal, không scroll trong), lobby 8 người,
    reveal người thường + gián, questioning 8 người (thường + gián,
    giữa ván có banner câu hỏi), sheet đoán (modal), vote 8 người
    (overlay), hết vòng + kết quả chung cuộc 8 người, lobby solo
    2 bot + kết quả solo — đo đáy container + phần tử sâu
    nhất (trừ overlay fixed) + không tràn ngang. Trước sửa tràn:
    lobby 800×600 = 606, zoom laptop = 756; reveal zoom laptop =
    756/771; hết vòng 800×600 = 610; landing 800×600 tràn. Sau sửa
    lần lượt 598/646, 689, 600 và landing vừa.
  - 8 trang người thật (host + 7 khách qua link mời) chơi trọn
    3 vòng: người chia bài gõ câu hỏi + chạm người để hỏi, gạch địa
    điểm, gián chọn trước địa điểm + mở sheet đoán, host buộc tội,
    vote nhất trí → hết vòng lộ gián + địa điểm + điểm đúng dạng
    (không +2 đồng loạt), tới kết quả chung cuộc 8 người (fit cả
    5 viewport).
  - Ván solo mình + 2 bot, 3 vòng, trọn vẹn tới kết quả chung cuộc
    (buộc tội/vote/đoán địa điểm/hỏi bằng chữ gõ qua các vòng; probe
    thử lại đoán khi vote mở giữa chừng làm engine từ chối guess).
  - Không lộ bí mật: thẻ úp innerText sạch cả hai phía; bàn gián
    không chứa địa điểm/vai thật ở thanh thẻ, lưới không đánh dấu
    sẵn; bàn người thường không có nút Đoán/thân phận gián; không
    địa điểm bịa/Diễn biến/chốt phiếu ở mọi màn đã đo.
- Ảnh live đã xem bằng mắt cạnh thiết kế: Home/Lobby/Role/Spy/Round/
  SpyRound/Vote/Results (phone + desktop) trong `batch6-shots/live/`.
- Chưa kiểm chứng: broker công cộng/máy thật của Hải Anh; voice thật
  (chỉ thấy nút loa/mic); màn mời qua link dùng InviteJoinPanel
  chung (probe khách vào bằng link mời thật, không chụp riêng);
  giai đoạn hết giờ lần lượt tố cáo (final phase) chưa xuất hiện
  trong probe — đường này phủ bởi logic test; EN chỉ kiểm qua chuỗi
  i18n, không chụp.
