# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Người dùng chính là **ứng viên** — người Việt đi tìm việc, chủ yếu sinh viên mới ra
trường và người đã có vài năm kinh nghiệm. Việc họ cần làm: dựng được một bản CV
coi được, rồi dùng nó để ứng tuyển.

FE này **chỉ phục vụ ứng viên** (chốt 13/10/2026). Backend đã có sẵn API cho nhà
tuyển dụng (`auth/employer/*`, `employer/company`, `employer/posts`) và cho quản trị
(vai trò/quyền, quản lý người dùng, duyệt công ty, soạn mẫu CV), nhưng **không thuộc
phạm vi FE này** — do dự án khác lo.

## Product Purpose

Ứng viên tạo hồ sơ một lần, SmartJob lọc và xếp hạng những tin tuyển dụng khớp nhất
với hồ sơ đó, thay vì để họ tự dò từng tin.

Đây là đồ án tốt nghiệp, nên mốc đánh giá là **buổi bảo vệ**: phần nào chưa chạy được
tới lúc đó coi như chưa có.

## Positioning

**Gợi ý việc làm bằng AI**: xếp hạng tin tuyển dụng theo hồ sơ ứng viên, chứ không
chỉ cho tìm theo từ khoá như một trang đăng tin thường (chốt 13/10/2026).

Trạng thái thật: **backend chưa có endpoint nào cho phần này** — chưa có API tìm việc
cho ứng viên, cũng chưa có API gợi ý. Backend sẽ làm. Mọi câu chữ về AI đang hiện trên
trang chủ hiện là lời hứa, chưa phải chức năng.

## Operating Context

- **Soạn CV là việc của máy tính để bàn.** Tờ CV dựng ở khổ A4 thật (794×1123px) và
  sửa trực tiếp trên đó. Điện thoại dùng để xem và tìm việc, không phải để soạn.
- **CV là thứ mang ra khỏi hệ thống**: in ra hoặc xuất PDF để nộp cho nhà tuyển dụng,
  nên bố cục trang in quan trọng ngang bố cục trên màn hình.
- **Hai thứ tiếng ngang nhau**: tiếng Việt và tiếng Anh, đổi được ngay khi đang dùng.
  Mẫu CV cũng có tên và mô tả hai thứ tiếng.
- Người dùng gõ ngày tháng theo kiểu Việt (`06/2023`, `12/08/1999`) chứ không theo ISO.

## Capabilities and Constraints

### Đã chạy được

- Đăng ký và đăng nhập bằng email hoặc Google; token tự làm mới; gặp 401 thì đá về
  `/login`.
- Thông tin cá nhân đọc từ `auth/me`; đổi ảnh đại diện qua `files/upload` (type
  `avatar`); đổi mật khẩu qua `auth/change-password`.
- Danh mục 8 mẫu CV, mỗi thẻ là bản xem trước dựng từ `templateHtml` thật.
- Màn sửa CV: gõ trực tiếp trên tờ CV, thêm/bớt mục, lưu theo bản, đổi tên, đặt CV
  chính, nhân bản, xoá.
- Danh sách CV của người dùng.
- Combobox lấy từ `lookups/{type}`.

### Buộc phải chạy được trước khi bảo vệ (chốt 13/10/2026)

1. **Ứng viên tìm và ứng tuyển việc làm** — backend **chưa có endpoint**, phải đợi.
2. **Tải CV có sẵn lên (PDF/Word)** — `files/upload` đã có sẵn.
3. **Xuất CV ra PDF để tải về.**

Nhà tuyển dụng đăng tin **không** nằm trong danh sách này.

### Ràng buộc kỹ thuật

- Angular 17 standalone, route nạp trễ để giữ gói dưới ngưỡng. Service là class
  thường, khởi tạo bằng `new XService(this.http)`, không dùng `@Injectable` — trừ
  `ToastService` và `LanguageService` vốn phải là singleton.
- Mọi API bọc trong một envelope: `{data, statusCode, message, success}`.
- `vi.json` và `en.json` phải đủ khoá như nhau.
- **Mẫu CV do quản trị viên soạn ở server**, là HTML đánh dấu bằng `data-field`,
  `data-repeat`, `data-section-code`, và gắn vào CV theo `revisionId` chứ không theo
  id của mẫu — sửa mẫu về sau không làm xô lệch CV đã tạo.
- Lưu CV bằng `PUT resumes/{id}` phải gửi `baseVersionNo`; gửi số cũ thì nhận **409**.
- Backend kiểm dữ liệu CV rất chặt: ngày phải `yyyy-MM` (ngày sinh `yyyy-MM-dd`),
  đường dẫn phải có giao thức, điện thoại chỉ chữ số/dấu cách/dấu `+`, liên kết buộc
  có cả nhãn và đường dẫn, điểm phải đi kèm thang điểm, tên CV tối đa 150 ký tự. Sai
  thì chỉ nhận lại một câu chung không chỉ ra ô nào.
- **Backend không trả `templateHtml` ở bản do `PUT` sinh ra** (chỉ bản đầu và bản nhân
  bản mới có). FE đang phải tra lại mẫu theo `revisionId`; đường vá này gãy nếu quản
  trị viên xuất bản bản mẫu mới. Chưa sửa ở backend.
- Tìm kiếm của backend **phân biệt dấu**: gõ `sang` không ra `Sáng tạo`.

### Chưa quyết

- CV tải lên từ tệp và CV tạo trên web gộp vào một danh sách hay để riêng hai loại.
- Màn `/cv/create` cũ vẫn dùng dữ liệu mẫu viết cứng, chưa nối API `resumes`.

## Brand Commitments

- Tên sản phẩm: **SmartJob**.
- Logo: `src/assets/logo/` (5 tệp SVG, có bản sáng và bản một màu).
- Mascot **Jobi**: `src/assets/mascot/` (9 tệp SVG). Đặt cố định ở góc dưới bên phải
  mọi trang, để dành làm icon trợ lý AI về sau. Không đưa mascot vào trang đăng
  nhập/đăng ký — đã thử và bỏ.
- **Bảng màu xanh lá** trong `src/styles/_tokens.scss` (`$brand: #84CC16` và dải đậm
  nhạt quanh nó). Xanh dương đã thử và bị bác.

## Evidence on Hand

### Có thật

- 8 mẫu CV đang hoạt động trên server: `basic`, `creative-orange`, `executive`,
  `fresh-graduate`, `it-developer`, `minimal`, `modern-blue`, `two-column`.
- Tài khoản thật có 3 CV để thử.
- Logo và mascot đã vẽ xong.
- API thật ở `https://api.phhjob.click/api/v1`, có đặc tả ở `/v3/api-docs`.

### Không có — không được bịa thêm

- **Số liệu trên trang chủ là số bịa, viết cứng** trong
  `home.component.html:63-72`: "12.400+ việc làm", "860+ nhà tuyển dụng",
  "48.000+ ứng viên". Không có nguồn nào.
- **Ba tin tuyển dụng nổi bật và tên công ty cũng là dữ liệu dựng, viết cứng**:
  "Công ty CP Công nghệ Trí Việt", "Ngân hàng số Vibank", "Công ty TNHH Giải pháp
  Sao Mai", kèm mức lương.
- Không có tin tuyển dụng thật, không có nhận xét người dùng, không có khách hàng,
  không có giá hay gói dịch vụ.

## Product Principles

1. **Dữ liệu là bản gốc, HTML chỉ là bề mặt.** Trường nào mẫu CV không in ra vẫn
   phải được lưu, để đổi mẫu không làm mất dữ liệu người dùng đã nhập.
2. **Chặn lỗi trước khi backend từ chối.** Người dùng được gõ tự do; chỗ nào chỉ có
   một cách hiểu đúng thì FE tự sửa, chỗ nào cần người quyết thì chỉ đúng vào ô đó.
   Không bao giờ để lọt một câu lỗi tiếng Anh thô của backend ra trước mặt người dùng.
3. **Chỉ làm phía ứng viên.** Không phình sang nhà tuyển dụng hay quản trị, dù API
   đã có sẵn.
4. **Không bịa dữ liệu.** Số liệu và tin tuyển dụng đang dựng phải được thay bằng dữ
   liệu thật hoặc nói rõ là ví dụ, nhất là trước hội đồng.
5. **Hai thứ tiếng ngang nhau.** Mỗi chữ mới phải có cả hai bản dịch ngay lúc thêm.
