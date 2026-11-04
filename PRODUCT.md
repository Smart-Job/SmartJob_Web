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
- **Lời đề nghị làm việc** (cập nhật 01/11/2026): đơn `OFFER` có thể kèm `offer`
  với vị trí, lương, ngày bắt đầu và hạn trả lời. Chấp nhận / từ chối bằng
  `POST applications/{id}/offer/accept` và `.../decline`, gửi kèm `offerVersion`
  — số bản của **đề nghị**, không phải của đơn; nhà tuyển dụng vừa sửa thì nhận
  **409** và phải đọc lại trước khi bấm lần nữa. Hết hạn thì không chấp nhận
  được nữa nhưng vẫn từ chối được. Từ chối khoá nộp lại tin đó 14 ngày.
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
- **Chưa có trang Facebook hay Zalo thật.** Chân trang vẽ sẵn hai thẻ nhưng
  `FACEBOOK_URL` / `ZALO_URL` trong `end-page.component.ts` để rỗng, nên chúng
  không có `href`: hiện ra như hình vẽ, không bấm được, và chân trang nói rõ
  "sẽ mở trong thời gian tới". Có địa chỉ thật thì điền vào hai hằng số đó,
  không bịa một đường dẫn để nó trông như đã xong.
- **Dấu Zalo chưa phải logo chính thức**: đang đặt bằng chữ "Zalo" trắng trên ô
  vuông bo góc xanh, đúng màu và đúng hình ứng dụng nhưng không phải chữ lồng
  của họ. Có tệp SVG chính thức thì thay.
- **Số điện thoại và địa chỉ trong `footer.*` còn là chỗ trống** ("0000000000"),
  nên chân trang KHÔNG có mục liên hệ. Có số thật thì thêm một cột nữa.

### Xếp lại bố cục CV

- **Người dùng xếp lại được mục trên CV của mình, nhưng KHÔNG sửa mẫu.** Mẫu do
  quản trị viên chốt; mỗi chỗ có `data-section-code` trong mẫu là một mục di
  chuyển được, và các mục cùng thẻ cha là một "khối" (mẫu một cột có một khối,
  mẫu hai cột có hai, ba khối). Người dùng đổi thứ tự trong khối, kéo sang khối
  khác, hoặc ẩn mục. Xem `src/app/Services/resumeArrange.ts`.
- **Cách xếp nhúng vào chuỗi `html` gửi lên backend**, dưới dạng comment base64
  `<!--cv-arrange:...-->`. Lý do: body của `PUT resumes/{id}` chỉ có nội dung và
  một chuỗi `html`, **không có cột nào để chứa bố cục riêng của từng CV**. Nếu
  backend thêm được một cột cho việc này thì chuyển sang đó, và bỏ comment đi.
- **Mục bị ẩn chỉ bị gỡ khỏi HTML, dữ liệu vẫn được gửi lên nguyên vẹn** — hiện
  lại là có ngay, không phải nhập lại. Cùng một nguyên tắc với Product Principle
  số 1 bên dưới.
- **Mẫu đổi sau khi CV đã được xếp thì cách xếp tự hoà lại**: mục quản trị viên
  mới thêm vẫn hiện (ở khối gốc của nó), mục bị bỏ thì rụng khỏi cách xếp.
- **Màn `cv/create` là màn khác hẳn**: nó dùng 3 mẫu viết sẵn trong FE, không
  gọi API mẫu CV và chưa lưu được CV nào (chỉ xuất PDF). Mục ở đó cũng xếp lại
  và ẩn được, **riêng cho từng mẫu**, nhưng chỉ đi lại TRONG khối của nó: mỗi
  mẫu vẽ mục một kiểu (mục kỹ năng trong dải màu của mẫu "Chuyên nghiệp" là chữ
  trắng), kéo sang khối khác là mang theo cách vẽ cũ và ra chữ trắng trên nền
  trắng. Xem `CV_LAYOUTS` trong `src/app/Models/cv.ts`.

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
