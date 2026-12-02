# Brief: Sảnh kiểu WePlay (Hải Anh gửi 2026-12-02 17:38)

Nguồn: tin nhắn + 2 ảnh render thiết kế Hải Anh chuyển trong chat chính.
Ảnh: `design-mobile.png`, `design-laptop.png` (cùng thư mục này).
**Lưu ý nguồn:** hệ thống thiết kế báo có bản lưu mới hơn bản đã đọc;
các board Hub-Home-fon2, Desktop-Hub-w99t và canvas.json trong project
local (`loop/design-lobby-2026-12-02/`) có thể đã bị thay — KHÔNG dùng
board Hub local làm chuẩn nữa. Chuẩn là 2 ảnh render + nội dung dưới đây.

## Nội dung thiết kế (nguyên văn ý chính)
- Sảnh làm lại kiểu WePlay, ít chữ hơn nhiều, cả mobile và laptop.
- Mỗi game một ô lớn: tranh phủ cả ô, tên game và số người chơi.
  Bỏ hết câu mô tả, chip dài, nhãn "ĐANG CHƠI ĐƯỢC" và nút "Chơi ngay".
  Chạm cả ô để vào game.
- Mobile: thanh trên có avatar và VI/EN, một ô nhập mã phòng, rồi tiêu
  đề "Chơi cùng". Wavelength (nhãn MỚI) là ô nổi bật to, bên dưới lưới
  2 cột. Chiều cao giảm từ khoảng 2060px còn khoảng 1100px.
- Laptop: lưới 4 cột, Wavelength chiếm ô lớn 2×2, ô nhập mã phòng nằm
  ngay thanh trên.
- Ô Wavelength dùng tranh có chữ "LẠNH/NÓNG" nằm đè lên chip số người
  — nhà thiết kế chưa chỉnh phần này → PHẢI SỬA khi áp dụng (chip và
  pill LẠNH không được đè nhau).
- Nhà thiết kế mới xem render thử, chưa mở bản đã đăng → verify trên
  bản build thật bằng trình duyệt như thường lệ.

## Quyết định áp dụng (theo nguyên tắc Hải Anh, tự chốt)
- Số người chơi lấy từ `client/src/platform/games.ts` (nguồn thật),
  KHÔNG chép số trong ảnh khi sai: Love Letter trong ảnh ghi 2–4,
  đúng là **2–6** (bản 2019). Các số còn lại đối chiếu games.ts.
- Nhãn MỚI chỉ ở Wavelength (game mới nhất) — giữ, có ý nghĩa.
- Sảnh điện thoại cuộn nhẹ (~1100px) theo thiết kế ô lớn — đây là màn
  duyệt game, không phải màn chơi; mọi màn trong game vẫn một màn hình
  không cuộn như cũ. Laptop giữ vừa một màn hình 1280×800 và zoom 125%.
- Giữ các phần đã đúng của sảnh hiện tại: avatar picker (chạm avatar),
  chuyển VI/EN, hành vi nhập mã phòng vào game, `useDocumentTitle`,
  tranh Coup vương miện + xu (đã vẽ lại ở đợt 1).
- Tranh từng ô theo ảnh render (chuột + phô mai, sói, lá Uno, mèo bom,
  gián điệp, phong bì thư, vương miện + xu, sushi, cuốc + vàng,
  thẻ Kháng chiến + đuốc trên skyline, mặt đồng hồ Wavelength).
  Tranh hiện có trong Hub.tsx/games.ts tái dùng được thì tái dùng,
  thiếu thì vẽ SVG theo ảnh.
- Chạm cả ô vào game; không nút phụ, không chip thừa. Chip số người
  góc dưới trái, tên góc trên trái, bo góc + viền như ảnh.
- Ô Wavelength: mặt đồng hồ với nêm 4/3/2 + kim, pill LẠNH (xanh) /
  NÓNG (cam) hai góc dưới, nút play tròn góc phải dưới, chip 2–12
  không đè pill LẠNH (đặt chip trên pill hoặc dời pill — miễn không đè).
