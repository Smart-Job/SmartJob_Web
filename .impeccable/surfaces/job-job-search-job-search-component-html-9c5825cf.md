---
version: 1
slug: "job-job-search-job-search-component-html-9c5825cf"
primary_target: "src/app/Components/Job/job-search/job-search.component.html"
related_targets: []
---

## Direction contract

THESIS: Đọc một tin tuyển dụng không được bắt người ta rời trang. Màn này để danh
sách và toàn văn tin cạnh nhau, chọn tin nào là đọc ngay tin đó — gộp hai màn
"tìm kiếm" và "chi tiết" thành một mặt làm việc, vẫn giữ đường dẫn riêng cho từng
tin để chia sẻ được. Nó từ chối khuôn mặc định của mọi trang tuyển dụng: cột lọc
trái, danh sách thẻ giữa, bấm vào là nhảy sang một trang khác rồi bấm quay lại.

OWN-WORLD: Xanh lá SmartJob đã chốt, nền `$ground`, sans hệ thống. Thanh tìm là
một dải trắng trên cùng gom ô từ khoá và các combobox lookup. Danh sách bên trái
là dãy hàng ngăn nhau bằng đường 1px `$line`, mật độ cao; hàng đang chọn nhuộm
`$tint`, tên tin đổi sang `$brand-deep`, và mọc một mũi chevron $brand-dark
trỏ sang khung chi tiết — đó là động tác đặc trưng, nối hai cột thành một. Khung
chi tiết là nền trắng bo 14px, mức lương là dòng chữ lớn nhất sau tiêu đề. Mã
lookup (kỹ năng, quyền lợi) hiện thành viên chip nền `$tint` viền `$line`. Chữ phụ
dùng #4A5A3C vì `$muted` chung của dự án không đạt 4.5:1 trên nền `$ground`.

STORY: Ứng viên gõ từ khoá hoặc lọc theo vị trí và cấp kinh nghiệm, lướt danh sách
bên trái đọc nhanh lương và nơi làm, bấm một tin là toàn văn hiện ngay bên phải —
mô tả, kỹ năng, quyền lợi, số lượng tuyển, hạn nộp. Họ biết tin còn hạn hay đã hết
mà không phải tự trừ ngày.

FIRST VIEWPORT: Trên cùng là tiêu đề trang và số tin tìm được. Dưới đó là dải tìm
kiếm: ô từ khoá rộng, rồi combobox Vị trí và Cấp độ kinh nghiệm đọc từ lookups;
hai combobox Hình thức làm việc và Loại hình chỉ hiện khi lookup tương ứng có dữ
liệu — hiện chúng rỗng nên ẩn. Dưới nữa chia hai cột: trái rộng 360px là danh sách
tin (tiêu đề, công ty kèm dấu đã xác minh, lương, tỉnh thành, hạn nộp), dính lại
khi cuộn; phải là toàn văn tin đang chọn. Không có tin nào thì cả hai cột nhường
chỗ cho một khối trống nói rõ chưa có tin phù hợp.

FORM: Danh sách + chi tiết liền kề — hạng 1 trong danh sách 7 cấu trúc tôi xếp;
vòng gieo chia ba lá khác, người dùng chọn lá này. seed: none (unavailable)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
