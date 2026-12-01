# Ghi chú render — Màn laptop mới Uno: Chọn màu (Desktop-Uno-Color.dc.html)

## File thiết kế
- `loop/design-project/Desktop-Uno-Color.dc.html` — canvas cố định **1280×860** (xem `$preview: 1280×860` trong file).
- File phone đối chiếu: `loop/design-project/Uno-Color-ot0n.dc.html` — canvas **390×844**.
- Render: `ct-harness/check/render-uno-color-design.mjs`, playwright-core + chromium-1254, viewport laptop 1280×800 / phone 390×844.

## Nội dung màn laptop (theo ảnh 01-color-laptop.png)
- Bố cục 2 pane: trái (flex) nền xanh navy + phải 520px nền `#15122B`.
- Pane trái: link "Sảnh game" (về Hub) góc trên-trái; hero giữa: "ĐA SẮC / Chọn màu tiếp theo / Lá đa sắc cho bạn quyền đổi màu cho cả bàn."; quạt 5 lá úp ngửa ở đáy: 5 xanh dương, 9 xanh lá, 7 đỏ, +2 vàng, +4 đen (đa sắc).
- Pane phải: "BẠN VỪA ĐÁNH LÁ ĐA SẮC" / "Chọn màu tiếp theo" (h1 40px) / "Lá +4: người kế tiếp bốc 4 lá và mất lượt. Bạn chọn màu cho lượt sau; màn này ở lại đến khi bạn chọn." / vòng xoay 4 màu 120px (trang trí, quay 8s) / sheet kem đáy: lưới 2×2 nút màu (Đỏ, Vàng, Xanh lá, Xanh dương — mỗi nút 112px, oval trắng + tên màu) / dòng gợi ý: "Bạn còn 6 lá. Bơ chỉ còn 1 lá — nên chọn màu Bơ khó đánh."

## Số liệu fit (đo bằng script)
- Laptop 1280×800: `documentElement.scrollHeight = 860` — canvas cao hơn viewport **60px** → tràn. Trong ảnh chụp: quạt bài đáy bị cắt ngang thân lá; sheet kem bị cắt — dòng gợi ý "Bạn còn 6 lá…" KHÔNG thấy trong ảnh 1280×800 (nằm dưới fold). `scrollWidth = 1280` (không tràn ngang).
- Phone 390×844 (thiết kế): `scrollHeight = 844` — vừa khít, toàn bộ nội dung thấy được, kể cả dòng gợi ý.

## Đối chiếu nhanh với live (xem chi tiết trong loop/uno-laptop-audit.md)
- Live cũng là overlay toàn màn hình che bàn khi chọn màu (fixed inset-0, nền `#15122B` đặc) — thiết kế không tạo ra regression "che bàn"; cả hai đều che bàn ở bước này.
- Live: 1 cột giữa, bánh xe 288px LÀ nút bấm (4 quadrant = 4 nút màu), tiêu đề + gợi ý ngắn "Mẹo: chọn màu bạn đang có nhiều lá nhất.", note +4 ngắn "+4: người kế tiếp bốc 4 lá và mất lượt, bạn chọn màu."
- Thiết kế tách bánh xe thành đồ trang trí 120px + 4 nút chữ nhật riêng; thêm 2 đoạn diễn giải luật; thêm dòng gợi ý chiến thuật theo tên đối thủ ("Bơ").

## Số liệu live (probe 2026-12-01, bundle index-DBRaEWyn.js, dist :4173)
- Script: `ct-harness/check/probe-uno-live-color.mjs` — 2 người (An laptop 1280×800 + Bình phone 390×844, broker aedes riêng cổng 9027), chơi 582 lượt, bắt được màn chọn màu ở cả 2 viewport trong cùng 1 ván (cả 2 lần đều là Wild Draw 4).
- Live laptop (`02-live-color-laptop.png`): overlay text "BẠN VỪA ĐÁNH LÁ ĐA SẮC | Chọn màu tiếp theo | +4: người kế tiếp bốc 4 lá và mất lượt, bạn chọn màu. | Đỏ | Vàng | Xanh lá | Xanh dương | Mẹo: chọn màu bạn đang có nhiều lá nhất." — hint bottom **632/800**, wheel 288×288 bottom 588, 4 nút 140×140px, `scrollW = 1280` → vừa, thừa 168px.
- Live phone (`03-live-color-phone.png`): cùng nội dung — hint bottom **654/844**, wheel bottom 610, `scrollW = 390` → vừa, thừa 190px.
- Ảnh prompt +4/thách thức (`04-live-draw4-prompt-laptop.png`) KHÔNG chụp được: probe 1 thoát ngay khi đủ 2 ảnh; probe 2 (`probe-uno-draw4-prompt.mjs`, cổng 9028, 54 pass/5 phút) không có lá +4 nào được đánh. Đã verify prompt thách thức bằng code (`GameApp.tsx:1224-1231`, `logic.ts: challengeWild4/takeDraw4`, `i18n.ts:35-38`); xem audit mục "Chưa verify".
- Màu sắc khớp tuyệt đối: thiết kế dùng #C23B32 / #F5B02E / #0E7C6B / #2B63D1 = đúng `FLAT_COLORS` của live; tên màu + thứ tự 2×2 giống hệt.
