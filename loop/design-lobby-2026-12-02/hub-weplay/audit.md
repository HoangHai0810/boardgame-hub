# Audit: Sảnh WePlay vs live cũ (2026-12-02)

Chuẩn: `brief.md` + `design-mobile.png` + `design-laptop.png` (không dùng
board Hub local — có thể đã bị bản lưu mới thay).

## Áp dụng theo thiết kế
- Mỗi game một ô lớn tranh phủ cả ô; tên góc trên trái; chip số người
  (icon người + "2–6") góc dưới trái. Bỏ mô tả, chip dài, nhãn trạng
  thái, nút "Chơi ngay", dòng phút chơi. Chạm cả ô vào game (giữ hiệu
  ứng trượt cảnh + tiếng pop + rung của v60).
- Mobile: avatar tròn viền vàng + "Sảnh game" + VI/EN; hàng nhập mã
  phòng + nút Vào; "Chơi cùng" + "11 game"; Wavelength ô nổi bật nhãn
  MỚI; lưới 2 cột. Cao 1086px (thiết kế ~1100px).
- Laptop: ô nhập mã trên thanh trên; lưới 4 cột, Wavelength 2×2; vừa
  một màn hình 1280×800 (nội dung kết thúc 775px) và zoom 125%
  1024×640 (599px).
- Ô Wavelength: mặt đồng hồ kem, nêm 2/3/4/3/2, kim đỏ núm ở vành,
  pill LẠNH xanh / NÓNG cam, nút play tròn vàng góc phải dưới.

## Sửa lỗi thiết kế (không chép nguyên trạng)
- Pill LẠNH đè chip "2–12" (nhà thiết kế tự ghi): chip xếp TRÊN pill
  LẠNH ở góc trái dưới — cả hai đọc rõ, không đè nhau.
- Love Letter trong ảnh ghi 2–4: dùng số thật 2–6 (bản 2019). Mọi số
  còn lại đối chiếu mảng game trong Hub.tsx: khớp ảnh.
- Núm kim ban đầu che số "2" trên nêm phải: dời kim ra vành (34°) —
  núm nằm ngoài dải số.

## Tranh
- Tái dùng SVG sẵn có: Chuột Phô Mai, Ma Sói, Uno, Mèo Nổ, Gián Điệp,
  Love Letter, Coup (vương miện + xu đợt 1 giữ nguyên).
- Vẽ lại theo ảnh render: Saboteur (cuốc + vàng + lá đường), Sushi Go!
  (đĩa nigiri cận cảnh + maki + wasabi + pudding), The Resistance (thẻ
  sao + đuốc + thẻ nổ trên skyline).
- Wavelength: SVG inline mới (số 2/3/4 dùng font trang).

## Nhập mã phòng (thiết kế thêm mới — sảnh cũ không có)
Mã 5 ký tự không tự nói game nào (topic `ct1/<game>/<code>/`), nên nút
Vào dò theo thứ tự: (1) bộ nhớ máy (`ct_room_players` + guest session);
(2) `?server=` → Chuột Phô Mai (server chỉ hỗ trợ CT); (3) `?net=peer` →
thử kết nối 11 host id PeerJS song song (host chỉ thêm người khi nhận
tin join — kết nối trần không thêm ai); (4) mặc định MQTT: đi theo thứ
tự broker xác định của phòng, subscribe `ct1/+/<code>/pub` — trạng thái
công khai retained trả lời ngay và topic nêu tên game. Tìm thấy →
`?game=<id>&room=CODE` (landing mời của game xử lý tiếp). Không thấy →
viền đỏ + lắc + dòng "Không tìm thấy phòng này". Mã sai ở broker cuối
cần ~10s mới báo lỗi (spinner hiện trong lúc dò). mqtt/peerjs nạp lười
khi bấm Vào — vỏ sảnh không nặng thêm.

## Giữ nguyên
Avatar picker (chạm avatar), VI/EN, `useDocumentTitle` (PlatformApp
không đụng), hiệu ứng vào ô so le + hover nâng + trượt cảnh khi chạm.

## Verify (Chromium thật)
- tsc -b sạch; build pass, bundle `index-ZojiXruV.js`.
- probe-hub-weplay 13/13: mobile 1086px không tràn ngang, laptop một
  màn hình, zoom 125% một màn hình, chạm ô vào đúng game, EN "11
  games", Love Letter 2–6, avatar picker mở.
- probe-hub-roomcode 10/10 (aedes local): tạo phòng Coup thật, nhập mã
  thường ở sảnh → vào đúng `?game=coup&room=CODE` mã điền sẵn; mã sai →
  dòng lỗi + viền đỏ, không điều hướng; mã trống → viền đỏ; nhãn EN.
- verify-platform-hub 22/22 (harness đã cập nhật theo thiết kế mới:
  điện thoại cuộn nhẹ thay vì một màn hình; kiểm tên ô không bị cắt ở
  cả 4 khổ + EN/VI). Bắt thêm lỗi thật ở 312px: input thiếu min-w-0
  tràn 61px, tên Gián Điệp thiếu 2px — đã sửa.
- Ảnh đã tự xem: mobile top/bottom/EN/312px, laptop, laptop zoom, mã
  sai, màn đáp Coup, avatar picker. So từng phần tử với 2 ảnh render.

## Chưa kiểm chứng
- Dò mã qua broker công cộng trên thiết bị thật (sandbox không chạm
  broker công cộng; đã kiểm bằng aedes local + Chromium thật — cùng
  đường code, brokerOrder tôn trọng `?broker=`).
- Probe PeerJS chưa chạy thật (sandbox không chạm PeerJS cloud); logic
  theo net.ts (host thêm người chỉ khi có tin join).
