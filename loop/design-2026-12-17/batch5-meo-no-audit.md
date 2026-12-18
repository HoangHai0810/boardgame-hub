# Mèo Nổ — đối chiếu thiết kế p1 (Meo-Home/Lobby/Table/Nope/Explode/Insert/Future/Guide/Results + Desktop-Meo-*) với live, 2026-12-18 (đợt 5)

Ảnh thiết kế: `batch5-shots/design/` (9 màn phone + 9 màn desktop).
Ảnh live sau sửa: `batch5-shots/live/` hậu tố `-new`.
Luật giữ nguyên `games/meo-no/logic.ts` (không sửa): 2–5 người, chia 7 lá
gồm 1 Gỡ bom, mèo nổ = người − 1, cửa sổ NOPE 8s, lobby mặc định NOPE
BẬT / hiện số lá BẬT / giới hạn 30s TẮT. Live trước đợt này đã qua
redesign 2026-12-02 + v58.1/v60 (hiệu ứng thay chữ) nên phần lớn màn đã
đúng ngôn ngữ thiết kế; đợt này sửa các chỗ lệch đo được bằng probe.

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone | Hero navy, quạt 3 lá KHÔNG!/MÈO NỔ/GỠ BOM, form kem, chân "2–5 người · ván khoảng 10 phút" | Đã giống, lá art thật, tên lá tiếng Anh (NOPE/EXPLODING KITTEN/DEFUSE) | Giữ; nén màn thấp (800×600 tràn 657→560: tiêu đề nhỏ, ẩn dòng chân lặp kicker) |
| Home desktop | Hero trái quạt 5 lá, form phải có "Vào bàn nào!" + câu phụ | Hai cột nhưng cột form trống trơn, không tiêu đề | Thêm "Vào bàn nào!" + câu phụ chỉ ở laptop như thiết kế |
| Lobby phone | Mã phòng ô chữ + Sao chép, thẻ người + ô chờ nét đứt, Luật chơi 3 toggle kèm mô tả, "Chia bài, bắt đầu!" | Đã giống (thêm Thêm bot, BOT, Bỏ bot, Rời phòng); đủ 5 người vẫn ghi "Còn nhận thêm 0 người" | Bỏ dòng đó khi đã đủ người; giữ còn lại |
| Lobby desktop | Người chơi trái, Luật chơi + nút bắt đầu phải | Đã giống | Giữ |
| Table phone | "Lượt của bạn" + đồng hồ 24s, banner Tấn công "Đã hiểu", thẻ đối thủ + badge số lá, chồng bốc 17 + lá ngửa, thanh nguy cơ, hộp chi tiết lá chọn, quạt bài, "Đánh lá đã chọn" + "Bốc bài" (quạt bị cắt đáy màn trong chính ảnh thiết kế) | Không tiêu đề/banner chữ: chấm vàng thở + mũi tên, bàn sáng vàng khi tới lượt, pill nợ bốc trên chồng bài, thẻ đối thủ viền vàng khi tới lượt; quạt md để trống ~130px đáy màn; 800×600 tràn 623 | Giữ hiệu ứng; màn cao (≥780) quạt + lá ngửa + chồng bốc lên cỡ lg, avatar đối thủ to hơn, quạt tràn mép phone (tay 16 lá dải chạm rộng hơn); màn thấp nén (bỏ nhãn "Lá vừa đánh", lá ngửa/chồng bốc cỡ sm, ẩn thanh chat-preview) để vừa 800×600 kể cả khi banner chờ Xin bài hiện |
| Table desktop | Bàn trái + rail "Nhật ký ván" phải, quạt cắt đáy | Bàn trái + rail Chat phải, vừa màn | Giữ chat; từ chối Nhật ký (dưới) |
| Nope | Sheet chặn: lá bị chặn to, "Chặn lại? Còn 8 giây", thanh đếm, hộp giải thích, nút KHÔNG! tím to, "Để nó qua", dòng lưu Nhật ký | Không sheet: đường đếm 3px trên bàn + lá NOPE trên tay sáng viền tím, chạm lá để chặn, cửa sổ chạy đủ 8s (bot qua nhanh thì đóng sớm theo luật pass) | Giữ live (chốt v58.1); từ chối sheet + nút chữ + "Để nó qua" |
| Explode | "BẠN VỪA BỐC ĐƯỢC / MÈO NỔ!", lá to, câu giải thích, hộp Gỡ bom, nút xanh "Gỡ bom!", nút phụ "Không có Gỡ bom — xem cảnh bị loại" | Overlay đỏ, lá rơi + rung, nhưng tiêu đề lặp "BẠN VỪA BỐC ĐƯỢC / BẠN VỪA BỐC ĐƯỢC MÈO NỔ!" + 2 câu phụ | Tiêu đề rút thành "MÈO NỔ!" như thiết kế, bỏ 1 câu phụ; giữ nút Gỡ bom + hiệu ứng lá Gỡ bom đáp lên mèo; từ chối nút xem cảnh bị loại (cảnh tự chạy khi thật sự nổ) |
| Insert | Banner xanh "Gỡ bom thành công", "Nhét mèo nổ vào đâu?", 5 lựa chọn 1/2/3/9/17 kèm hệ quả, chân chồng 17 lá | Đã giống (số vị trí thật theo chồng bài) | Giữ |
| Future | "CHỈ MÌNH BẠN THẤY / 3 lá trên cùng", 3 lá + nhãn Lá 1/2 nguy hiểm/3, hộp cảnh báo, "Đã rõ, quay lại bàn", dòng lưu Nhật ký | Đã giống, lá lật stagger | Giữ; từ chối dòng Nhật ký |
| Guide | Danh sách lá dọc (phone, cuộn) / 2 cột + rail Nhật ký (desktop), mỗi lá hình + tên + công năng | Modal Cách chơi: 5 bước luật + 9 lá; lá sm cắt tên "DEFUS" | Lá guide lên cỡ md (hết cắt tên); giữ modal cuộn trong (mẫu các đợt trước), từ chối rail Nhật ký |
| Results phone | Confetti, "Bơ sống sót!", hạng kem (sống sót còn 5 lá / nổ ở lượt N), thắng cả buổi, Chia sẻ (bị cắt đáy trong ảnh thiết kế) | Đã giống + thành tích cá nhân + Chơi ván nữa/Về phòng chờ, vừa màn | Giữ |
| Results desktop | Hạng trái, thắng cả buổi + Chia sẻ/Chơi ván nữa phải | Đã giống | Giữ |

## Từ chối thiết kế

- **Tên lá "Không!" / "KHÔNG!"** (mọi màn): chốt Hải Anh — lá tên **NOPE**
  cả VI/EN. Tương tự tên lá hành động giữ tiếng Anh như live
  (Defuse/Skip/Shuffle/See the Future/Attack/Favor/Exploding Kitten,
  chốt v40); công năng tiếng Việt ngắn trên lá, chạm lá hiện câu đầy đủ.
  5 mèo thường chỉ ghi tên (Cầu Vồng/Dưa Hấu/Bánh Kẹp/Béo/Khoai Tây),
  không tag công năng — thiết kế gộp "MÈO THƯỜNG + Không có tác dụng
  riêng" bị từ chối vì mèo thường cướp bài theo cặp, ghi vậy là sai luật.
- **Panel "Nhật ký ván"** (Table/Guide desktop + dòng "lưu trong Nhật
  ký" ở Nope/Future): bỏ panel Diễn biến/Nhật ký ở mọi game
  (2026-11-29). Sự kiện đọc bằng hiệu ứng: lá đánh ra pop giữa màn,
  nổ = chớp đỏ + rung + tên người nổ, cướp cặp = banner ngắn ai cướp
  lá gì của ai, NOPE trúng = vòng sóng đỏ + lá bị chặn xám rung.
- **Banner chữ giữa ván** ("Mít đánh Tấn công vào bạn… Đã hiểu", hộp
  chi tiết "Bỏ lượt — Kết thúc lượt…", "Lượt của bạn" + đồng hồ 24s khi
  timer tắt): hiệu ứng thay chữ — chấm vàng thở + mũi tên, bàn/thẻ
  viền vàng, pill nợ bốc ×N trên chồng bài; đồng hồ chỉ hiện khi lobby
  bật giới hạn 30s (mặc định TẮT, thiết kế vẽ 24s là UI giả ở mặc định).
- **Sheet Nope + nút "KHÔNG!" + "Để nó qua"**: chốt v58.1 — đường đếm
  3px + lá NOPE sáng trên tay, chạm để chặn; không nút bỏ qua (cửa sổ
  8s, mọi người qua/bot pass thì đóng sớm theo luật). Sheet che bàn và
  thêm 2 chạm đúng lúc cần nhanh.
- **"Đánh lá đã chọn" là đường đánh chính trong thiết kế**: giữ nút
  phụ cho chạm-chọn, nhưng đường chính là kéo lá lên ≥60px để đánh
  (chốt Hải Anh, ít chạm); lá Xin bài kéo lên mở chọn người.
- **Nút "Không có Gỡ bom — xem cảnh bị loại"**: UI giả/dựng cảnh —
  không có Gỡ bom thì nổ thật và cảnh loại tự chạy; có Gỡ bom thì chỉ
  một nút Gỡ bom.
- **Quạt bài/Results bị cắt đáy, Guide dài** trong chính ảnh thiết kế:
  không chép lỗi fit; live vừa một màn hình ở 4 viewport (dưới).

## Ghi chú luật / số liệu

- Thiết kế đúng: 2–5 người, toggle NOPE/số lá/30s khớp config live và
  mặc định BẬT/BẬT/TẮT; cửa sổ chặn 8s; nhét lại 5 vị trí
  trên cùng/lá 2/lá 3/giữa/đáy; chồng 17 lá · 3 mèo nổ · nguy cơ ~18%
  khớp công thức live (ek/deck). Guide thiết kế ghi "Mỗi người nhận 7
  lá và 1 Gỡ bom" (Nhật ký mẫu) — đọc thành 8 lá là sai; live chia 7
  gồm 1 Gỡ bom, tutorial ghi đúng.
- Không UI giả: Thêm bot/Bỏ bot, cướp cặp mèo, thách NOPE chồng nhau,
  chia sẻ kết quả đều có engine thật. Bài đối thủ không lộ trong DOM
  (chỉ tên + số lá; probe kiểm).
- Không sửa `games/meo-no/logic.ts`: không thấy lỗi luật thật.

## Verify 2026-12-18 (đợt 5)

- `tsc -b` (client) sạch, `npm run build` pass (3 lần build trong đợt,
  lần cuối sau sửa results 800×600).
- Logic 40/40, bots 15/15, hostEngine 5/5 (esbuild logic/bots/
  hostEngine rồi node tests, xoá .mjs sinh ra sau khi chạy).
- Probe Chromium thật `~/workspace/ct-harness/check/batch5-meo-probe.mjs
  full` (serve `client/dist` 4173, broker aedes local cổng 9061):
  **41/41 PASS** ở lần chạy cuối.
  - Fit 4 viewport (390×844, 1440×900, 800×600, 1152×720) cho landing,
    lobby 5 người, bàn 5 người, kết quả 5 người, bàn tay 16 lá — đo
    đáy container + phần tử sâu nhất (trừ overlay fixed/confetti) +
    không tràn ngang. Trước sửa: landing 800×600 = 657, bàn = 623,
    kết quả = 623; sau sửa lần lượt 560 / 566 / 593.
  - Tay 16 lá tạo hợp lệ: phòng 2 người (mình + 1 bot), chỉ bốc bài
    tích lá, chặn NOPE khi bot đánh, gỡ bom nhét đáy; đạt đúng 16 lá,
    dải chạm nhỏ nhất 21px, fit cả 4 viewport.
  - Kéo lá lên ≥60px bằng chuột thật từ dải lá lộ ra: lá rời tay
    (7→6). Cửa sổ NOPE thật: đường đếm xuất hiện, chạm lá NOPE sáng
    viền chặn thành công (tay −1 lá); cửa sổ dài nhất quan sát 13,0s
    là chuỗi NOPE chồng nhau (mỗi NOPE reset 8s), không phải 1 cửa sổ.
  - Ván solo mình + 4 bot trọn vẹn tới kết quả (người sống sót được
    nêu tên); qua các lần chạy probe đã thấy thật: Xem trước 3 lá,
    bốc mèo nổ + Gỡ bom, nhét lại, Xin bài (phải đưa lá), cướp cặp mèo.
  - Không lộ bài đối thủ trong DOM (thẻ đối thủ chỉ tên + số lá; chỉ
    bài của mình có trong DOM), không Diễn biến/Nhật ký ở bàn/kết
    quả/guide, tên NOPE đúng và không còn "Không!" ở landing/lobby/
    bàn/guide, mèo thường chỉ ghi tên, chia 7 lá gồm đúng 1 Gỡ bom,
    toggle lobby đúng mặc định BẬT/BẬT/TẮT.
- Ảnh live đã xem bằng mắt cạnh thiết kế: Home/Lobby/Table/Guide/
  Nope/Explode/Insert/Future/Results/Table16 (phone) + Home/Lobby/
  Table/Results/Table16 (desktop) trong `batch5-shots/live/`.
- Chưa kiểm chứng: broker công cộng/máy thật của Hải Anh; voice;
  màn mời qua link `?room=` (InviteJoinPanel dùng chung, không đổi);
  favor/pair không xuất hiện trong lần chạy probe cuối (đã thấy ở lần
  chạy trước cùng build gần nhất + logic/bots test phủ).
