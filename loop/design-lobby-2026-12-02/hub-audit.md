# Audit Sảnh/Platform — thiết kế lại 2026-12-02 (coordinator hub)

Board thuộc phạm vi: Hub-Home-fon2, Desktop-Hub-w99t, Avatar-Pick, Desktop-Avatar-Pick,
Join-Invite, Desktop-Join-Invite, Join-Invite-Error.
Ảnh render thiết kế + live + bản sửa: `renders-hub/` (design-*, live-*, v2-*).
Probe: `~/workspace/ct-harness/check/verify-platform-hub.mjs` — 15/15 PASS trên build cuối
`index-BU3uzKaZ.js` (tsc sạch, build pass, logic wavelength 34 + cheese-thief 32 PASS).
Chưa deploy — parent deploy.

## Sảnh (Hub.tsx + i18n.ts + art)

| # | Khác biệt thiết kế ↔ live | Phân loại | Xử lý |
|---|---|---|---|
| H1 | Sảnh phone live tràn màn hình với 11 game (hàng 6 bị cắt, Wavelength dưới nếp gấp) | (a) lỗi thật | Banner phone 64→48px (30px khi viewport cao ≤700), tên game 1 dòng truncate, bỏ min-h 2 dòng. Đo: 390×844 deepest 761/844; 312×675 (zoom 125%) 653/675 |
| H2 | Sảnh laptop ở zoom 125% (1024×640) tràn | (a) lỗi thật | Khi cao ≤700px: banner 88→56px, ẩn dòng mô tả. Đo: 536/640 |
| H3 | Hero "Chọn game nào?" + eyebrow + subtitle (thiết kế có, live không) | (c) nguyên tắc thắng (lệnh v58: quá nhiều chữ ở đầu trang) | Không chép |
| H4 | Pill "ĐANG CHƠI ĐƯỢC"/"ĐANG MỞ" trên mọi thẻ | (c) lệnh 2026-11-28: nhãn lặp giống hệt là nhiễu | Không chép |
| H5 | Nút "Chơi ngay" từng thẻ (phone) + thẻ ngang rộng | (c) lệnh v58 (cả thẻ là vùng bấm; layout đó đo 2427px) | Không chép |
| H6 | Chip "Có voice" chỉ ở Chuột Phô Mai + Ma Sói | (b) thiết kế sai (voice là của platform, chip 2/11 gây hiểu lầm) | Không chép |
| H7 | Footer "Game mới sẽ xuất hiện ở đây." | (c) chữ thừa; live có cơ chế thẻ Sắp có khi cần | Không chép |
| H8 | Love Letter thiết kế ghi "16 lá bài", "2–4 người" | (b) sai dữ liệu (live = bản 2019, 21 lá, 2–6 người) | Giữ số live |
| H9 | Phút chơi thiết kế tự mâu thuẫn (Chuột Phô Mai ~20 phone / 10 laptop; Ma Sói ~30 / 20) | (b) | Live đã khớp bản laptop của thiết kế (10 / 20) |
| H10 | Gián Điệp live ghi 60 phút, thiết kế ~10 | (a) số live phóng đại (10 = 1 vòng; phiên 5 vòng thực chơi ~30) | Đổi live 60→30 phút |
| H11 | Mô tả Gián Điệp live mơ hồ ("biết mình đang ở đâu") | (a) copy yếu | Nhận câu thiết kế: "Cả nhóm biết địa điểm, trừ một người. Hỏi khéo để lộ gián điệp." EN tương ứng |
| H12 | Tag The Resistance bị cắt dấu … trên thẻ laptop (VI+EN) | (a) lỗi thật | Rút ngắn tagWide VI/EN; kiểm tự động scrollHeight≤clientHeight = 0 thẻ bị cắt cả 2 ngôn ngữ |
| H13 | Tag EN Love Letter sai nghĩa ("guess right to win") | (a) | Sửa: "Guess right to knock them out."; rút ngắn wlTagWide/spyTagWide EN cho vừa 2 dòng |
| H14 | Art Coup trên sảnh là 2 lá bài tối, vương miện bị crop mất (object-cover cắt dải giữa) | (a) lỗi thật | Vẽ lại `public/art/hub-coup.svg`: vương miện vàng + chồng xu, nền tia tím, chủ thể giữa khung |
| H15 | Art các game còn lại (chuột/sói/uno/mèo/gián điệp/thư/sushi/saboteur/resistance/wavelength) | — | Live đã tương đương thiết kế, giữ nguyên |
| H16 | Tiêu đề sảnh thiết kế phone xuống 2 dòng | (c) bài học v57 (toggle VI/EN bị đẩy khỏi màn hình) | Giữ 1 dòng; chữ nhỏ hơn dưới 400px + ẩn logo dưới 360px để zoom 125% không cắt chữ |
| H17 | Chuỗi hubKicker/hubTitle/hubSub trong i18n không còn dùng | — | Giữ (xoá là churn vô ích); hero vẫn tắt theo lệnh v58 |

## Chọn avatar (AvatarPicker.tsx)

| # | Khác biệt | Phân loại | Xử lý |
|---|---|---|---|
| A1 | Picker phone cuộn (hàng nhân vật 3 bị cắt); thiết kế cũng tràn 936px | (a) lỗi thật + (b) thiết kế tràn | Nén: preview 116px (76 khi cao ≤700), vòng tròn 60px (44), ẩn hint khi màn thấp, header không wrap. Đo overlay: 844/844 và 675/675 không cuộn |
| A2 | Thẻ nhân vật live có nền thẻ; thiết kế vòng tròn trần + tên dưới | (a) theo thiết kế mới | Đổi sang vòng tròn trần; chọn = vòng vàng + tên vàng |
| A3 | Preview không phản ứng khi đổi nhân vật | (a) cơ hội hiệu ứng | Preview re-pop (anim-pop, tôn trọng reduced-motion) mỗi lần đổi |
| A4 | Swatch màu nền thiết kế không có vòng chọn | — | Giữ vòng + scale của live (trạng thái rõ hơn) |
| A5 | Tên tối đa: thiết kế đếm /12, platform dùng 20 ở mọi landing + picker | (b) số thiết kế không khớp platform | Giữ 20 (hằng số NAME_MAX dùng chung) |
| A6 | Art nhân vật thiết kế phẳng; live dùng webp dùng chung toàn game | — | Giữ art live (tài sản dùng chung mọi màn) |

## Vào phòng qua link mời (Join-Invite)

Live tương ứng nằm trong landing của từng GameApp (không thuộc phạm vi sửa của coordinator này).

| # | Khác biệt | Phân loại | Xử lý |
|---|---|---|---|
| J1 | Chuột Phô Mai đã khớp thiết kế (eyebrow BẠN ĐƯỢC MỜI, pill mã phòng, trạng thái lỗi đỏ, nút "Vào phòng K7QX2", link tạo phòng mới) | — | Không cần sửa; là mẫu chuẩn |
| J2 | Wavelength (và các game chưa qua đợt landing v57) dùng landing chung: không eyebrow mời, mã phòng còn sửa được, gợi ý chữ thay trạng thái lỗi | (a) lệch chuẩn — thuộc coordinator từng game | Đã tạo component dùng chung `InviteJoinPanel` trong `platform/ui.tsx` để các coordinator gắn vào landing của game mình |
| J3 | Thiết kế hiện tên chủ phòng ("Hải đang đợi bạn") + chồng avatar người trong phòng (+2) | (b) UI giả: client không biết ai trong phòng trước khi vào (transport không có presence peek) | Không chép; panel dùng câu trung tính "Bạn được mời vào phòng này. Nhập tên là vào luôn." |
| J4 | Đếm ký tự tên 3/12 | (b) như A5 | Panel đếm /20 (NAME_MAX) |
| J5 | Trạng thái lỗi khi chưa nhập tên | (a) | Panel: trung tính tới lần bấm đầu tiên, sau đó viền đỏ + dòng lỗi (icon SVG) + nút mờ + focus ô tên; Enter = bấm vào phòng |
| J6 | Footer "Bạn mở link mời nên mã phòng đã được điền sẵn." | (c) chữ giải thích; pill mã phòng đã tự nói | Panel không có footer này; slot `footer` để game tự thêm furniture của mình (số người/phút, Cách chơi) |

`InviteJoinPanel` đã verify bằng mắt qua mount preview tạm (phone + laptop, trạng thái
thường/lỗi/đã nhập tên: `v2-invite-*.png`), mount tạm đã gỡ, build cuối không còn mã preview.
Component chưa được GameApp nào import nên bị tree-shake khỏi bundle — sẵn sàng trong source.

## PlatformApp

| # | Khác biệt | Phân loại | Xử lý |
|---|---|---|---|
| P1 | `useDocumentTitle` thiếu the-resistance + wavelength → tab title rơi về tiêu đề sảnh | (a) lỗi thật | Thêm 2 game vào map |

## Chưa kiểm chứng được

- Mic/voice + broker công cộng: sandbox không chạm được (chỉ aedes local); Hải Anh đã xác nhận
  "Mic thì ok rồi" 2026-12-02 trên máy thật — ngoài phạm vi đợt này.
- InviteJoinPanel chưa chạy trong landing thật của game nào (chờ coordinator từng game gắn);
  hành vi vào phòng thật (joinRoom) không đổi vì không đụng GameApp/transport.
- Zoom 125% kiểm bằng viewport CSS tương đương (312×675, 1024×640) trong Chromium headless,
  chưa kiểm trên Safari iPhone thật.
