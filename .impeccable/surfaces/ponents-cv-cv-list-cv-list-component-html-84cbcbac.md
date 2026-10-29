---
version: 1
slug: "ponents-cv-cv-list-cv-list-component-html-84cbcbac"
primary_target: "src/app/Components/Cv/cv-list/cv-list.component.html"
related_targets: []
---

## Direction contract

THESIS: Tờ CV là nội dung, không phải ảnh minh hoạ cho một cái thẻ. Màn này cho
thấy trọn một bản trong đúng một khung nhìn, không phải cuộn. Nó từ chối hai khuôn
đã thử và bị bác: lưới thẻ cùng cỡ (mọi CV trông như nhau), và bảng so sánh cột
(ít CV thì bỏ trống hai phần ba trang, cột nhãn dính lại khi cuộn ngang trông như
chạy loạn).

OWN-WORLD: Xanh lá SmartJob đã chốt (`$brand #84CC16` tới `$brand-deep #3F6212`),
nền `$ground`, sans hệ thống. Thanh chọn bên trái là dãy hàng ngăn nhau bằng
đường 1px `$line`, mỗi hàng có ảnh tí hon của tờ CV để nhận ra mẫu bằng màu;
hàng đang chọn nhuộm `$tint` và vòng `$brand-dark` quanh chính tờ giấy, không
phải một vạch màu ở cạnh hàng. Khung bên phải không có thẻ bọc: tờ CV tự là khối
giấy trắng có bóng đổ 0 14px 40px. Mật độ phần đầu khung cố tình chặt — mỗi pixel
ở đó là một pixel tờ CV mất đi. Chữ phụ dùng #4A5A3C vì `$muted` chung của dự án
không đạt 4.5:1 trên nền `$ground`.

STORY: Người dùng vào để xem lại bản mình đang có, nhận ra bản nào là bản nào qua
hình dáng tờ giấy, rồi mở đúng bản đó ra sửa tiếp. Trọn tờ CV nằm trong khung nhìn
nên họ thấy ngay bố cục và độ đầy của nó mà không phải cuộn.

FIRST VIEWPORT: Tiêu đề trang và nút Tạo CV trên một dòng gọn. Dưới đó chia hai
cột: bên trái rộng 288px gồm ô tìm rồi dãy hàng CV (ảnh tí hon, tên, mẫu, mốc
lưu), dính lại khi cuộn; bên phải là khung chi tiết — dòng đầu có tên CV, nhãn CV
chính và cụm lệnh dạt phải (đặt chính, nhân bản, xoá, nút Sửa CV), dòng sau là ba
dự kiện xếp ngang; rồi tờ CV. Tờ CV **co vừa chỗ còn lại của khung nhìn**: tỉ lệ
lấy cái nhỏ hơn giữa vừa bề rộng cột và vừa chiều cao còn lại, đo trong mã vì
calc() của CSS không chia được độ dài cho độ dài. Ở khung nhìn cao 900px tỉ lệ ra
khoảng .58. Khi bố cục xếp dọc (hẹp hơn 920px) thì chỉ vừa bề rộng và cho cuộn.

FORM: Hai cột danh sách + tờ CV trọn khung nhìn — hạng 1 trong danh sách 7 cấu
trúc tôi xếp, người dùng chọn sau khi bác bảng so sánh mà vòng gieo đã chia.
seed: none (unavailable)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
