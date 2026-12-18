# The Resistance + Avalon — đối chiếu thiết kế p1 (TR-* + Desktop-TR-*) với live, 2026-12-18 (đợt 6)

Ảnh thiết kế: `batch6-shots/design/` (13 màn phone + 12 màn desktop).
Ảnh live sau sửa: `batch6-shots/live/` hậu tố `-new` (thêm TR-Lobby-Solo,
TR-Lobby-Solo-Bots, TR-Lobby-Avalon, TR-Role-Merlin/Percival/Oberon,
TR-Assassination, TR-Results-Avalon, TR-Results-Solo — thiết kế không có
màn Avalon/solo riêng).
Luật giữ nguyên `games/the-resistance/logic.ts` (không sửa, không thấy lỗi
luật thật): **5–10 người**, chia vai chính thức (5:3/2, 6:4/2, 7:4/3,
8:5/3, 9:6/3, 10:6/4), cỡ đội theo bảng chính thức, nhiệm vụ 4 cần
**2 lá Thất bại khi 7+ người**, hòa phiếu = từ chối, **5 lần từ chối đội
liên tiếp = gián thắng**, lật nhiệm vụ chỉ hiện **số lá Thất bại** (không
lộ người), tới **3 nhiệm vụ** trước thắng. Mode **Avalon giữ nguyên như
live**: toggle Resistance/Avalon + Percival/Morgana/Mordred/Oberon theo
đầu người (5–6: Percival+Morgana; 7 thêm Oberon; 8–9 thêm Mordred; 10 đủ
bốn; 5 người Percival cần Mordred hoặc Morgana); Merlin thấy Ác trừ
Mordred kể cả Oberon; Percival thấy cặp Merlin/Morgana không nhãn; Ác thấy
mặt nhau không thấy vai; Oberon mù và Ác không thấy Oberon; sau 3 nhiệm
vụ thành công thì ám sát: lưới hiện mọi người TRỪ Sát thủ (không lộ
Oberon bằng loại trừ), dấu chọn của Ác ẩn danh chỉ trong private state của
Ác, chạm + xác nhận. **Lady of the Lake không làm.** Có bot (lobby Thêm
bot, solo được) — giữ; bot không thấy vai bí mật ngoài quyền của ghế mình
(logic/avalon/bots test phủ).
Live trước đợt này đã qua redesign 2026-12-02 theo chính bộ thiết kế này
nên bố cục phần lớn đã đúng; đợt này sửa các chỗ lệch đo được bằng probe
(tràn màn thấp/zoom ở landing/lobby/pick/vote-reveal/assassination/
results-Avalon, panel Avalon trong Cách chơi không hiện vì HelpModal
không được truyền `isAvalon`, tên ô bàn bị cắt "(Bạ…", viền leader chưa thở).

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone | Torch + kicker "5–10 NGƯỜI", tên, quạt 5 lá trên skyline, Tạo phòng mới, mã/Vào phòng, link cách chơi | Đã giống; 800×600 tràn 641 | Nén màn ≤700px cao (ẩn dòng nhắc tên, chân/link gọn, skyline thấp) → 583; giữ chân "5–10 người · ~30 phút · Điệp viên biết nhau" |
| Home desktop | Hero trái (quạt lá + skyline), form phải "Vào cuộc nào!", chân "5–10 người ~30 ph", canvas trắng đáy | Đã giống 2 cột; không trắng đáy | Giữ; từ chối trắng đáy (dưới) |
| Lobby phone | Mã phòng + Chép link, hàng người + "Chủ phòng", "7 người 4 Kháng chiến · 3 Điệp viên" + icon torch/eye, pill thời gian 30/60/90/Tự do, Bắt đầu ván (dòng "Cần ít nhất 5" bị cắt đáy ảnh) | Mã + Chép link, hàng người + Chủ phòng/Đuổi/BOT, Thêm bot, chia vai đúng theo đầu người, toggle Resistance/Avalon + 4 toggle nhân vật (Avalon), pill thời gian; 10 người tràn 800×600=697, zoom phone=724/675, zoom laptop=787/720; Avalon zoom phone=743 | Ngưỡng nén 760px (zoom 720 lọt lưới cũ): ẩn phụ đề/icon chia vai/nhãn thời gian khi thấp, hàng/pill gọn, danh sách 2 cột ở dải sm–lg (800×600), toggle Avalon 1 hàng khi thấp, ẩn Rời phòng khi thấp → vừa cả 5 viewport cả 2 mode; giữ Thêm bot/Đuổi/toggle vì engine có thật |
| Lobby desktop | Hero trái (track 5 nhiệm vụ cỡ đội thật + 2 lá + skyline), mã + người + cài đặt + Bắt đầu phải | Đã giống | Giữ |
| Role / Role-Spy phone+desktop | Thẻ bí mật xanh/đỏ, avatar, "Kháng chiến"/"Điệp viên", gián thấy mặt đồng đội, icon chia vai, "Đã xem, vào ván"; desktop hero trái ("Bạn là Gián điệp" ở bản gián) | Đã giống; hero laptop trung tính giống nhau cho 2 phe | Giữ; từ chối hero lộ thân phận (dưới). Avalon dùng cùng thẻ: tên nhân vật + mặt đúng ma trận thông tin (Merlin/Percival/Oberon/Ác/Thần dân) |
| Table phone | "Nhiệm vụ 3/5", track 5 ô (sao/burst/số + cỡ đội + ×2), chấm từ chối 2/5, lưới người (vương miện leader), banner "Bơ đang chọn đội…", 3 dòng sự kiện, pill vai + Chat | Track/chấm/lưới/banner/pill giống; **1 dòng sự kiện mới nhất** thay 3 dòng; tên "Hươu (Bạ…" bị cắt; viền leader tĩnh | Tên ô 12px vừa "(Bạn)"; leader viền vàng thở `anim-turn-glow` + vương miện + TurnDot mũi tên; giữ 1 dòng sự kiện, từ chối danh sách diễn biến (dưới) |
| Table desktop | Bàn trái + rail phải "Diễn biến" + pill vai + Chat/Cách chơi | Bàn trái + rail Chat (pill vai ở đầu rail) | Giữ chat rail; **từ chối panel Diễn biến** (dưới) |
| Pick phone/desktop | "Chọn đội · Bạn là Leader", track, banner vàng "Chọn 3 người" + avatar đã chọn, hàng chọn tick xanh, "Đề cử đội này" + "Đã chọn 3/3"; desktop sheet vàng trên bàn mờ | Đã giống cả phone lẫn sheet laptop; 10 người 800×600 tràn 628 | Nén màn ≤700px (header/track/banner/nút gọn) → 600 |
| Vote phone (desktop không có màn) | "Bỏ phiếu · Bơ đề cử", track, thẻ đội avatar+tên, 2 thẻ lớn Đồng ý/Từ chối, hàng avatar đã bỏ phiếu, "Đã bỏ phiếu 4/7", chấm từ chối | Đã giống; laptop dùng sheet trên bàn mờ như Pick/Mission | Giữ |
| VoteReveal phone/desktop | Thẻ phiếu lật từng người + avatar viền màu phiếu, số đồng ý/từ chối, banner "Đội được duyệt", nút tiếp; desktop hàng ngang + banner giữa 2 số | Đã giống (lật stagger ≤600ms); 10 người 800×600 scroll 661 | Lưới 5 cột ở dải sm–lg + thẻ/avatar/nút gọn màn thấp → vừa, không scroll trong |
| Mission / Mission-Spy | "Nhiệm vụ 3 · Bạn đang trong đội", track, 2 lá lớn Thành công/Thất bại (Kháng chiến lá Thất bại mờ + ổ khóa), dòng giải thích, nút "Chơi lá …" theo lá đã chọn; desktop sheet | Đã giống; chọn lá trước (viền vàng) rồi xác nhận, ổ khóa là hiệu ứng không chữ dài | Giữ |
| MissionResult | Track, quạt lá nhiệm vụ, stamp THẤT BẠI, "1 lá Thất bại", tỉ số, Tiếp tục | Đã giống; lá Thất bại rải đều trong quạt (không gợi ý vị trí người chơi), stamp nảy | Giữ |
| Results phone/desktop | Banner phe thắng + lý do, track, hàng người pill vai, "Chơi ván tiếp / Về phòng chờ"; desktop 2 cột icon lớn trái | Đã giống + khối "Kết quả 5 nhiệm vụ" (đội + kết quả từng nhiệm vụ) và khối ám sát Avalon (Sát thủ → mục tiêu, trúng/trượt); Avalon 800×600 tràn 639 | Kết quả 2 cột ở dải sm–lg như laptop → vừa; giữ recap (hành vi đã kiểm chứng, thiết kế bỏ nhưng không sai luật) |
| Guide phone/desktop | Hai phe, bảng chia vai 5–10, 3 bước mỗi nhiệm vụ, (cuộn tiếp) lá nhiệm vụ…; desktop hero trái "Ai là điệp viên?" | 2 trang pager không scroll: trang 1 hai phe + bảng vai thật + 3 bước, trang 2 lá nhiệm vụ + bảng cỡ đội thật (×2 nhiệm vụ 4) + luật từ chối 5; **panel Avalon không bao giờ hiện** (HelpModal thiếu `isAvalon`) | Truyền `isAvalon` cho HelpModal ở mọi điểm mở → lobby Avalon mở Cách chơi thấy panel nhân vật Avalon; giữ pager 2 trang thay cuộn dài |
| Avalon (thiết kế không có) | — | Toggle mode + 4 toggle nhân vật ở lobby, thẻ vai nhân vật + mặt đêm, màn ám sát lưới trừ Sát thủ + dấu Ác ẩn danh + xác nhận, kết quả có khối ám sát | Giữ nguyên, áp ngôn ngữ TR; sửa fit lobby/assassination/results ở trên; Lady of the Lake không làm |

## Từ chối thiết kế

- **Panel "Diễn biến"** (Desktop-Table/Pick/Mission rail phải + 3 dòng sự
  kiện ở TR-Table phone): bỏ panel Diễn biến/nhật ký ở mọi game
  (2026-11-29). Live giữ **một dòng sự kiện mới nhất** kèm glyph theo loại
  trên bàn + toàn bộ trao đổi ở chat; track nhiệm vụ + chấm từ chối đã
  hiện trạng thái bằng hiệu ứng.
- **Hero desktop lộ thân phận**: Role-Spy desktop chữ lớn "Bạn là Gián
  điệp" chiếm nửa màn — ai liếc màn hình cũng biết; hero laptop giữ trung
  tính giống hệt cho gián và người thường (chỉ thẻ bí mật cột phải khác).
- **Canvas desktop trắng đáy** (mọi màn Desktop-TR-*): lỗi fit của bản
  thiết kế, không chép.
- **Số cỡ đội trong ảnh thiết kế** là của bàn 7 người (2/3/3/4/4, ×2 ở
  nhiệm vụ 4): live luôn tính theo đầu người thật của phòng (10 người:
  3/4/4/5/5) ở track, hero lobby, guide — không chép số mẫu.
- Dòng "Cần ít nhất 5 người" bị cắt đáy ở TR-Lobby và nút Results sát đáy:
  không chép lỗi fit; live hiện dòng này khi chưa đủ người và vừa một màn.

## Ghi chú luật / bí mật

- Không UI giả: Thêm bot/Bỏ bot/Đuổi, toggle mode + nhân vật Avalon
  (engine chặn toggle vượt ghế Ác, ép cặp Percival 5 người), pill thời
  gian (30/60/90/Tự do), chép link, chat/voice, ám sát (chạm + xác nhận,
  dấu Ác ẩn danh) đều có engine thật. Reaction emoji trong chat là nội
  dung chat của platform chung, glyph game là SVG.
- Bí mật: người thường không nhận mặt đồng đội; gián chỉ thấy mặt 3 đồng
  đội (10 người) không thấy vai; Merlin thấy Ác trừ Mordred kể cả Oberon;
  Percival thấy cặp Merlin/Morgana kèm dấu "?" không nhãn (chữ chỉ nói
  "Merlin là một trong hai người này"); Oberon không thấy ai; Ác thấy mặt
  nhau trừ Oberon, không thấy vai; lưới ám sát = 9 người trừ Sát thủ gồm
  cả Oberon, người Thiện thấy cùng lưới nhưng nút khóa và không thấy dấu
  Ác; DOM bàn chơi chỉ có `data-role` của chính mình (pill phone + rail
  laptop cùng một giá trị).

## Verify 2026-12-18 (đợt 6)

- `tsc -b` (client) sạch; `npm run build` pass.
- Logic 28/28, bots 12/12, avalon 19/19 (esbuild logic plain + bots
  --bundle rồi node tests), hostEngine 6/6 (`node --test`, esbuild
  --bundle) — xoá .mjs sinh ra sau khi chạy.
- Probe Chromium thật `~/workspace/ct-harness/check/batch6-resistance-probe.mjs`
  (serve `client/dist` 4173 — server cũ cwd đúng dist, broker aedes local
  cổng 9071): **151/151 PASS** trên build cuối (lần đầu 98 PASS + tràn
  landing/lobby/pick/vote-reveal + lỗi probe; các lần giữa còn tràn
  lobby-Avalon zoom phone, assassination/results-Avalon 800×600 — đã sửa
  hết như bảng trên).
  - Fit 5 viewport (390×844, 1440×900, 800×600, 312×675, 1152×720) cho
    landing, guide 2 trang (modal, không scroll trong), lobby 10 người
    cả Resistance lẫn Avalon, role người thường + gián + Merlin (overlay),
    table/pick/vote/vote-reveal/mission thường + gián/mission-result/
    results 10 người, assassination 10 người, results Avalon 10 người,
    results solo 5 người — đo đáy container + phần tử sâu nhất (trừ
    overlay fixed) + không tràn ngang.
  - 10 trang người thật (host + 9 khách qua link mời) chơi trọn ván
    Resistance: từ chối đội 1 lần (lật phiếu 0–10, chấm 1/5), nhiệm vụ 1
    sạch, nhiệm vụ 2 gián trong đội bỏ Thất bại (lật chỉ hiện 1 lá),
    nhiệm vụ 3–4 sạch → Kháng chiến thắng 3–1, lộ vai 6/4.
  - Về phòng chờ → bật Avalon (10 người mặc định đủ 4 toggle), mở Cách
    chơi thấy panel Avalon, chơi 3 nhiệm vụ sạch → **ám sát bấm thật
    trong Chromium**: Morgana đánh dấu Merlin (Sát thủ thấy dấu, Thiện
    không), Sát thủ chạm Thần dân + xác nhận → bắn trượt, Thiện thắng,
    khối ám sát hiện đúng.
  - Ván solo mình + 4 bot trọn vẹn tới kết quả.
  - Không lộ bí mật: ma trận mặt đêm Resistance + Avalon đúng từng ghế,
    lưới ám sát không lộ Oberon, dấu Ác chỉ Ác thấy, không chữ
    Diễn biến/Lady of the Lake ở mọi màn đã đo.
- Ảnh live đã xem bằng mắt cạnh thiết kế: Home/Lobby/Table/Pick/Vote/
  VoteReveal/Mission/Results/Guide/Role-Spy (phone + desktop) và
  Lobby-Avalon/Role-Merlin/Assassination/Results-Avalon trong
  `batch6-shots/live/`.
- Chưa kiểm chứng: broker công cộng/máy thật của Hải Anh; voice thật (chỉ
  thấy nút loa/mic); màn mời qua link dùng InviteJoinPanel chung (probe
  khách vào bằng link mời thật, không chụp riêng); ám sát trúng Merlin
  (probe bắn trượt; đường trúng phủ bởi avalon/hostEngine test); 5 lần từ
  chối liên tiếp (logic test phủ, probe mới từ chối 1 lần); EN chỉ kiểm
  qua chuỗi i18n, không chụp.
