# Ghi chú render — Gián Điệp (Spyfall) laptop: màn Hỏi đáp

Thư mục này: `loop/design-spyfall-laptop/`
Nguồn thiết kế: `loop/design-project/Desktop-SP-SpyRound.dc.html` và `Desktop-SP-Round.dc.html`
(Theo `loop/design-project/README.md`: "Gián điệp 4 · Hỏi đáp" và "Gián điệp 4b · Hỏi đáp (gián điệp)"; bản laptop tương ứng là "Laptop · Gián điệp hỏi đáp" và "Laptop · Gián điệp · SpyRound".)

## Cách render (phương pháp + kết quả)

- Viewport: **1280×800**, headless Chromium (`/home/hatch/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome`) qua playwright-core, chờ load + 2,5s rồi chụp full viewport.
- Thử 1 — `file://`: cả 2 file đều render được nội dung đầy đủ (body text 402 ký tự SpyRound / 403 ký tự Round), KHÔNG trắng. Nhưng console có lỗi CORS: trang tự fetch chính file `.dc.html` của nó nên bị chặn ở origin `null`, cộng 2 lỗi `ERR_TUNNEL_CONNECTION_FAILED` (tài nguyên ngoài — có vẻ font — bị proxy của sandbox chặn).
- Thử 2 — `http.server` local (`python3 -m http.server` trong thư mục `design-project`, theo đúng hướng dẫn "Viewing" trong README): nội dung text **giống hệt** bản `file://` (402/403 ký tự, cùng tiêu đề, cùng scrollHeight), hết lỗi CORS; chỉ còn lỗi tunnel cho tài nguyên ngoài + 1 lỗi 404 ở SpyRound (không thấy ảnh hưởng trực quan).
- **Ảnh đã lưu là bản render qua `http.server`** (ghi đè lên bản `file://` vì nội dung giống hệt nhưng sạch lỗi hơn). Server local đã tắt sau khi chụp xong.
- `design-spyround-laptop.png` — 1280×800, 86.184 byte
- `design-round-laptop.png` — 1280×800, 105.710 byte

## Màu chủ đề (chung cả 2 màn)

- Nền xanh lá đậm gần đen (xanh teal rất tối); thẻ/panel xanh teal đậm, viền xanh nhạt.
- Điểm nhấn vàng hổ phách / cam: nhãn nhỏ, ô đang được hỏi / ô đang chọn, banner lượt hỏi.
- Chữ trắng/kem; chữ phụ xanh ngọc nhạt.
- Nút nguy hiểm đỏ: "Tố cáo một người" (màn Round).
- Không có gradient loè loẹt; nền phẳng tối.

## 1. Desktop-SP-SpyRound — "Hỏi đáp gián điệp" (góc nhìn GIÁN ĐIỆP) — TRỌNG TÂM

Tiêu đề trang: "Laptop · Ai là Gián Điệp — Vòng hỏi (gián điệp)".

### Bố cục
- Chia đôi màn hình: **panel trái ~640px** (0–640) + **cột nội dung phải ~640px** (640–1280). KHÔNG phải cột ~520px.
- Panel trái: nền tối hơn một chút, chỉ có chữ, **không có tranh minh hoạ lớn**:
  - Nút quay về góc trên trái: "‹ Sảnh game" (134×44, tại x32 y28) → dẫn tới `Desktop-Hub-w99t.dc.html` (Sảnh chọn game).
  - Nhãn nhỏ màu vàng: "HỎI ĐÁP".
  - Tiêu đề lớn màu kem: "Hỏi đáp gián điệp".
  - Dòng mô tả: "Thay phiên hỏi nhau để lộ ai không biết địa điểm."
  - Phần còn lại của panel trái để trống (khoảng trống lớn).
- Cột phải (nội dung, padding trong ~32px):
  - Hàng đầu: "Đang hỏi đáp" (tiêu đề) + "Ván 2/5 · 5 người chơi" (dòng phụ) | góc phải: pill timer "05:42" có icon đồng hồ.
  - Banner vai trò (nền teal, có icon avatar gián điệp đội mũ + icon mắt bên phải): "Bạn là Gián điệp" / "Gạch bớt địa điểm theo suy đoán".
  - Banner lượt hỏi (nền vàng hổ phách, chữ tối, có 2 avatar chuột → gấu): "Mít hỏi Bơ. Bơ trả lời xong thì được hỏi người kế tiếp."
  - Nhãn: "ĐỊA ĐIỂM CÓ THỂ · CHẠM ĐỂ GẠCH".
  - Lưới địa điểm **3 cột × 4 hàng**, mỗi ô 157×68, 12 địa điểm: Nhà hàng, Sân bay, Tàu ngầm, Bệnh viện, Trường học, Rạp phim, Siêu thị, Công viên, Ngân hàng, Bãi biển, Khách sạn, Trạm vũ trụ. Mỗi ô có icon nhỏ phía trên tên.
    - "Nhà hàng" được tô nền vàng hổ phách (nổi bật — có vẻ là địa điểm đang được khoanh/chọn).
    - 4 ô bị gạch chéo đỏ, chữ mờ: Bệnh viện, Siêu thị, Ngân hàng, Khách sạn.
  - Hàng nút cuối: "Tố cáo" (205×54, nền tối) → link tới `SP-Vote.dc.html` (bản mobile) và "Đoán địa điểm" (271×54, nền cam) — nút đoán địa điểm là đặc quyền của gián điệp, chỉ có ở màn này.

### Số liệu / chữ hiển thị trên màn
- "Ván 2/5 · 5 người chơi", timer "05:42".
- Không có hàng avatar người chơi, không có thẻ vai, không có lịch sử câu hỏi.
- Toàn bộ chữ trên màn (theo thứ tự đọc): Sảnh game · HỎI ĐÁP · Hỏi đáp gián điệp · Thay phiên hỏi nhau để lộ ai không biết địa điểm. · Đang hỏi đáp · Ván 2/5 · 5 người chơi · 05:42 · Bạn là Gián điệp · Gạch bớt địa điểm theo suy đoán · Mít hỏi Bơ. Bơ trả lời xong thì được hỏi người kế tiếp. · ĐỊA ĐIỂM CÓ THỂ · CHẠM ĐỂ GẠCH · 12 tên địa điểm · Tố cáo · Đoán địa điểm.

### ⚠️ Vấn đề: tràn viewport
- `scrollHeight = 860` > 800: nội dung cao hơn viewport 60px. Hai nút cuối ("Tố cáo", "Đoán địa điểm") nằm ở **y790–844**, tức trong ảnh 1280×800 chỉ lộ ~10px mép trên của nút — gần như không thấy được. Màn này **không vừa một màn hình laptop 1280×800**.

## 2. Desktop-SP-Round — "Hỏi đáp" thường (để đối chiếu)

Tiêu đề trang: "Ai là Gián Điệp — Vòng hỏi (laptop)".

### Bố cục
- **Không có panel trái** kiểu giới thiệu; bố cục full-width: cột chính trái + cột phụ phải.
- Cột chính (x40–896, rộng ~856px):
  - Hàng đầu: nút quay về **chỉ có icon mũi tên** (44×44, tại x40 y27, không có chữ) → dẫn tới `Desktop-SP-Lobby.dc.html` (phòng chờ Gián điệp) — khác màn SpyRound (về Sảnh game).
  - Tiêu đề "Đang hỏi đáp" + "Ván 2/5 · 5 người chơi" | timer "05:42" góc phải.
  - Hàng 5 người chơi (5 ô, avatar thú tròn): Hải · **Mít — "ĐANG HỎI"** · **Bơ — "ĐANG ĐƯỢC HỎI"** (ô Bơ nền vàng hổ phách, nổi bật) · Na · Sóc.
  - Nhãn: "ĐỊA ĐIỂM CÓ THỂ · CHẠM ĐỂ GẠCH".
  - Lưới địa điểm **4 cột × 3 hàng**, mỗi ô 208×56, cùng 12 địa điểm như màn SpyRound.
    - 3 ô bị gạch chéo đỏ, chữ mờ: Bệnh viện, Siêu thị, Ngân hàng. (Ít hơn màn SpyRound 1 ô: Khách sạn ở màn này KHÔNG bị gạch.)
    - Không có ô nào được tô nền vàng (Nhà hàng ở trạng thái thường).
  - Nút đỏ lớn cuối cột chính: "Tố cáo một người" (856×56, tại y720) → link tới `Desktop-SP-Results.dc.html` (lưu ý: khác màn SpyRound — nút Tố cáo ở đây trỏ sang Results, không phải Vote).
- Cột phụ phải (~x936–1240, rộng ~304px), 2 thẻ xếp dọc:
  - "THẺ CỦA BẠN": **có tranh minh hoạ** — hình lồng bàn (cloche) nhà hàng 188×150; chữ "Nhà hàng" lớn + "Vai: Đầu bếp".
  - "Câu hỏi gần đây" (3 dòng, mỗi dòng có chấm vàng đầu dòng):
    - Sóc hỏi Na: "Bạn đến đây bằng gì?"
    - Na hỏi Mít: "Ở đây có ồn không?"
    - Mít hỏi Bơ: "Bạn thường làm gì ở đây?"

### Số liệu / chữ hiển thị trên màn
- "Ván 2/5 · 5 người chơi", timer "05:42"; 5 tên người chơi + trạng thái ĐANG HỎI / ĐANG ĐƯỢC HỎI; 12 địa điểm; thẻ vai (Nhà hàng / Đầu bếp); 3 câu hỏi gần đây; nút "Tố cáo một người".
- `scrollHeight = 800` = đúng viewport: **màn này vừa khít một màn hình**, nút đỏ cuối vẫn thấy trọn vẹn.

## So sánh nhanh: SpyRound khác Round thường ở điểm nào

| Điểm | SpyRound (gián điệp) | Round (thường) |
|---|---|---|
| Bố cục | Panel trái giới thiệu (tiêu đề lớn) + cột phải | Full-width: cột chính + cột phụ phải |
| Nút quay về | "‹ Sảnh game" có chữ → `Desktop-Hub-w99t.dc.html` | Chỉ icon mũi tên → `Desktop-SP-Lobby.dc.html` |
| Hàng người chơi | Không có | Có: 5 avatar, Mít ĐANG HỎI, Bơ ĐANG ĐƯỢC HỎI |
| Banner vai trò | Có: "Bạn là Gián điệp / Gạch bớt địa điểm theo suy đoán" + icon mắt | Không; thay bằng thẻ "THẺ CỦA BẠN: Nhà hàng — Vai: Đầu bếp" (có tranh lồng bàn) |
| Banner lượt hỏi | Có (vàng): "Mít hỏi Bơ…" | Không; thay bằng mục "Câu hỏi gần đây" (3 câu) |
| Lưới địa điểm | 3 cột × 4 hàng, ô 157×68 | 4 cột × 3 hàng, ô 208×56 |
| Địa điểm bị gạch | 4 ô: Bệnh viện, Siêu thị, Ngân hàng, Khách sạn | 3 ô: Bệnh viện, Siêu thị, Ngân hàng |
| Ô nổi bật | "Nhà hàng" nền vàng | Không có |
| Nút cuối | 2 nút: "Tố cáo" (→ `SP-Vote.dc.html`) + "Đoán địa điểm" (cam — riêng gián điệp) | 1 nút đỏ lớn: "Tố cáo một người" (→ `Desktop-SP-Results.dc.html`) |
| Vừa viewport 800px | **Không** (scrollHeight 860, 2 nút cuối bị cắt) | **Vừa khít** (scrollHeight 800) |
| Timer / ván | 05:42 · Ván 2/5 · 5 người chơi | Giống hệt: 05:42 · Ván 2/5 · 5 người chơi |

## Lưu ý khác

- Cả 2 màn dùng chung 12 địa điểm và cùng trạng thái ván (Ván 2/5, 5 người, 05:42) — dữ liệu mẫu nhất quán.
- Link đích của các nút quay về / tố cáo không nhất quán giữa 2 màn (Hub vs Lobby; Vote mobile vs Results laptop) — cần audit kiểm tra khi áp dụng.
- Lỗi console còn lại sau khi render qua http.server (không ảnh hưởng trực quan): 2× `ERR_TUNNEL_CONNECTION_FAILED` (tài nguyên ngoài bị proxy chặn) mỗi màn + 1× 404 ở SpyRound.
