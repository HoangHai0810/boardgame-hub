# Wavelength — đối chiếu thiết kế p1 (WL-* + Desktop-WL-*) với live, 2026-12-18 (đợt 6)

Ảnh thiết kế: `batch6-shots/design/` (14 màn phone + 14 màn desktop).
Ảnh live sau sửa: `batch6-shots/live/` hậu tố `-new`.
Luật giữ nguyên `games/wavelength/logic.ts` (không sửa, không thấy lỗi
luật thật): **Teams 2 đội** (tổng 4–12 người), Psychic gợi ý, kim 0–100,
điểm tâm **4** / trong **3** / ngoài **2**, đội kia gọi tâm trái/phải so
với kim **+1** (trừ bullseye tâm 4), tới **10** trước thắng, đội đi sau
bắt đầu **1 điểm**, sudden death theo cặp lượt so tổng điểm cặp, ghi 4 mà
vẫn thua thì chơi tiếp (catch-up), Psychic im lặng (chat/mic khóa) từ khi
thấy tâm tới khi lật. **Co-op 2–3 người** (host bật được khi ≥4): tâm
**3 điểm + rút thẻ thưởng**, chồng 7 thẻ, thang kết quả chính thức
(16–18 thắng, 25+ "Nổ não"). **72 cặp phổ VI/EN**; bộ kiểm gợi ý chặn số
và từ cực phổ. Có bot (lobby "Thêm bot") — giữ; bot Psychic dùng ngân
hàng gợi ý có điểm, bot đoán từ gợi ý, không thấy tâm ngoài quyền ghế mình.
Live trước đợt này đã qua redesign 2026-12-02 theo chính bộ thiết kế này
nên bố cục phần lớn đã đúng; đợt này sửa các chỗ lệch đo được bằng probe
(tràn màn thấp/zoom ở home, lobby 4/12 người, psychic, guess, LR, bàn 12
người, co-op, kết quả co-op) + thêm nhãn "Lượt N" giữa thẻ phổ như thiết kế.

| Thành phần | Thiết kế | Live trước | Sửa / Giữ |
|---|---|---|---|
| Home phone/desktop | Kicker "ĐOÁN Ý ĐỒNG ĐỘI · 2–12 NGƯỜI", hero kim có nêm 2-3-4-3-2, tên + Tạo phòng mới + mã/Vào phòng, "Xem cách chơi và bảng điểm"; desktop 2 cột "Vào cuộc nào!" | Đã giống (+ nút Sảnh/âm thanh/Cách chơi/VI-EN mà thiết kế phone rút còn chevron + "?"); tràn 800×600 (731) và zoom phone (744/675) | Nén màn thấp ≤760px: hero nhỏ lại, ẩn phụ đề/dòng chân, tiêu đề nhỏ → vừa cả 5 viewport; giữ VI/EN + âm thanh (chức năng thật, thiết kế bỏ sót) |
| Lobby Teams | Mã phòng + Chép link, "+ Thêm bot", 2 cột đội Cam/Xanh, Cài đặt ván (Đối kháng/Hợp tác, 30/60/90/Tự do), dòng luật điểm, Bắt đầu ván; desktop hero trái + mã | Đã giống (+ Xáo đội, Đổi đội, bỏ bot/đuổi); 4 người tràn 800×600 (634), 12 người tràn 700/600 + 735/675 | Nén màn thấp: mã nhỏ, ẩn tiêu đề Cài đặt + dòng luật + dòng đếm khi đông, hàng người/nút gọn → vừa; giữ Xáo đội/Đổi đội (engine thật) |
| Lobby-Coop | Vẽ như Lobby Teams nhưng dòng luật co-op; vẫn hiện 2 cột đội + cảnh báo "Mỗi đội cần ít nhất 2 người" | Live đúng: bật Hợp tác thì danh sách một cột không chia đội, không cảnh báo đội | Giữ live; từ chối cột đội + cảnh báo sai ở màn co-op (dưới) |
| Psychic | Lượt + đồng hồ, thanh điểm 2 đội, thẻ phổ Chậm/Nhanh + "Lượt 5" giữa + "Bạn là Psychic!", kim mở nêm, nút ấn-giữ xem mục tiêu, ô gợi ý + gợi ý nhanh + Gửi gợi ý, hàng avatar | Đã giống, thiếu "Lượt N" giữa thẻ phổ; tràn màn thấp 741/600, 833/675, 762/720 | Thêm "Lượt N" giữa hai cực; nén màn thấp (kim nhỏ, nút ấn-giữ rút nhãn, chip gợi ý nhỏ) |
| Wait (chờ gợi ý) | Kim che "?", "Bơ đang nghĩ gợi ý…", thêm 2 dòng giải thích dưới kim | Một dòng chờ kèm avatar + chấm bob; kim che "?" | Giữ live (hiệu ứng thay chữ); từ chối 2 dòng giải thích thừa |
| Silent | Kim mở nêm cho Psychic, "Psychic im lặng, đội đang xoay kim…" | Đã giống + chat/mic khóa thật (sheet chat read-only kèm lý do) | Giữ; nén màn thấp cùng bàn chơi |
| Guess | Kim che "?", "Kéo kim tới vị trí đoán · Đã chốt 2/3", thanh trượt, Chốt kim; desktop rail NGƯỜI CHƠI + DIỄN BIẾN + Chat | Đã giống (kéo trực tiếp trên kim + thanh trượt), rail desktop NGƯỜI CHƠI + Chat, không Diễn biến; tràn 800×600 (692) | Nén màn thấp; từ chối panel DIỄN BIẾN desktop (dưới) |
| LR (trái/phải) | Kim che "?", "Mục tiêu ở phía nào của kim?", 2 nút xanh trơ "< Trái" / "Phải >", dòng đã chốt/đã đoán | Nút mini-dial pictogram "Tâm bên trái/phải" (chốt hướng 2026-12-03), dòng đã chốt/đã đoán; tràn 800×600 (690) | Giữ mini-dial tuyệt đối, từ chối nút Trái/Phải trơ (dưới); nén màn thấp |
| Reveal | Modal "MỞ MÀN CHE!", gợi ý, Chậm ↔ Nhanh, kim mở nêm, "+4" nhưng chữ "Gần tâm! Đội Cam ghi 3 điểm", verdict "Đội Xanh đoán đúng "Phải": +1", Tiếp tục | Modal như thiết kế + mũi tên vòng cung hổ phách kim→tâm + chấm tâm nhấp nháy viền trắng + núm kim nhỏ không che nêm; số điểm và chữ luôn khớp; Tiếp tục chỉ Psychic/host (engine) | Giữ live; từ chối số/chữ lệch nhau của thiết kế (dưới) |
| Results Teams | "CHIẾN THẮNG / ĐỘI CAM THẮNG! 10–8", TỪNG LƯỢT, Chơi ván tiếp / Về phòng chờ; desktop thêm hero kim | Đã giống + hàng avatar, recap có +1 trái/phải riêng, hero desktop | Giữ |
| Coop (bàn hợp tác) | Thanh "12 điểm cả nhóm / 7 thẻ còn lại", kim che, "Cả nhóm cùng xoay kim · Đã chốt 3/5", Chốt kim, 6 avatar | Thanh điểm/thẻ như thiết kế; co-op thật 2–3 người nên đã chốt tối đa 1/2 (Psychic không chốt) | Giữ live; từ chối 6 người + "3/5" (dưới); nén màn thấp |
| Reveal-Coop | Modal như Reveal, "+3 Trúng tâm! Thêm 1 thẻ", dòng "Trúng tâm: +1 thẻ!" lặp | Modal +3/trúng tâm + thẻ, không dòng lặp | Giữ live, bỏ dòng lặp |
| Results-Coop | "KẾT QUẢ HỢP TÁC 17 / Thắng rồi!", thang 13–15/16–18/19–21, TỪNG LƯỢT, 2 nút | Đã giống (thang 3 bậc quanh kết quả thật, bậc hiện tại sáng xanh) + hàng avatar; tràn 800×600 (804), zoom phone (800/675) | Nén màn thấp: điểm nhỏ, recap thấp hơn, 2 nút một hàng |
| Guide | 4 bước, Chấm điểm kèm kim mẫu, Thắng thua… (màn dài, cuộn) | Modal Cách chơi cùng nội dung + luật gợi ý + co-op, cuộn trong modal, đóng bằng nút | Giữ modal (mở từ mọi màn); nội dung cuộn trong modal như chính thiết kế |

## Từ chối thiết kế

- **Nút "< Trái" / "Phải >" trơ** (WL-LR + Desktop-WL-LR): chốt hướng
  2026-12-03 giữ nguyên tuyệt đối — nút mini-dial pictogram "Tâm bên
  trái"/"Tâm bên phải" (EN "Target left/right") với chấm tâm nằm đúng
  phía nút gọi, mũi tên vòng cung hổ phách từ kim tới tâm đích ở reveal,
  chấm tâm nhấp nháy viền trắng, núm kim nhỏ không che nêm, verdict gọi
  sai gọi tên phía đúng ("tâm ở bên Trái/Phải" + chevron chỉ phía).
  Ngữ nghĩa engine: `trueSide = target < dial ? 'left' : 'right'`.
- **"+4" kèm chữ "ghi 3 điểm"** (WL-Reveal phone; desktop vẽ +3): số và
  chữ trong thiết kế lệch nhau — live tính từ engine, luôn khớp
  (tâm 4 / trong 3 / ngoài 2).
- **Panel DIỄN BIẾN** ở mọi màn Desktop-WL-*: nhật ký ván — bỏ hẳn panel
  Diễn biến/nhật ký ở mọi game (2026-11-29). Rail desktop giữ NGƯỜI CHƠI
  + Chat; recap từng lượt chỉ ở màn Kết quả.
- **Co-op 6 người, "Đã chốt 3/5", rail chia 2 đội** (WL-Coop,
  Desktop-WL-Coop): co-op chính thức 2–3 người, một đội; live tự vào
  co-op khi 2–3 người, host bật được khi ≥4 nhưng vẫn một đội, không
  pha trái/phải.
- **Lobby-Coop vẫn chia cột đội + cảnh báo thiếu người mỗi đội**: khi đã
  bật Hợp tác thì không còn đội — live hiện một danh sách, bắt đầu được
  ngay từ 2 người.
- **2 dòng giải thích ở Wait** ("Bơ đang xem mục tiêu… Cả đội sẽ cùng
  xoay kim…"): chữ thừa, trạng thái đã đọc bằng kim che "?" + dòng chờ
  kèm chấm bob.
- **Dòng "Trúng tâm: +1 thẻ!" lặp** ở Reveal-Coop (đã có trong câu
  chính) và **nút Tiếp tục cho mọi người** ở Reveal: engine chỉ cho
  Psychic/host qua lượt (reveal tự qua sau 6 giây) — hiện nút cho người
  không bấm được là UI giả.
- **Home phone chỉ chevron + "?"**: live giữ nút Sảnh game, âm thanh,
  Cách chơi, VI/EN — chức năng thật của hub.

## Ghi chú luật / bí mật

- Không UI giả: Thêm bot/Bỏ bot/Đuổi, Xáo đội/Đổi đội, pill chế độ +
  thời gian pha, chép link, ấn-giữ xem tâm, gợi ý nhanh từ ngân hàng,
  kéo kim + thanh trượt, Chốt kim, gọi trái/phải, chat/voice đều có
  engine thật. Chat reaction dùng emoji của platform chat (không phải
  glyph UI của game); glyph trong game là SVG.
- Bí mật: tâm chỉ nằm trong privateState của Psychic; DOM của đội đoán
  và đội kia không có `data-target` trước khi lật (probe kiểm từng ghế);
  Psychic bị khóa chat (sheet read-only + lý do) và mic tự tắt tới khi
  lật; bot không nhận private snapshot.
- Lượt tới: Psychic viền vàng thở + mắt; người phải chốt/gọi có chấm
  vàng + mũi tên (TurnDot), xong tick xanh nảy; đội đang chơi viền
  sáng ở thanh điểm. Hiệu ứng chính ≤600ms (slide-up 300ms, award-pop
  550ms, kim chuyển 250ms).

## Verify 2026-12-18 (đợt 6)

- `tsc -b` (client) sạch; `npm run build` pass.
- Logic 35/35, bots 8/8, hostEngine 5/5 (esbuild logic plain, bots +
  hostEngine --bundle, node tests, xoá .mjs sinh ra sau khi chạy).
- Probe Chromium thật `~/workspace/ct-harness/check/batch6-wavelength-probe.mjs`
  (serve `client/dist` 4173 — server dựng lại đúng cwd dist sau restart,
  broker aedes local cổng 9069): **128/128 PASS** trên build cuối
  (trước sửa tràn: home 731/600, lobby 12 người 700/600, psychic
  741/600 + 833/675, guess/LR ~690/600, kết quả co-op 804/600).
  - Fit 5 viewport (390×844, 1440×900, 800×600, 312×675, 1152×720)
    cho home, guide (modal), lobby Teams 4 + 12 người, lobby co-op
    3 người, psychic, wait/silent, guess, LR, reveal, bàn 12 người
    giữa ván, co-op 3 người, reveal-coop, kết quả Teams + co-op —
    đo đáy phần tử sâu nhất (loại nội dung cuộn trong recap/guide/
    hàng reaction chat) + tràn ngang + scrollWidth trang.
  - **Kiểm hướng thật** (4 trang người thật 2v2, đọc tâm từ private
    state của Psychic): lượt 1 kim 0, tâm 19,4 (tâm bên phải kim),
    đội kia gọi Phải → verdict "đoán đúng "Phải": +1", mũi tên
    `data-side=right`; lượt 2 kim 66, tâm 40,9 (tâm bên trái kim),
    gọi Phải (sai) → verdict "đoán "Phải" — tâm ở bên Trái" +
    chevron trái, mũi tên `data-side=left`. Tâm ở reveal khớp tâm
    private của Psychic cả hai lượt.
  - Bí mật: DOM đội đoán + đội kia không có tâm trước khi lật (kiểm
    từng ghế ở clue/guess/LR); Psychic có banner im lặng + sheet chat
    read-only kèm lý do trong lúc đội xoay kim.
  - Ván trọn vẹn: co-op host + 2 bot tới kết quả (thang bậc sáng đúng),
    Teams solo host + 3 bot tới kết quả; lobby 12 người (host + 11 bot)
    vào bàn giữa ván vừa một màn hình.
  - Chưa kiểm chứng: voice/mic thật trên máy Hải Anh (chỉ kiểm khóa
    chat + trạng thái mute trong code/probe DOM), iPhone Safari thật,
    sudden death/catch-up ở trình duyệt (đã có logic test), host bật
    co-op khi ≥4 người ở trình duyệt (logic test có).
