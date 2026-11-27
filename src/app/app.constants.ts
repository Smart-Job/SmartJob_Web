// Hằng số cấu hình. Tách khỏi app.config.ts để không tạo vòng lặp import
// app.config -> app.routes -> component -> app.config. File này không được
// import gì trong dự án. Dockerfile thay dòng API_URL lúc build.

export const API_URL = 'https://api.phhjob.click/api/v1/';

// Trang dành cho nhà tuyển dụng — một ứng dụng riêng, cùng backend. Trang chủ
// ứng viên trỏ sang đây cho doanh nghiệp ghé nhầm cửa.
export const EMPLOYER_WEB_URL = 'https://employer.phhjob.click/';

export const GOOGLE_CLIENT_ID = '881169755601-72svkhb53i1igp69p2s26e4it1ddoa5e.apps.googleusercontent.com';

// Trang phòng họp dựng sẵn của VideoSDK. Backend cấp mã phòng và token qua
// interviews/{id}/join rồi ứng viên được đưa thẳng sang đây — không nhúng SDK
// vào gói này. Số cuối là bản của trang, ghim lại để họ đổi giao diện cũng
// không làm hỏng buổi phỏng vấn đang diễn ra.
export const VIDEO_ROOM_URL = 'https://embed.videosdk.live/rtc-js-prebuilt/0.3.43/';

// Chỗ khung trợ lý giữ hội thoại của khách vãng lai. Để ở đây vì lúc đăng xuất
// cũng phải dọn nó, mà thanh menu thì không được kéo theo cả gói trợ lý chỉ để
// biết một cái tên khoá.
export const AGENT_CHAT_STORE_KEY = 'agent.chat';

// Trang mạng xã hội ở chân trang. Để rỗng thì chân trang hiện hình vẽ mà không
// gắn đường dẫn, nên không ai bị dẫn tới trang trắng. Zalo nhận thẳng số điện
// thoại làm đường dẫn.
export const FACEBOOK_URL = 'https://www.facebook.com/b.d.t2004';
export const ZALO_URL = 'https://zalo.me/0362605011';

// Gốc đường dẫn tìm kiếm của Google Maps; nối thêm toạ độ hoặc địa chỉ đã mã hoá.
export const GOOGLE_MAPS_SEARCH_URL = 'https://www.google.com/maps/search/?api=1&query=';

export const SUPPORTED_LANGUAGES = ['vi', 'en'] as const;
export const DEFAULT_LANGUAGE = 'vi';
