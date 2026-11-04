---
name: SmartJob
description: Ứng dụng tìm việc và soạn CV cho ứng viên Việt — mặt làm việc bằng chữ in và đường kẻ, trên nền giấy.
colors:
  brand: "#84CC16"
  brand-light: "#A3E635"
  brand-mid: "#65A30D"
  brand-dark: "#4D7C0F"
  brand-deep: "#3F6212"
  ink: "#12190B"
  label: "#4A5A3C"
  muted: "#6B7A5E"
  paper: "#FCFDFA"
  ground: "#F6F9F1"
  tint: "#F1F5E9"
  field: "#FBFDF7"
  rule: "#D8E0CB"
  line: "#E2E8DA"
  line-hover: "#C9D4BB"
  mark: "#E4F3C4"
  warn-bg: "#FEF3C7"
  warn-fg: "#854D0E"
  stop-fg: "#991B1B"
  state-sent: "#4A5A3C"
  state-waiting: "#854D0E"
  state-reading: "#B45309"
  state-talking: "#1D4ED8"
  state-agreed: "#047857"
  state-done: "#4D7C0F"
  state-won: "#3F6212"
  state-off: "#78716C"
  state-pulled: "#8C8681"
  state-failed: "#991B1B"
typography:
  display:
    fontFamily: "Be Vietnam Pro, Segoe UI, Inter, system-ui, sans-serif"
    fontSize: "38px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Be Vietnam Pro, Segoe UI, Inter, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Be Vietnam Pro, Segoe UI, Inter, system-ui, sans-serif"
    fontSize: "25px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  subtitle:
    fontFamily: "Be Vietnam Pro, Segoe UI, Inter, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Be Vietnam Pro, Segoe UI, Inter, system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "normal"
  label:
    fontFamily: "Be Vietnam Pro, Segoe UI, Inter, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: "normal"
rounded:
  none: "0"
  sheet: "4px"
  sm: "7px"
  md: "8px"
  lg: "10px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "14px"
  lg: "22px"
  edge: "28px"
  section: "56px"
components:
  button-primary:
    backgroundColor: "{colors.brand-dark}"
    textColor: "#FFFFFF"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 18px"
  button-primary-hover:
    backgroundColor: "{colors.brand-deep}"
    textColor: "#FFFFFF"
  button-stop:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.stop-fg}"
    rounded: "{rounded.md}"
    padding: "10px 18px"
  button-stop-hover:
    backgroundColor: "#B91C1C"
    textColor: "#FFFFFF"
  button-go:
    backgroundColor: "{colors.brand-dark}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    padding: "12px 24px"
  link:
    backgroundColor: "transparent"
    textColor: "{colors.brand-deep}"
    rounded: "{rounded.none}"
    padding: "2px 0"
  link-hover:
    textColor: "{colors.ink}"
  input:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  filter-chip:
    backgroundColor: "transparent"
    textColor: "{colors.label}"
    rounded: "{rounded.pill}"
    padding: "6px 13px"
  filter-chip-on:
    backgroundColor: "{colors.brand-dark}"
    textColor: "#FFFFFF"
    rounded: "{rounded.pill}"
    padding: "6px 13px"
  needs-you-chip:
    backgroundColor: "{colors.warn-bg}"
    textColor: "{colors.warn-fg}"
    rounded: "{rounded.pill}"
    padding: "2px 9px"
  status-dot:
    rounded: "{rounded.pill}"
    width: "7px"
    height: "7px"
  tag-chip:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.brand-deep}"
    rounded: "{rounded.pill}"
    padding: "5px 11px"
  list-row:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    borderColor: "{colors.rule}"
    rounded: "{rounded.lg}"
    padding: "15px 12px"
    gap: "{spacing.sm}"
  list-row-hover:
    backgroundColor: "{colors.tint}"
    borderColor: "{colors.line-hover}"
  cv-sheet:
    backgroundColor: "#FFFFFF"
    rounded: "{rounded.sheet}"
    width: "794px"
    height: "1123px"
---

# Design System: SmartJob

## Overview

**Creative North Star: "Tờ hồ sơ"**

SmartJob là một tập hồ sơ đặt trên mặt bàn. Thứ người dùng làm ra và mang đi là
một tờ giấy A4 thật — in ra, xuất PDF, nộp cho nhà tuyển dụng — nên cả ứng dụng
cư xử như giấy chứ không như một bảng điều khiển. Nền là giấy ngà. Nội dung đặt
thẳng lên nền đó và ngăn nhau bằng đường kẻ, không bỏ vào thẻ trắng bo góc viền
xám. Ba chỗ duy nhất còn đổ bóng trong toàn bộ sản phẩm đều là tờ CV thật.

Sức nặng đến từ chữ, không từ khung. Một buổi phỏng vấn mở ra thì thứ to nhất
trên màn là giờ bắt đầu ở 38px, không phải một cái hộp tô nền quanh nó. Chênh
lệch 38px cạnh 12.5px đủ để mắt rơi đúng chỗ mà không cần ai khoanh vùng hộ.
Chữ là Be Vietnam Pro — font do người Việt vẽ cho tiếng Việt, dấu thanh thiết kế
riêng cho từng nguyên âm chứ không mượn dấu bảng Latin rồi chèn lên. Với một sản
phẩm mà mỗi dòng đều có dấu, đó là quyết định typography, không phải trang trí.

Màu xanh lá là bản sắc đã chốt của thương hiệu, nhưng nó không được rải khắp
nơi. Cả hệ thống đi theo một kỷ luật: nhuộm nền là đặc quyền của việc đang chờ
người dùng làm. Trạng thái không còn là bảy viên thuốc màu xếp cạnh nhau — màu
rút về một chấm 7px và chữ trở lại màu mực.

Hệ thống này **từ chối** cái vẻ mặc định mà nó thay thế: thẻ trắng bo 14px viền
`#E2E8DA` làm khung cho mọi danh sách, bảy viên trạng thái nhuộm nền cạnh nhau,
font hệ điều hành, và màu thương hiệu dùng cho mọi điểm nhấn đến mức không điểm
nào còn là điểm nhấn.

**Key Characteristics:**

- Nền giấy ngà `#FCFDFA`, không thẻ, không viền bao quanh nội dung.
- Đường kẻ `#D8E0CB` gánh toàn bộ việc chia tách.
- Thang chữ chênh mạnh: 38 / 26 / 25 / 15 / 13.5 / 12.5.
- Màu nền chỉ dành cho việc cần làm; trạng thái là chấm màu cộng chữ mực.
- Ba cái bóng, cả ba đều là tờ CV khổ A4.
- Một khoảnh khắc chuyển động có chủ ý, đặt đúng vào cử động chính của ứng dụng.

## Colors

Bảng màu là một dải xanh lá vàng (lime) trên nền giấy ngà, cộng ba màu tín hiệu
mượn từ ngoài dải đó.

### Primary

- **Lime thương hiệu** (`#84CC16`): chỉ xuất hiện ở viền ô nhập đang gõ và vòng
  sáng quanh nó. Không dùng làm nền nút — chữ trắng trên nó chỉ đạt 1.9:1.
- **Lime đậm** (`#4D7C0F`): nền của nút chính, nền của bộ lọc đang bật, màu chấm
  trạng thái "đã xong". Đây là màu lime đậm nhất còn cho chữ trắng đọc được
  (4.99:1), nên mọi bề mặt lime có chữ trắng đều dừng ở đây.
- **Lime thẫm** (`#3F6212`): chữ của liên kết, màu nhấn khi rê chuột lên nút
  chính, chấm trạng thái "trúng tuyển".

### Secondary

- **Hổ phách** (`#854D0E` trên nền `#FEF3C7`): màu của việc đang chờ chính người
  dùng trả lời. Đây là màu duy nhất ngoài lime đậm được phép nhuộm nền.
- **Đỏ dừng** (`#991B1B`): việc không lấy lại được — từ chối, rút đơn, xoá CV.
  Nút mang màu này để nền trắng viền `#FCA5A5` lúc nằm yên, chỉ nhuộm đỏ đặc khi
  rê chuột.

### Neutral

- **Mực** (`#12190B`): mọi chữ chính. Một xanh lá gần đen, không phải đen thuần.
- **Mực nhạt** (`#4A5A3C`): chữ phụ, nhãn, dự kiện. Đạt 7.30:1 trên nền giấy.
- **Giấy** (`#FCFDFA`): nền của mọi mặt làm việc.
- **Nền phủ** (`#F1F5E9`): hàng đang rê chuột, khung hỏi lại, viên nhãn.
- **Đường kẻ** (`#D8E0CB`): chia hàng, chia mục, chia khối. Đậm hơn `#E2E8DA`
  một nhịp vì nó gánh việc chia tách một mình, không còn một cái hộp đỡ lưng.
- **Viền** (`#E2E8DA`, rê chuột `#C9D4BB`): chỉ còn dùng cho ô nhập và mép tờ CV.

### Named Rules

**Luật Nhuộm Nền.** Nền màu là đặc quyền của việc đang chờ người dùng làm. Trên
một màn bất kỳ, tối đa hai thứ được nhuộm: nút hành động chính và dấu báo việc
chưa trả lời. Mọi thứ khác là chữ mực trên giấy.

**Luật Chấm Thay Viên.** Trạng thái hiện bằng một chấm tròn 7px cộng một chữ màu
mực, không bằng một viên bo tròn nhuộm nền. Bảy viên màu xếp cạnh nhau thì không
viên nào còn nổi; chấm nhỏ trả lại sức nặng cho chữ.

**Luật Trần Lime.** Bề mặt lime có chữ trắng dừng ở `#4D7C0F`. Sáng hơn một nấc
là tụt dưới ngưỡng đọc được (`#65A30D` chỉ cho 3.09:1).

## Typography

**Chữ duy nhất:** Be Vietnam Pro (lui về Segoe UI, Inter, system-ui)

**Character:** Một sans hình học ấm, do người Việt vẽ cho tiếng Việt. Dấu thanh
được thiết kế riêng cho từng nguyên âm thay vì mượn dấu bảng Latin rồi chèn lên,
nên chữ có dấu không bị chen và dòng không nhảy. Bốn độ đậm 400/500/600/700, nạp
qua Google Fonts với `display: swap`.

### Hierarchy

- **Display** (700, 38px, 1.05, −0.045em): đúng một chỗ — giờ bắt đầu của buổi
  phỏng vấn đang mở. Buổi đã qua thì rút xuống 27px và chuyển sang màu mực nhạt.
- **Headline** (700, 26px, −0.03em): tiêu đề trang.
- **Title** (700, 25px, 1.25, −0.03em): tên của thứ đang mở trên màn chi tiết —
  tên tin tuyển dụng, tên vòng phỏng vấn, tên bản CV.
- **Subtitle** (700, 15px, −0.01em): tiêu đề mục trong màn chi tiết. Khoảng
  trống phía trên luôn lớn hơn phía dưới (22px trên, 6px dưới).
- **Body** (400, 13.5px, 1.65): mọi chữ đọc. Khổ dừng ở 68ch.
- **Label** (600, 12.5px): chữ phụ, dự kiện, nhãn trạng thái, bộ lọc.

### Named Rules

**Luật 68 Ký Tự.** Khối chữ dài giới hạn `max-width: 68ch`. Khung chi tiết rộng
880px mà thả chữ 13.5px chạy hết bề ngang thì mỗi dòng gần 100 ký tự — mắt đi
hết dòng rồi lạc khi quay về đầu.

**Luật Số Thẳng Cột.** Mọi con số đọc theo cột — ngày, giờ, lương, số trang,
điểm — mang `font-variant-numeric: tabular-nums`.

**Luật Gạch Chân Hạ Thấp.** Liên kết dùng `text-underline-offset: 3px`. Gạch
chân mặc định đi ngang qua dấu nặng và dấu móc của tiếng Việt.

## Layout

Mặt làm việc là **một cột hẹp căn giữa**, không phải lưới nhiều cột. Mỗi màn
chọn khổ theo thứ nó phải chứa: 880px cho màn tìm việc và lịch phỏng vấn, 920px
cho màn hồ sơ đã nộp (đủ để tờ CV A4 794px hiện ở cỡ thật), 850px cho màn CV của
tôi (A4 cộng lề). Lề ngoài 28px ở mọi khổ.

Danh sách và chi tiết là **hai màn riêng**, không chia đôi một màn. Mỗi danh
sách có đường dẫn mang theo bộ lọc; mỗi đối tượng có đường dẫn riêng.

Trong danh sách, đường kẻ và vệt rê chuột **tràn rộng hơn chữ 12px** mỗi bên,
còn chữ thì lùi vào đúng mép trái của màn chi tiết. Qua lại giữa hai màn, dòng
chữ không nhảy ngang.

Nhịp dọc: 6px trong một nhóm, 14px giữa hai dòng liên quan, 22px trước một tiêu
đề mục, 56px chừa dưới đáy trang.

Điểm gãy: 920px (bố cục nhiều cột xếp dọc), 620px (giảm lề, ẩn mũi nhọn, nút
hành động chiếm cả dòng), 600px (thu nhỏ ảnh xem trước CV).

### Named Rules

**Luật Một Nhịp Cuộn.** Không có khung cuộn lồng trong khung cuộn. Danh sách
không dính trần và không có `max-height` riêng; cả trang cuộn một nhịp.

## Elevation & Depth

Hệ thống **phẳng**. Chiều sâu đến từ sắc độ nền (giấy `#FCFDFA` → nền phủ
`#F1F5E9`) và từ đường kẻ, không từ bóng đổ.

Ngoại lệ là tờ CV khổ A4. Nó là vật thể thật trong sản phẩm — thứ người dùng in
ra và nộp đi — nên nó được đổ bóng để nổi lên khỏi mặt giấy. Đây là ba chỗ duy
nhất trong toàn bộ ứng dụng có bóng, và cả ba đều là cùng một vật.

### Shadow Vocabulary

- **Giấy nằm yên** (`box-shadow: 0 2px 8px rgba(18, 25, 11, .06)`): ảnh xem
  trước mẫu CV trong danh mục.
- **Giấy nhấc lên** (`box-shadow: 0 12px 28px rgba(18, 25, 11, .13)`): mẫu CV
  khi rê chuột, kèm `translateY(-3px)`.
- **Giấy trên bàn** (`box-shadow: 0 12px 34px rgba(18, 25, 11, .11)` và
  `0 14px 40px rgba(18, 25, 11, .13)`): tờ CV đầy đủ ở màn hồ sơ đã nộp và màn
  CV của tôi.

Vòng sáng focus (`0 0 0 3px rgba(132, 204, 22, .18)`) và vòng nhấn quanh nút vào
phòng (`0 0 0 4px rgba(132, 204, 22, .22)`) là **vòng trạng thái, không phải
bóng** — chúng không có độ lệch vì chúng không giả vờ là chiều sâu.

### Named Rules

**Luật Chỉ Giấy Mới Có Bóng.** Nếu thứ đang dựng không phải một tờ CV khổ A4 thì
nó không được đổ bóng. Phân tách dùng đường kẻ hoặc sắc độ nền.

## Shapes

Hình khối **ít bo tròn và hiếm khi đóng khung**. Thứ gì không cần ranh giới thì
không có ranh giới.

- **0px** — khung chi tiết và mục trong trang. Chúng không phải hộp; chúng là
  nội dung trên giấy.
- **4px** — tờ CV. Đúng độ bo của một tờ giấy chụp lại, không hơn.
- **7px** — nút lùi/tới của dải số trang.
- **8px** — nút và ô nhập. Đây là độ bo chuẩn của mọi thứ bấm và gõ được.
- **10px** — hàng danh sách, và khung hỏi lại chen vào giữa dòng đọc. Hàng là thứ
  duy nhất trong danh sách có ranh giới riêng, vì nó là thứ duy nhất bấm được.
  Khung hỏi lại là biểu mẫu, cần ranh
  giới, nhưng nền nhạt là đủ — không viền kẻ quanh.
- **999px** — chấm trạng thái, viên nhãn, bộ lọc.

Viền 1px còn ở ba chỗ: ô nhập (`#E2E8DA`), mép tờ CV, và hàng danh sách
(`#D8E0CB` — cùng màu với đường kẻ, vì nó chính là đường kẻ đã khép lại).

### Named Rules

**Luật Không Hộp.** Khung danh sách, khung chi tiết và mục trong trang không có
nền trắng, không viền, không bo góc. Thêm một cái hộp là phải trả lời được nó
ngăn cái gì khỏi cái gì.

**Hàng danh sách là ngoại lệ đã trả lời được câu đó** (chốt 01/11/2026, do người
dùng yêu cầu: hàng cũ dính sát nhau, đọc không ra ranh giới). Nó ngăn *một tin
tuyển dụng này* khỏi *tin kế tiếp* — ranh giới có thật, và nó là đích bấm, nên
nó cần hình dáng. Nhưng ngoại lệ dừng lại ở đúng mức đó: **viền 1px cùng màu
đường kẻ, bo 10px, không nền, không bóng.** Hàng vẫn là một DẢI tràn hết bề
ngang cột, không phải một THẺ trong lưới. Nền trắng, viền `#E2E8DA` và bóng đổ
vẫn bị cấm — đó mới là diện mạo mà hệ thống này thay thế.

## Components

### Buttons

- **Shape:** bo 8px (`{rounded.md}`), chuyển màu nền trong 0.16s.
- **Primary:** nền `#4D7C0F`, chữ trắng, đệm `10px 18px`, 13.5px/600. Rê chuột
  chuyển `#3F6212`. Một màn có tối đa một nút này.
- **Stop:** việc không lấy lại được. Nằm yên là nền trắng, chữ `#991B1B`, viền
  `#FCA5A5`; rê chuột mới nhuộm đặc `#B91C1C` với chữ trắng.
- **Go:** đúng một nút trong sản phẩm — nút vào phòng phỏng vấn, thứ duy nhất
  đưa người dùng rời khỏi ứng dụng. To hơn (`12px 24px`, 14.5px/700) và mang
  vòng lime `0 0 0 4px rgba(132, 204, 22, .22)`.
- **Hành động phụ là liên kết, không phải nút.** Chữ `#3F6212`, 13px/600, gạch
  chân 1px hạ xuống 3px; rê chuột đổi sang màu mực.
- **Disabled:** `opacity: .5`, con trỏ `not-allowed`. Một khai báo cho mọi nút.

### Chips

- **Bộ lọc:** nền trong suốt, viền `#D8E0CB`, bo 999px, `6px 13px`, chữ
  `#4A5A3C`. Bật lên thì **đảo hẳn**: nền `#4D7C0F`, chữ trắng — không phải
  nhuộm nhạt rồi đổi viền.
- **Bộ lọc "cần tôi trả lời":** mang màu hổ phách kể cả lúc chưa bật, vì nó là
  việc chưa làm.
- **Dấu "cần tôi trả lời":** nền `#FEF3C7`, chữ `#854D0E`, `2px 9px`, 11.5px/700.
  Thứ duy nhất còn được nhuộm nền trong một hàng danh sách.
- **Nhãn kỹ năng, quyền lợi:** nền `#F1F5E9`, chữ `#3F6212`, `5px 11px`.

### Status

Một chấm 7px bo tròn mang màu trạng thái, cộng một chữ 12.5px/600 màu mực. Màu
sống trong `--fg` đặt bởi `[data-s='<MÃ>']`, nên một bảng màu phục vụ cả viên
trạng thái, chấm trong bộ lọc và viên kết quả.

Thứ tự màu kể một hành trình, không chỉ đánh dấu khác biệt: ô-liu `#4A5A3C` lúc
vừa gửi → hổ phách `#B45309` khi có người đọc → xanh dương `#1D4ED8` khi hẹn gặp
→ ngọc `#047857` khi có lời mời → lime thẫm `#3F6212` khi trúng tuyển. Đỏ
`#991B1B` và xám đá `#8C8681` là hai lối rẽ ra khỏi hành trình đó.

### List rows

- Mỗi hàng là một **dải bo góc rời**: viền `1px solid #D8E0CB`, bo 10px, không nền,
  không bóng. Các dải cách nhau 10px; không có vạch kẻ nào giữa chúng, vì mỗi
  dải đã tự khép kín đường kẻ của mình.
- Đệm `15px 12px`, lề âm `-12px` để dải tràn rộng hơn chữ một nhịp, còn chữ
  vẫn thẳng mép với màn chi tiết.
- Rê chuột: nền `#F1F5E9`, viền đậm lên `#C9D4BB`, tên đổi sang `#3F6212`, mũi nhọn cuối hàng đổi màu và
  nhích sang phải 2px.
- Cả hàng là **một thẻ liên kết phủ kín** (`position: absolute; inset: 0`), vì
  hàng dẫn sang một trang khác — mở tab mới và sao chép địa chỉ phải dùng được.
  Thẻ đó mang `border-radius: inherit`, không phải một con số riêng: thiếu nó
  thì vòng focus vẽ ra một góc vuông chạy ra ngoài góc đã bo của hàng.

- Trong app ứng viên mọi danh sách đều là `<li>`, nên dải là chính thẻ `<li>`.

### Inputs

- Nền trắng, viền 1px `#E2E8DA`, bo 8px, đệm `10px 14px`, 13.5px.
- Focus: viền `#84CC16` cộng vòng `0 0 0 3px rgba(132, 204, 22, .18)`.
- Ô có biểu tượng: kính lúp 18px đặt tuyệt đối ở `left: 13px`, ô nhập chừa
  `padding-left: 39px`. **Khai báo chừa lề phải đứng sau khối dùng chung** — khối
  đó đặt `padding` bằng lối viết gộp và sẽ ghi đè lề trái nếu đứng trước.

### CV sheet

Tờ A4 dựng ở 794×1123px thật rồi thu nhỏ bằng `transform: scale()`, không bằng
`zoom` — `zoom` co cả hộp bố cục nên trang bên trong phải dựng lại ở khổ khác và
sai tỉ lệ chữ. Tỉ lệ do mã đo ra và gắn vào biến `--sheet-scale`, vì `calc()`
không chia được độ dài cho độ dài để ra con số không đơn vị mà `scale()` cần.

### Browser surfaces

Mọi mặt làm việc mang class `.work`, và lớp đó đặt lại những thứ trình duyệt vẽ
hộ: vệt bôi đen (`#E4F3C4`, chữ `#3F6212`), con trỏ nháy (`#4D7C0F`), thanh cuộn
mảnh 11px màu `#C9D4BB`, vòng focus 2px `#65A30D` lệch 2px, và độ hạ gạch chân.

### Motion

Đúng **một khoảnh khắc có chủ ý**: bước từ một danh sách vào một thứ trong đó.
Trang cũ lùi lên 6px và tan trong 0.2s (`cubic-bezier(.4, 0, 1, 1)`); trang mới
dâng lên 10px từ dưới trong 0.42s (`cubic-bezier(.16, 1, .3, 1)`). Trang mới đi
chậm hơn trang cũ: thứ đang tới đáng được nhìn lâu hơn thứ vừa rời đi. Toàn bộ
tắt khi người dùng xin giảm chuyển động.

Ngoài khoảnh khắc đó, chuyển động chỉ là phản hồi trạng thái: 0.14–0.16s cho màu
nền, màu viền và cú nhích 2px của mũi nhọn.

## Do's and Don'ts

### Do:

- **Do** đặt nội dung thẳng lên nền giấy `#FCFDFA` và chia bằng đường kẻ
  `#D8E0CB`.
- **Do** để chênh lệch cỡ chữ gánh việc phân cấp. Một con số quan trọng thì cho
  nó 38px, đừng cho nó một cái hộp tô nền.
- **Do** hiện trạng thái bằng chấm 7px cộng chữ màu mực.
- **Do** dừng khối chữ dài ở `68ch`.
- **Do** gắn `tabular-nums` cho mọi con số đọc theo cột.
- **Do** dùng thẻ liên kết cho hàng danh sách dẫn sang trang khác, không dùng
  nút — người ta phải mở được tab mới.
- **Do** giữ bề mặt lime có chữ trắng ở `#4D7C0F` hoặc đậm hơn.
- **Do** thêm class `work` vào `<main>` của mọi màn thao tác mới.

### Don't:

- **Don't** bọc danh sách hay khung chi tiết trong thẻ trắng bo 14px viền
  `#E2E8DA`. Đó chính là diện mạo mà hệ thống này thay thế.
- **Don't** nhuộm nền cho thứ gì không phải việc đang chờ người dùng làm.
- **Don't** đổ bóng cho thứ không phải tờ CV khổ A4.
- **Don't** lồng khung cuộn trong khung cuộn, hay cho danh sách dính trần.
- **Don't** dùng `#65A30D` hay sáng hơn làm nền cho chữ trắng (3.09:1).
- **Don't** thêm hiệu ứng xuất hiện cho từng khối. Ứng dụng có đúng một khoảnh
  khắc chuyển động, và nó nằm ở bước chuyển trang.
- **Don't** dùng VIẾT HOA giãn chữ làm nhãn mục — hệ thống này đi theo chữ in và
  đường kẻ, không theo ngôn ngữ bảng điều khiển.
- **Don't** đổi font của thông báo nổi (toast). Nó cố ý giữ font hệ thống: chữ
  nhỏ, hiện chớp nhoáng, và không phải chờ tải.
