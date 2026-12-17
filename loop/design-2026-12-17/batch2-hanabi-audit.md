# Hanabi — đối chiếu thiết kế p2 (HN-*/Desktop-HN-*) với live, 2026-12-17

Ảnh thiết kế: `batch2-shots/design/` (44 màn). Luật giữ nguyên `games/hanabi/logic.ts`
(co-op 2–5, bot, tay mình úp với chính mình, 8 token gợi ý, 3 cầu chì, vòng cuối,
thắng 25, nổ cầu chì = 0; không biến thể cầu vồng — thiết kế cũng không vẽ).

| Thành phần | Thiết kế | Live trước | Sửa |
|---|---|---|---|
| Lá bài | Ký hiệu hình góc trên-trái (▲Đỏ ★Vàng ◆Lá ●Dương ■Trắng) + chữ cái góc dưới-phải (Đ/V/L/D/T), số to giữa | Chỉ số + icon pháo nhỏ góc dưới | Thêm SVG hình + chữ cái theo màu (phân biệt không chỉ bằng màu) |
| Mặt sau tay mình | Sọc chéo, chip dấu gợi ý TO giữa lá (hình màu / số), "?" khi chưa biết, nhãn "Lá N", đầu đề "BÀI CỦA BẠN · bạn không được nhìn" | Icon pháo + chữ HANABI, dấu gợi ý tí hon ở góc | Chip dấu to giữa lá, nhãn Lá N, đầu đề như thiết kế; vẫn không lộ màu/số thật |
| Pháo hoa (stacks) | 5 lá to không panel, chữ cái dưới, ô trống nét đứt + chấm màu | Panel + lá nhỏ + tên màu đầy đủ | Lá to hơn, bỏ khung panel, ô trống chấm màu, chữ cái dưới |
| Token | Panel có nhãn "Token gợi ý 5/8" + chấm, "Cầu chì 2/3" chấm cam + ✕ đã mất; phải: Bộ bài/Chồng bỏ/Điểm dạng số | Chấm không nhãn, icon cầu chì, bộ bài/chồng bỏ icon+ số, điểm trong panel pháo | Nhãn + số như thiết kế, điểm chuyển vào panel token |
| Đầu ván | "Lượt 14" to, dưới "Tới lượt bạn", pill giờ viền vàng | "Tới lượt bạn" to, "Lượt 14" nhỏ | Đảo như thiết kế |
| Hàng người khác | Avatar+tên trái, bài phải; lượt = viền vàng sáng; gợi ý: "chạm để gợi ý" | Thêm dải avatar (strip) trùng lặp phía trên + hàng bài | Bỏ strip trùng; viền vàng thở + mũi tên + tick xanh ngay trên hàng; chip của mình ở đầu đề tay mình |
| Panel hành động | Tiêu đề + 1 dòng ngắn + 3 nút Gợi ý/Đánh/Bỏ (Đánh/Bỏ mờ tới khi chọn lá) | Chỉ hàng nút, Đánh/Bỏ hiện sau khi chọn | Panel như thiết kế, 3 nút luôn thấy |
| Chọn lá | "Đã chọn Lá 1 — Lá này bạn biết là Xanh dương, chưa rõ số." | Không chữ | Thêm dòng tóm tắt điều đã biết từ dấu gợi ý |
| Xác nhận Đánh/Bỏ | Màn riêng: hậu quả (sai mất cầu chì còn N / hồi token 5→6) + nút xác nhận/Hủy | Bấm là làm ngay | Thêm bước xác nhận như thiết kế (tránh mất cầu chì vì chạm nhầm) |
| Không bỏ được / Hết token | Panel giải thích ngắn + nút bị khóa vẫn hiện | Nút mờ + chữ đỏ nhỏ / im lặng | Panel trạng thái như thiết kế |
| Gợi ý | Chọn người (hàng sáng + "chạm để gợi ý") → chọn màu (hình+tên)/số → xem trước "Chỉ vào 2 lá: Lá 3 và Lá 4" + lá khớp sáng lên → nút "Gợi ý màu Xanh dương" | Chạm màu/số là gửi ngay, nút màu trơn | Hai bước có xem trước + sáng lá khớp + nút xác nhận ghi rõ |
| Chờ / Vòng cuối | "Mít đang nghĩ…", vòng cuối tiêu đề vàng "Vòng cuối — còn 3 lượt" | Chữ chờ trong panel + banner vòng cuối riêng | Gộp vào panel hành động, giữ banner vòng cuối |
| Sự kiện Ev-* | Overlay giữa màn: lá to + tiêu đề (GỢI Ý/ĐÁNH ĐÚNG/HOÀN THÀNH/ĐÁNH SAI/BỎ BÀI) + dòng phụ + nút Tiếp tục | Banner chữ 2,6s | Overlay như thiết kế nhưng TỰ tắt ~1,9s, chạm để tắt (không bắt bấm Tiếp tục mỗi sự kiện — ít chạm, hiệu ứng ≤600ms vào) |
| Kết quả | "18 / 25" to, hạng, dòng lý do, pháo cuối, THANG ĐIỂM 6 bậc bậc hiện tại sáng vàng, 2 nút | Cúp + "Cả bàn cùng thắng", danh sách người chơi, recap | Điểm /25 + lý do + thang điểm sáng bậc; bỏ danh sách người (điểm chung); recap giữ cột phải desktop / hộp cuộn trong phone |
| Cách chơi | Mục "5 màu — có ký hiệu riêng" từng màu hình+chữ+số lượng, rồi Mỗi lượt 1-2-3 | Chỉ các bước + thang điểm + mẹo | Thêm mục 5 màu ký hiệu |
| Trang chủ | Phụ đề ngắn "Bạn không thấy bài của mình. Cùng gợi ý để dựng đủ 5 pháo hoa!", 5 lá hero, chân "2–5 người · ~25 phút · Pháo hoa hợp tác" | Phụ đề dài, badge "25 · Huyền thoại!" | Phụ đề ngắn như thiết kế, bỏ badge, lá hero to hơn |
| Phòng chờ | "NGƯỜI CHƠI · 4/5", + Thêm bot viền vàng, thông tin ván dưới nút Bắt đầu | Gần giống, thêm dòng mẹo solo | Bỏ dòng mẹo, tiêu đề đếm như thiết kế |
| Desktop | Cột phải: tay mình + panel hành động + "VỪA XONG" (nhật ký) | Cột phải: người chơi + chat | Giữ chat/người chơi (tính năng thật); TỪ CHỐI panel VỪA XONG = Diễn biến (nguyên tắc Hải Anh); bài to hơn trên lg |

## Từ chối thiết kế
- Panel "VỪA XONG" desktop + "TỪNG LƯỢT GẦN ĐÂY" trong ván: panel Diễn biến — cấm. (Recap ở màn kết quả giữ, đó không phải panel trong ván.)
- Nút "Tiếp tục" bắt buộc ở Ev-*: thay bằng tự tắt + chạm tắt.
- Chữ hướng dẫn dài giữa ván: chỉ giữ 1 dòng ngắn trong panel hành động như thiết kế; luật đầy đủ sau "Cách chơi".
- Không có tính năng giả: thiết kế không vẽ cầu vồng/multicolor, khớp engine.

## Ghi chú luật
- Thiết kế HN-Turn vẽ 4 hàng người khác + tay mình = bàn 5 người, đúng luật (tay mình úp). Không sao chép số sai nào: token 5/8, cầu chì 2/3, điểm 10 = tổng stack 3+2+1+0+4 ✓.

## Verify (2026-12-17)
- `tsc -b` sạch, `npm run build` pass.
- Suite: 53/53 xanh (hanabi logic 31 + bots 9; mqtt.transport chạy đúng header riêng, 14 checks). File .mjs sinh ra đã xóa hết.
- Probe Chromium thật (aedes local, dist 4173 đúng bundle): 19/20 — ván solo 5 người trọn tới kết quả + ván nổ cầu chì 0 điểm; fit phone/laptop/800×600/zoom125-equiv đều một màn; DOM tay mình không lộ màu/số. Điểm trừ duy nhất: driver không gặp lá biết-chắc-đánh-được trong ván đó (played=0, vẫn thắng bằng bỏ/gợi ý) — đường Đánh đã chụp ở Play-Confirm + Ev-Misplay ván 2.
- Ảnh live `batch2-shots/live/HN-*-new.png` (19 màn phone + 3 desktop). Chưa chụp được thật: Ev-Complete, Results-Win (không dựng giả); Turn-Select chụp chung trạng thái Discard-Full đầu ván (8 token).
