# NOTES — 4 màn laptop MỚI của Ma Sói (đợt 28 màn laptop)

Render: viewport 1280×800, qua http://127.0.0.1:4181/ (design-project đã serve sẵn).
File thiết kế: `loop/design-project/Desktop-MaSoi-*.dc.html`.
Canvas thiết kế cố định **1280×860** (`width:1280px;height:860px`, `$preview:{width:1280,height:860}`)
→ cả 4 màn đều có `documentElement.scrollHeight = 860`, `scrollWidth = 1280` ở viewport 800:
**tràn 60px dọc trên cả 4 màn**. Nội dung bị cắt khác nhau theo từng màn (xem dưới).

Bố cục chung cả 4 màn: 2 cột — trái là hero tối (nền gradient tím `#312E81 → #15122B`,
kicker vàng `#F5B02E` + tiêu đề lớn font Baloo 2 màu `#FFF3CF` + 1 dòng mô tả),
phải là cột nội dung rộng 520px. Góc trái trên có pill "← Sảnh game".
Font: Baloo 2 (tiêu đề) + Nunito (nội dung). Ảnh lá bài dùng SVG minh họa inline (base64).

---

## 01 — Nhận vai (`Desktop-MaSoi-Role.dc.html` → `01-role-laptop.png`)

- Hero trái: kicker "VAI BÍ MẬT", tiêu đề "Nhận vai", mô tả
  "Che màn hình lại, đừng để ai nhìn thấy."
- Cột phải (nền tối): kicker "VAI BÍ MẬT CỦA BẠN", dòng
  "Che màn hình lại — đừng để ai nhìn thấy."
- Lá bài Tiên tri (252×353): header "TIÊN TRI / PHE DÂN LÀNG", art cú + mắt tím,
  mô tả "Mỗi đêm soi một người và biết người đó có phải sói không. Giữ bí mật,
  sói sẽ tìm giết bạn đầu tiên."; cuối lá có nhãn "TIÊN TRI" xoay 180° (kiểu lá bài 2 đầu).
- Nút vàng: "✓ Đã xem vai — Sẵn sàng!"
- Dãy 8 chấm tròn (5 vàng + 3 tối) + "5/8 người đã sẵn sàng".
- **BỊ CẮT ở viewport 800**: nút "Vào đêm ngay (chủ phòng)" (có trong text, nằm dưới
  fold 860) — không thấy trong ảnh 800. Đây là chức năng của host.
- Số liệu: bàn 8 người, snapshot 5/8 đã sẵn sàng.

## 02 — Danh sách vai (`Desktop-MaSoi-Roles.dc.html` → `02-roles-laptop.png`)

- Hero trái: kicker "CÁC VAI", tiêu đề "Danh sách vai", mô tả
  "Mỗi vai một khả năng, dân làng và sói đối đầu."
- Cột phải (nền tối): nút "← Quay lại", kicker "BỘ VAI", tiêu đề "Các lá vai trong làng".
- Danh sách lá bài minh họa (240×336 mỗi lá), 1 cột, **chỉ 4 loại vai**:
  1. **SÓI / PHE SÓI** — "Mỗi đêm cùng bầy chọn một người để cắn. Ban ngày hãy giả làm dân làng."
  2. **DÂN LÀNG / PHE DÂN LÀNG** — "Không có năng lực đặc biệt. Dùng lá phiếu và đôi mắt để tìm ra sói."
  3. **TIÊN TRI / PHE DÂN LÀNG** — "Mỗi đêm soi một người và biết người đó có phải sói không. Giữ bí mật, sói sẽ tìm giết bạn đầu tiên."
  4. **PHÙ THỦY / PHE DÂN LÀNG** — "Có 1 bình cứu và 1 bình độc, mỗi loại chỉ dùng một lần trong cả ván."
- **KHÔNG có lá BẢO VỆ** (grep "Bảo" trong file = 0 kết quả), **không có lá THỢ SĂN**,
  **không có badge số lượng ×N** ở bất kỳ lá nào.
- **BỊ CẮT NẶNG ở viewport 800**: chỉ thấy trọn lá Sói + nửa lá Dân làng; lá Tiên tri
  và Phù thủy nằm ngoài viewport. Panel phải `overflow:hidden`, `overflow-y:auto` duy
  nhất nằm trong nội bộ lá bài → danh sách KHÔNG cuộn được, 2/4 lá không xem được.
- Số liệu: 4 loại vai, không ghi số lượng, không ghi tổng số người.

## 03 — Bỏ phiếu (`Desktop-MaSoi-Vote.dc.html` → `03-vote-laptop.png`)

- Hero trái: kicker "BỎ PHIẾU", tiêu đề "Treo cổ ai?", mô tả
  "Cả làng chọn người bị nghi là sói."
- Cột phải (nền kem `#FFF3CF`): header "Bỏ phiếu loại sói" + "3/5 người còn sống đã bỏ phiếu",
  pill đồng hồ "38s".
- Banner trắng: "Bỏ phiếu kín. Không được bầu cho chính mình, không đổi được phiếu."
- Lưới 2 cột, 5 người (mỗi ô: avatar thú + tên + trạng thái chữ):
  Mít — "Đã bỏ phiếu"; Bơ — "Đang suy nghĩ…"; Sóc — "Đã bỏ phiếu";
  Na — "Đã bỏ phiếu"; Hải (bạn) — "Bạn — không tự bầu được" (ô nền be, mờ).
- **KHÔNG có tick xanh** ở góc ô đã bỏ phiếu; trạng thái chỉ thể hiện bằng chữ,
  ô đã bỏ phiếu không đổi màu nền.
- **BỊ CẮT ở viewport 800**: dòng footer "Hòa phiếu thì không ai bị loại.
  Người bị loại sẽ lộ vai trước cả làng." nằm dưới fold (có trong text, không thấy trong ảnh).
- Số liệu: 5 người còn sống, 3/5 đã bỏ phiếu, 38s (snapshot).

## 04 — Đêm, Phù thủy (`Desktop-MaSoi-Witch.dc.html` → `04-witch-laptop.png`)

- Hero trái: kicker "PHÙ THỦY", tiêu đề "Cứu hay giết", mô tả
  "Một bình cứu và một bình độc, dùng một lần."
- Cột phải (nền tối): thanh "BÍ MẬT — Vai: Phù thủy — Thuốc cứu: còn 1 · Thuốc độc: còn 1";
  "Đêm 2" + "Phù thủy pha thuốc" + pill "18s".
- 4 pill bước đêm: Sói / Tiên tri / Bảo vệ / Phù thủy (Phù thủy đang active, viền tím).
- Thẻ nạn nhân: "Đêm nay sói tấn công — Lan" (avatar mặt X).
- Nút xanh lá: "♡ Cứu người này (còn 1 lọ)".
- Nhóm: "Dùng thuốc độc giết một người" + lưới 8 người (2 hàng × 4):
  Hải (xám — chính mình), Lan, Mít, Bơ, Sóc, Na, Cải, Tép (avatar thú khác nhau mỗi người).
- Nút: "Không dùng thuốc đêm nay".
- **Vừa trong 800**: nút cuối cùng ở khoảng y~620, toàn bộ nội dung thấy được;
  chỉ thừa 60px khoảng trống do canvas 860.
- Số liệu: Đêm 2, 18s, 8 người chơi, cứu còn 1, độc còn 1.

---

## Số liệu tràn (đo ở viewport 1280×800)

| Màn | scrollHeight | Tràn | Nội dung mất ở 800 |
|-----|-------------|------|--------------------|
| 01 Role | 860 | +60 | Nút "Vào đêm ngay (chủ phòng)" |
| 02 Roles | 860 | +60 | Lá Tiên tri + Phù thủy (không cuộn được) |
| 03 Vote | 860 | +60 | Dòng footer luật hòa phiếu / lộ vai |
| 04 Witch | 860 | +60 | Không mất nội dung (chỉ thừa khoảng trống) |

Nguyên nhân chung: canvas thiết kế cố định 860px cao, không phải 800.
