# Sushi Go! — đối chiếu thiết kế p1 (SG-Home/Lobby/Pick/Chopsticks/Wait/RoundEnd/Results/Guide + Desktop-SG-*) với live, 2026-12-18 (đợt 5)

Ảnh thiết kế: `batch5-shots/design/` (8 màn phone + 9 màn desktop).
Ảnh live sau sửa: `batch5-shots/live/` hậu tố `-new`.
Luật giữ nguyên `games/sushi-go/logic.ts` (không sửa, không thấy lỗi
luật thật): **Gamewright, 108 lá, 2–5 người, 3 vòng draft đồng thời**,
chuyền trái (vòng 2 chuyền phải chỉ khi toggle lobby bật, mặc định
tắt), chia bài 10/9/8/7 theo 2/3/4/5 người. Live trước đợt này đã qua
redesign 2026-12-02 + v56–v60 nên phần lớn màn đã đúng ngôn ngữ thiết
kế; đợt này sửa các chỗ lệch đo được bằng probe (tràn màn thấp/rộng-
thấp, quạt lá bị cắt, chữ lá guide bị cắt, dòng "còn nhận thêm 0
người").

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone | Hero nâu, kicker "CHỌN MÓN · 2–5 NGƯỜI", quạt 5 lá Tempura/Cá hồi/Wasabi/Pudding/Maki, form tên + Tạo phòng mới + mã/Vào phòng, "Xem 12 lá bài và cách ghi điểm" | Đã giống bố cục/số; quạt md tràn hai mép 390px bị cắt; 800×600 tràn 614 | Quạt phone scale 0.92; ẩn dòng chân lặp kicker ở màn thấp → vừa 600; giữ còn lại |
| Home desktop | Hero trái quạt 5 lá to, form phải "Vào bàn nào!", chân "2–5 người ~20 phút 3 vòng chuyền bài", VI/EN + Cách chơi | Đã giống (quạt md, không tràn đáy như ảnh thiết kế) | Giữ |
| Lobby phone | Mã phòng + Chép link, thẻ người kèm "Chủ phòng/Sẵn sàng/Đang chờ", ô nét đứt "Mời thêm hoặc thêm Bot (tối đa 5)", Thời gian chọn lá 20/30/45/Tự do, toggle Vòng 2 chuyền phải **bật** + "Luật chính thức: vòng 1 và 3 chuyền trái", Chia bài bắt đầu, "Cần ít nhất 2 người sẵn sàng" | Mã + Chép link, người 5/5 + Thêm bot/BOT/Bỏ bot/Rời phòng, timer 20/30/45/Tự do mặc định 30, toggle mặc định **tắt** không câu phụ; 800×600 tràn 659; đủ 5 người vẫn hiện "Còn nhận thêm 0 người" | Nén màn thấp (ẩn tiêu đề Người chơi/Luật chơi, chat-preview ẩn màn thấp) → vừa 600; dòng còn chỗ chỉ hiện khi còn ghế; từ chối Sẵn sàng + mặc định bật (dưới) |
| Lobby desktop | Hero trái quạt lá, phải mã + người + ô mời + timer/toggle + Chia bài/Cách chơi | Hero trái, phải mã + (người \| luật) hai cột; quạt bị cắt đáy/mép panel, deepest 905/900 laptop, 725/720 zoom | Quạt panel scale 0.92 + khung 142px → deepest 888/708; giữ bố cục hai cột |
| Pick/Table phone | "Vòng 2/3 Chuyền sang phải →" + 18s, 3 thẻ đối thủ (điểm, mini lá, "Đã chọn/Đang chọn…"), Món đã gom 6 lá · 11 điểm, banner xanh "Cá hồi: 2 điểm… wasabi ×3 = 6 điểm", tay 7 lá to, Chọn lá này/Dùng đũa | Mũi tên chuyền động + badge mũi tên xanh trên người nhận tay, tick xanh nảy/viền vàng thở thay chữ trạng thái, điểm + pudding SVG, mini-tile ×N + badge ×3 chấm wasabi, banner hint lá đang chọn (kèm phép ×3 wasabi), tay grid 86px, chọn lá nhấc lên + viền vàng; giữa vòng (tableau lớn) 800×600 tràn 698 | Màn rộng-thấp: đối thủ 4 cột một hàng từ sm, tay 7 lá một hàng từ sm, tile món đã gom nhỏ lại màn thấp, dash trống ẩn màn thấp → vừa cả 4 viewport đầu + giữa vòng; giữ hiệu ứng thay chữ |
| Table desktop | Bàn trái (đối thủ, món đã gom, tay 7 lá to) + rail phải "Lá đang chọn" + Chọn lá này/Dùng đũa; Desktop-Pick là bản hero trái "Chọn một lá" + bàn phải thu nhỏ | Bàn trái + rail phải lá đang chọn (lg, công năng đầy đủ) + xác nhận/đũa + chat; không Diễn biến | Giữ bàn Desktop-Table; tay laptop nâng md→lg (118px) gần cỡ thiết kế; từ chối Desktop-Pick hero (dưới) |
| Chopsticks phone/desktop | Stage "Dùng đũa / Chọn 2 lá lượt này" + timer, banner "Đã chọn 2/2 lá. Đũa sẽ quay lại tay bạn và được chuyền cho người kế tiếp", tay lá (2 lá viền vàng), Chọn 2 lá/Hủy chọn 1 lá; desktop sheet vàng trên bàn mờ | Đã đúng stage phone full-screen + sheet desktop, banner ngắn "Đã chọn n/2 lá — đũa sẽ quay lại tay bạn", lá chọn nhấc + nảy khi đủ 2, nút sáng khi sẵn sàng, chat trong stage | Giữ; câu banner ngắn hơn thiết kế (hiệu ứng + số n/2 đã nói rõ) |
| Wait phone/desktop | "Vòng 2/3 Chuyền sang phải →" + 9s, lá đã chọn to "2đ · ×3 wasabi", "Đã chọn Cá hồi", "Còn 1 người chưa chọn. Khi đủ người, cả bàn lật bài và chuyền tay cùng lúc", hàng avatar, "Bơ đang chọn…" | Đã đúng stage: lá xl nảy vào (badge ×3 nếu sẽ chấm wasabi), "Đã chọn …", còn N người, avatar + tick xanh/chấm vàng thở, mũi tên chuyền động | Giữ; từ chối dòng "Bơ đang chọn…" (chấm vàng đã chỉ người) |
| RoundEnd phone/desktop | "Hết vòng 2 / Đã tính điểm", hàng người: avatar, Pudding giữ N, +27 VÒNG NÀY, chip Tempura +5/Sashimi +10/Maki +3/Nigiri +9, footnote maki + pudding, Chia bài vòng 3, "Chỉ chủ phòng chia bài vòng tiếp"; desktop hero trái "Bảng điểm vòng" | Đã giống + lộ điểm theo loại món từng 300ms (Tempura→Sashimi→Dumpling→Maki→Nigiri→Pudding), số cuộn, badge vương miện Maki, footnote tính từ icon/điểm thật; 800×600 tràn 637, zoom 720 tràn tới 740 tùy chip xuống dòng | Nén màn ≤760 (ẩn phụ đề + footnote maki, hàng/panel gọn) → vừa; giữ reveal; số thiết kế sai không chép (dưới) |
| Guide phone/desktop | "Cách chơi 12 loại lá · 3 vòng", đoạn mở đầu, danh sách dọc cuộn 8 hàng gộp (Tempura/Sashimi/Dumpling/Maki/Nigiri/Wasabi/Đũa/Pudding), desktop hero trái "12 loại lá" + danh sách phải cắt đáy | Modal 2 trang: tutorial 5 dòng luật + lưới 12 lá đủ loại (maki ×1/×2/×3, nigiri Mực/Cá hồi/Trứng riêng) kèm hint điểm + công năng; hint Pudding bị cắt "nhiều+6·ít−", badge ×3 wasabi bị cắt mép, zoom 720 modal 733 tràn | Hint sm 8px nowrap, badge ×3 giãn theo chữ, modal compact (lá xs, ẩn caption) tới 760px cao → vừa 4 viewport không scroll trong; từ chối danh sách cuộn (dưới) |
| Results phone/desktop | "KẾT QUẢ CHUNG CUỘC", vương miện + avatar thắng, "Hải thắng ván!", hàng hạng: N pudding · Pudding nhiều nhất +6/giữa/ít nhất −6, điểm, pill hòa điểm xét pudding, Chơi ván nữa/Về phòng chờ; desktop thắng trái bảng phải | Đã giống + confetti, thanh pudding, delta +/− bay lên, số cuộn, bảng ván thắng cả buổi; 800×600 tràn 662 | Ẩn pill hòa + bảng ván thắng ở màn thấp → vừa; giữ còn lại |

## Từ chối thiết kế

- **Trạng thái "Sẵn sàng/Đang chờ" + "Cần ít nhất 2 người sẵn sàng"**
  ở Lobby: live không có bước sẵn sàng — chủ phòng chia bài khi đủ
  ≥2 người kết nối, bot tính là người; thêm toggle sẵn sàng là thêm
  chạm, không có engine tương ứng.
- **Toggle "Vòng 2 chuyền phải" vẽ bật + câu "Luật chính thức: vòng 1
  và 3 chuyền trái"**: chuyền phải vòng 2 là biến thể tùy chọn
  (Pass Both Ways), luật gốc chuyền trái cả 3 vòng — mặc định giữ
  **tắt** như live; không chép câu dài dưới toggle (nhãn + mũi tên
  trên bàn đã nói chiều chuyền). Các màn Pick/Wait/Table vẽ vòng 2
  chuyền phải chỉ đúng khi toggle bật — probe bật toggle và kiểm
  badge người nhận cả hai chiều.
- **Desktop-Pick hero "LƯỢT CỦA BẠN / Chọn một lá"** chiếm nửa màn +
  bàn thu nhỏ: bàn desktop là Desktop-Table (tay lá to, rail lá đang
  chọn); hero chữ dài trái nguyên tắc hiệu ứng thay chữ và làm lá nhỏ.
- **Guide danh sách dọc cuộn 8 hàng gộp** (phone cắt ở Nigiri,
  desktop cắt ở Nigiri): mọi màn vừa một màn hình không scroll; modal
  lưới 12 lá đủ loại, maki/nigiri tách từng lá vì điểm/badge khác
  nhau (maki 1/2/3 icon, mực/cá hồi/trứng 3/2/1).
- **Chữ trạng thái "Đã chọn/Đang chọn…", "Bơ đang chọn…", "Chuyền
  sang phải →" dạng chữ**: tick xanh nảy + viền vàng thở + mũi tên
  chuyền động + badge mũi tên trên đúng người nhận tay.
- **Số mẫu RoundEnd tự mâu thuẫn**: Mít chip Maki +6 + Nigiri +5 = 11
  nhưng tổng ghi +19; footnote "Hải nhất (+6), Mít nhì (+3)" ngược
  chip Hải Maki +3 / Mít Maki +6. Live tính chip + footnote từ
  tableau thật. "Món đã gom 6 lá · 11 điểm" ở Pick cũng không rõ là
  điểm vòng hiện tại hay tổng — live hiện tổng điểm + số lá + pudding.
- **Quạt lá tràn đáy/mép** trong chính ảnh Desktop-Home/Lobby/
  RoundEnd/Guide và guide/results cắt đáy: không chép lỗi fit.

## Ghi chú luật / số liệu

- Bộ bài 108 lá: Tempura/Sashimi/Dumpling ×14, Maki ×1/×2/×3 =
  6/12/8, Cá hồi ×10, Mực ×5, Trứng ×5, Pudding ×10, Wasabi ×6,
  Đũa ×4. Chia 10/9/8/7 lá theo 2/3/4/5 người; lá cuối chuyền tới
  tự lật lên bàn nên mỗi vòng có (số lá − 1) lượt chọn.
- Điểm: Tempura 5/cặp, Sashimi 10/ba, Dumpling 1/3/6/10/15,
  Nigiri mực/cá hồi/trứng 3/2/1 nhân 3 khi chấm wasabi, Maki nhất 6
  nhì 3 (hòa chia đều, bỏ phần dư; hòa nhất thì không có nhì),
  Pudding nhất +6 ít nhất −6 (hòa chia; tất cả bằng nhau không ai
  cộng/trừ; 2 người không phạt ít nhất). Hòa điểm chung cuộc xét số
  pudding, vẫn hòa thì cùng thắng.
- Wasabi: chỉ nigiri chọn ở lượt **sau** khi wasabi đã trên bàn mới
  chấm (wasabi + nigiri cùng một lượt đũa không chấm nhau); có
  wasabi trống thì nigiri bắt buộc chấm, mỗi wasabi một nigiri.
  Banner hint và badge ×3 ở Wait tính đúng số wasabi trống này.
- Đũa: phải đã nằm trên bàn từ lượt trước mới dùng được, tối đa 1
  lần/lượt, chọn đúng 2 lá; dùng xong đũa quay lại tay rồi chuyền
  đi. Nút "Dùng đũa" chỉ hiện khi dùng được thật.
- Timer chọn lá 20/30/45/Tự do là config thật (mặc định 30s, hết giờ
  tự chọn ngẫu nhiên 1 lá; Tự do = không đồng hồ). Số 18s/14s/9s
  trong thiết kế là đồng hồ đang chạy, không phải cấu hình.
- Không UI giả: Thêm bot/Bỏ bot (tối đa 5), chép link, chat/voice,
  kick đều có engine thật. Bài đối thủ không lộ trong DOM (thẻ đối
  thủ chỉ avatar/tên/điểm/pudding/mini-tile bài đã lật công khai;
  `data-card-id` trong DOM đúng bằng tay mình, probe kiểm). Không
  panel Diễn biến ở mọi màn (probe kiểm).

## Verify 2026-12-18 (đợt 5)

- `tsc -b` (client) sạch; `npm run build` pass.
- Logic 23/23, bots 7/7, hostEngine 10/10, bots-host 2/2 (esbuild
  logic/bots/hostEngine rồi node tests, xoá .mjs sinh ra sau khi chạy).
- Probe Chromium thật `~/workspace/ct-harness/check/batch5-sushi-go-probe.mjs
  full` (serve `client/dist` 4173, broker aedes local cổng 9063):
  **71/71 PASS** trên build cuối (chạy lại sau khi nâng tay laptop lên lg vẫn 71/71).
  - Fit 4 viewport (390×844, 1440×900, 800×600, 1152×720) cho
    landing, guide (2 trang modal, không scroll trong), lobby 5
    người, bàn 5 người đầu vòng (7 lá) + giữa vòng (tableau lớn),
    stage chờ, stage đũa, hết vòng 5 người, kết quả 5 người — đo
    đáy container + phần tử sâu nhất (trừ overlay fixed) + không
    tràn ngang; stage/modal đo sheet + không scroll trong. Trước
    sửa tràn: landing 800×600 = 614, lobby laptop deepest 905 +
    800×600 = 659 + zoom 725, bàn giữa vòng 800×600 = 698, hết vòng
    800×600 = 637 + zoom tới 740, kết quả 800×600 = 662, guide zoom
    modal 733; sau sửa tất cả ≤ viewport.
  - Ván trọn vẹn 3 vòng tới kết quả, bàn 5 người (host + khách giữ
    lượt để chụp Wait/Chopsticks + 3 bot), **toggle vòng 2 chuyền
    phải bật**: vòng 1 chuyền trái badge người nhận ở đối thủ cuối,
    vòng 2 chuyền phải badge ở đối thủ đầu (đúng chiều chuyền);
    stage đũa mở thật, chọn 2 lá xác nhận được; hết vòng đủ 5 hàng
  - Probe bổ sung `batch5-sushi-solo.mjs`: solo 1 người + 4 bot trọn
    3 vòng tới kết quả, 18 lượt chọn, PASS.
    ×3 vòng; kết quả có người thắng + dòng pudding.
  - Mặc định lobby: timer 30s chọn sẵn trong 20/30/45/Tự do, toggle
    chuyền phải tắt rồi bật thật (aria-pressed); không chữ Sẵn sàng,
    không Diễn biến, không lộ bài đối thủ trong DOM, guide đủ 12
    loại + số điểm.
- Ảnh live đã xem bằng mắt cạnh thiết kế: Home/Lobby/Pick/Table/
  Chopsticks/Wait/RoundEnd/Guide/Results (phone + desktop) trong
  `batch5-shots/live/`.
- Chưa kiểm chứng: broker công cộng/máy thật của Hải Anh; voice;
  màn mời qua link `?room=` chỉ dùng để khách vào phòng trong probe
  (không chụp/đo fit riêng, InviteJoinPanel dùng chung không đổi);
  bàn 2 người (10 lá, pudding không phạt ít nhất) không chụp riêng
  đợt này — phủ bởi logic test; wasabi chấm ×3 không xuất hiện trong
  các ván probe (badge/hint giữ nguyên code cũ, phủ bởi logic test).
