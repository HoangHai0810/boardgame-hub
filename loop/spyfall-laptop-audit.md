# Audit màn laptop Gián Điệp (Spyfall) — thiết kế vs live

- Ngày audit: 2026-12-01
- Phạm vi: màn Hỏi đáp laptop 1280×800, cả 2 góc (người thường / gián điệp). Không sửa code, không build, không deploy.
- Thiết kế: `loop/design-spyfall-laptop/design-spyround-laptop.png`, `design-round-laptop.png`, `NOTES.md`
- Live: bundle local `client/dist` (serve `python3 -m http.server 4173` trong `client/dist`), probe `ct-harness/check/spyfall-laptop-audit-probe.mjs` (broker aedes riêng từng phiên, 5 người laptop Mít/Bơ/Na/Sóc/Hải + 4 người phone)
- Ảnh live: `loop/design-spyfall-laptop/live-round-laptop.png` (người thường — Hải), `live-spyround-laptop.png` (gián điệp — Sóc), `live-round-phone.png`
- Số liệu live: `loop/design-spyfall-laptop/audit-probe.json`, text dump `live-round-laptop.txt`, `live-spyround-laptop.txt`
- Luật đối chiếu: Spyfall chuẩn — 12 địa điểm chính thức, vòng 3/5/7 (mặc định 5), timer 6/8/12 phút (mặc định 8)

## Kết luận trước

**Không nên làm theo màn SpyRound thiết kế.** Màn này tràn viewport (scrollHeight 860 > 800, 2 nút cuối gần như không thấy) — vi phạm quy tắc "vừa 1 màn hình" của PO — và dùng 3 địa điểm sai luật (Tàu ngầm, Ngân hàng, Trạm vũ trụ). Màn Round thiết kế thì gần như đã là live hiện tại (full-width + cột phụ phải). **Giữ layout live đang vừa màn hình (inner bottom 645/800, thừa ~155px) và chỉ sửa lỗi thật**: duy nhất lỗi thật là 3 địa điểm sai trong file thiết kế — mà live đã đúng, nên thực chất không có gì phải sửa ở live cho màn này. Mọi khác biệt còn lại đều là live tốt hơn hoặc tương đương thiết kế.

Tổng mismatch: **16** — Cao 3 · Trung 7 · Thấp 6. Ngoài ra 6 điểm KHỚP (không tính là mismatch).

## (a) Bảng 12 địa điểm: thiết kế vs live

12 địa điểm chính thức live (`games/gian-diep/logic.ts`, `LOCATIONS`): Bãi biển, Bệnh viện, Trường học, Nhà hàng, Sân bay, **Ga tàu**, **Rạp chiếu phim**, Công viên, Siêu thị, Khách sạn, **Văn phòng**, **Phòng tập gym**.

| # | Thiết kế (cả 2 màn) | Live | Kết quả |
|---|---|---|---|
| 1 | Nhà hàng (tô vàng ở SpyRound) | Nhà hàng | ✅ Khớp — live gián điệp chọn đoán cũng tô vàng |
| 2 | Sân bay | Sân bay | ✅ Khớp |
| 3 | **Tàu ngầm** | — (không có) | ❌ **Sai — không thuộc 12 chính thức** |
| 4 | Bệnh viện (gạch đỏ cả 2 màn) | Bệnh viện | ✅ Khớp |
| 5 | Trường học | Trường học | ✅ Khớp |
| 6 | Rạp phim | Rạp chiếu phim (ô hiển thị rút gọn "Rạp phim") | ✅ Khớp — live dùng đúng tên rút gọn này trên ô |
| 7 | Siêu thị (gạch đỏ cả 2 màn) | Siêu thị | ✅ Khớp |
| 8 | Công viên | Công viên | ✅ Khớp |
| 9 | **Ngân hàng** (gạch đỏ cả 2 màn) | — (không có) | ❌ **Sai — không thuộc 12 chính thức** |
| 10 | Bãi biển | Bãi biển | ✅ Khớp |
| 11 | Khách sạn (chỉ gạch ở SpyRound) | Khách sạn | ✅ Khớp |
| 12 | **Trạm vũ trụ** | — (không có) | ❌ **Sai — không thuộc 12 chính thức** |
| — | — (thiết kế không có) | **Ga tàu** | ❌ **Thiết kế thiếu** |
| — | — (thiết kế không có) | **Văn phòng** | ❌ **Thiết kế thiếu** |
| — | — (thiết kế không có) | **Phòng tập gym** (ô hiển thị "Phòng gym") | ❌ **Thiết kế thiếu** |

Kết luận bảng: thiết kế sai 3/12 địa điểm (Tàu ngầm, Ngân hàng, Trạm vũ trụ — đúng 3 địa điểm mà task đã cảnh báo là sai trong file thiết kế cũ) và thiếu 3 địa điểm chính thức (Ga tàu, Văn phòng, Phòng tập gym). Live đúng đủ 12. **Quyết định: giữ live, không áp dụng lưới địa điểm của thiết kế.** (Bằng chứng phụ: trong probe, thao tác gạch ô "Ngân hàng" trên live thất bại vì ô này không tồn tại.)

## (b) Từng mismatch (mức độ + quyết định)

### Mức CAO (3)

| # | Mismatch | Thiết kế | Live (đo được) | Quyết định |
|---|---|---|---|---|
| C1 | 3 địa điểm sai + 3 địa điểm thiếu (bảng trên) | Tàu ngầm / Ngân hàng / Trạm vũ trụ; thiếu Ga tàu, Văn phòng, Phòng tập gym | Đủ 12 chính thức | **Giữ live.** Thiết kế sai luật, không áp dụng. |
| C2 | **SpyRound tràn viewport** | scrollHeight 860 > 800; 2 nút "Tố cáo" + "Đoán địa điểm" ở y790–844, chỉ lộ ~10px mép trên | Cả 2 góc vừa màn hình: scrollHeight 800, inner container bottom 645/800 (thừa ~155px); nút Tố cáo bottom 395–398, ô cuối lưới 580–605 | **Giữ live.** Vi phạm quy tắc "vừa 1 màn hình" của PO; không thu layout live theo thiết kế. |
| C3 | Layout SpyRound chia đôi lãng phí | Panel trái ~640px chỉ có nhãn + tiêu đề + 1 dòng mô tả, còn lại trống lớn; cột nội dung ~640px | Không có panel trái; full-width: cột chính + aside phải 340px (Thẻ của bạn + Câu hỏi gần đây + Chat) | **Giữ live.** Panel trái là chữ trang trí, live dùng diện tích cho nội dung chơi thật. |

### Mức TRUNG (7)

| # | Mismatch | Thiết kế | Live (đo được) | Quyết định |
|---|---|---|---|---|
| T1 | Banner vai trò gián điệp | Banner teal to: "Bạn là Gián điệp / Gạch bớt địa điểm theo suy đoán" + icon mắt | Thanh secret bar "BẠN LÀ GIÁN ĐIỆP" (vàng) + thẻ aside "Thẻ của bạn / BẠN LÀ GIÁN ĐIỆP" có art gián điệp + dòng hint ngắn "Đoán địa điểm" trên lưới | **Giữ live.** Đủ nhận diện vai, ít chữ hơn — đúng ranh giới PO "bớt chữ, hiệu ứng thay diễn giải". Không thêm dòng phụ "Gạch bớt…". |
| T2 | Banner lượt hỏi | Banner vàng to: "Mít hỏi Bơ. Bơ trả lời xong thì được hỏi người kế tiếp." (câu giải thích) | Thanh last-ask "Mít hỏi Bơ: 'Bạn thường làm gì ở đây?'" kèm avatar + cung nối teal; không có câu giải thích | **Giữ live.** Live cho thấy câu hỏi thật thay vì giải thích luật bằng chữ. |
| T3 | Trạng thái đang hỏi / được hỏi | Nhãn chữ "ĐANG HỎI" (Mít), "ĐANG ĐƯỢC HỎI" (Bơ, ô nền vàng) | Không có nhãn chữ: TurnDot vàng trên ô người hỏi + mũi tên teal trên ô người được hỏi + cung nối (v60, hiệu ứng thay chữ) | **Giữ live.** Đúng mindset PO đã chốt. |
| T4 | Hàng người chơi ở góc gián điệp | SpyRound **không có** hàng 5 người chơi | Có đủ 5 ô cả 2 góc (Mít/Bơ/Na/Sóc/Hải + điểm), giống hệt góc thường | **Giữ live.** Làm theo thiết kế sẽ làm gián điệp mù lượt hỏi — thụt lùi. |
| T5 | "Thẻ của bạn" + "Câu hỏi gần đây" ở góc gián điệp | SpyRound **không có** cả hai | Có cả hai ở cả 2 góc (aside phải): thẻ vai + 3 câu gần đây | **Giữ live.** Live đầy đủ hơn thiết kế. |
| T6 | Link đích không nhất quán trong thiết kế | Quay về: SpyRound "‹ Sảnh game" → Hub, Round chỉ icon → Lobby. Tố cáo: SpyRound → SP-Vote (mobile), Round → Desktop-SP-Results | Cả 2 góc đều "← Sảnh game" (về Hub); Tố cáo mở picker trong game → vote kín → hết vòng (1 flow duy nhất, đã verify ở `verify-gian-diep.mjs`) | **Giữ live.** Thiết kế tự mâu thuẫn nhau; live nhất quán. |
| T7 | Nút "Tố cáo" ở góc gián điệp | Nút nền tối "Tố cáo" | Nút outline "Tố cáo" + nút cam "Đoán địa điểm" (cùng hàng) | **Giữ live.** Chỉ khác style; chức năng đủ. |

### Mức THẤP (6)

| # | Mismatch | Thiết kế | Live | Quyết định |
|---|---|---|---|---|
| L1 | Lưới địa điểm | SpyRound 3×4 (ô 157×68); Round 4×3 (ô 208×56) | 4×3 cả 2 góc | **Giữ live.** Gọn hơn, vừa màn hình. |
| L2 | Số ô gạch đỏ | SpyRound 4 ô, Round 3 ô (Khách sạn lệch nhau) | Gạch là ghi chú riêng từng người (probe gạch 2 ô Bệnh viện/Siêu thị; ô nào cũng gạch được) | **Không phải mismatch thật** — trạng thái mẫu, không làm gì. |
| L3 | Timer + chữ vòng | Timer vòng 05:42; "Ván 2/5 · 5 người chơi" | Timer vòng 7:52 (vòng 8 phút, mới bắt đầu) + pill đếm lượt hỏi 25s; "Vòng 1/5" | **Giữ live.** Số là trạng thái mẫu; pill 25s là tính năng live có sẵn, giữ. Chỉ lưu ý chữ "Ván" (thiết kế) vs "Vòng" (live) — không cần đổi. |
| L4 | Điểm số dưới tên | Không có | "0 điểm" dưới mỗi tên người chơi | **Giữ live.** Thông tin điểm có sẵn, không hại. |
| L5 | Chat | Không có | Aside phải có panel Chat (kèm reaction) | **Giữ live.** Chức năng có sẵn, thiết kế không vẽ tới. |
| L6 | Ô tô vàng "Nhà hàng" | SpyRound tô vàng | Gián điệp chọn đoán → ô vàng; người thường không có | **Khớp** — ghi nhận, không làm gì. |

### Điểm KHỚP (không phải mismatch)

- Nút **"Đoán địa điểm" live CÓ** (chỉ gián điệp, nút cam, `guess-btn`) — đúng đặc quyền gián điệp trong thiết kế.
- Nút **"Tố cáo" live CÓ** cả 2 góc: người thường nút đỏ full-width "Tố cáo một người", gián điệp nút outline "Tố cáo".
- **"Câu hỏi gần đây" live CÓ** (aside, 3 câu gần nhất) — khớp màn Round thiết kế.
- **"Thẻ của bạn" live CÓ** cả 2 góc (người thường: địa điểm + vai, vd "Phòng tập gym · Vai của bạn: Bảo vệ"; gián điệp: art + "BẠN LÀ GIÁN ĐIỆP"). Thiết kế Round có tranh lồng bàn; live dùng icon/art theo địa điểm — tương đương.
- Nút quay về **"← Sảnh game"** — khớp màn SpyRound thiết kế.
- Timer / vòng / số người cùng ý nghĩa (Vòng x/5, 5 người, timer vòng).
- Màu chủ đạo khớp: nền teal tối, nhấn vàng hổ phách, nút đỏ tố cáo.

## (c) Về màn SpyRound tràn viewport — kết luận

- Thiết kế SpyRound: scrollHeight **860/800**, 2 nút cuối ("Tố cáo", "Đoán địa điểm") nằm y790–844, trong ảnh 1280×800 chỉ lộ ~10px — **gần như không bấm được nút quan trọng nhất của gián điệp**.
- Đây là vi phạm trực tiếp quy tắc PO "màn hình vừa một màn hình, không scroll" (đã áp dụng cho mọi game). Theo tiền lệ Sushi Go!/Coup: giữ layout live đang vừa màn hình, chỉ sửa lỗi thật — và ở màn này live không có lỗi thật nào (12 địa điểm đúng, nút đủ, fit thừa ~155px).
- Nguyên nhân tràn trong thiết kế: panel trái + cột phải chứa 2 banner to + lưới 3×4 + 2 nút — quá nhiều khối dọc cho 800px. Muốn "làm theo thiết kế" mà vừa màn hình thì phải thu nhỏ/bỏ bớt — lúc đó không còn là thiết kế nữa. **Không làm theo.**
- Ngược lại, màn Round thiết kế vừa khít 800 và bố cục của nó (cột chính + cột phụ phải ~304px) về cơ bản đã là live hiện tại (aside 340px) — không cần đợt sửa riêng cho màn Round.

## (d) Đề xuất tổng hợp

| Hạng mục | Đề xuất |
|---|---|
| Lưới 12 địa điểm | Giữ live (đúng luật). Không lấy 3 địa điểm sai của thiết kế. |
| Layout laptop | Giữ live (full-width + aside 340px). Không làm panel trái 640px của SpyRound. |
| Banner gián điệp / banner lượt hỏi | Giữ live (secret bar + last-ask bar). Không thêm banner chữ giải thích. |
| Trạng thái hỏi | Giữ live (TurnDot + mũi tên + arc). Không thêm nhãn chữ ĐANG HỎI. |
| Nút Tố cáo / Đoán địa điểm | Giữ live (đủ cả hai, đúng góc). Không đổi đích link theo thiết kế. |
| Thẻ của bạn / Câu hỏi gần đây | Giữ live (có cả 2 góc). Không bỏ ở góc gián điệp như thiết kế. |
| Quay về | Giữ live ("← Sảnh game" → Hub cả 2 góc). |
| Timer / vòng / số người | Giữ live (timer vòng + pill 25s/lượt). |
| Việc cần làm tiếp | **Không có việc code nào từ đợt audit này.** Nếu PM vẫn muốn nét thiết kế (viền/panel), làm đợt riêng chỉ đổi style, không đổi layout/dữ liệu — và phải đo lại fit 1280×800 trước khi nhận. |

## (4) Kiểm tra phone không vỡ — 390×844

- Người thường (Bơ): scrollHeight **844 = vh 844**, inner bottom 633 → **vừa, không scroll**. Nút "Tố cáo một người" bottom 436, ô cuối lưới 621.
- Gián điệp (Mít): scrollHeight **844 = vh**, inner bottom 629 → **vừa**. 2 nút "Tố cáo" + "Đoán địa điểm" bottom 410, ô cuối 617.
- Phone không có panel "Câu hỏi gần đây" (aside chỉ hiện từ `lg` trở lên) — đúng thiết kế phone hiện tại, chỉ có thanh last-ask; không vỡ, không cần sửa.
- Lưu ý nhỏ (không chặn): phone hiển thị tên rút gọn "Rạp phim" / "Phòng gym" trên ô (đúng chủ đích rút gọn, đã có từ trước).

## Ghi chú probe

- Phiên laptop 5 người: gián điệp Sóc, người hỏi đầu Mít → hỏi Bơ câu "Bạn thường làm gì ở đây?", Hải (người thường) gạch Bệnh viện + Siêu thị, Sóc chọn đoán Nhà hàng (ô vàng) — đúng trạng thái mẫu của thiết kế để đối chiếu.
- Phiên phone 4 người: gián điệp Mít, người thường Bơ — cùng kịch bản.
- Vết nhỏ trong probe: thao tác gạch ô "Ngân hàng" thất bại vì live không có ô này (đã ghi ở bảng (a)); process node không tự thoát sau khi ghi xong file (kết nối WS còn mở) — đã kill tay, toàn bộ file/screenshot đã ghi đầy đủ lúc 06:44, không ảnh hưởng kết quả.
