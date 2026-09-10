// Hằng số cấu hình của ứng dụng.
//
// Tách khỏi app.config.ts một cách có chủ đích. Lý do: app.config.ts buộc phải
// import app.routes (để khai báo provideRouter), app.routes lại import các
// component, và component/service thì cần đúng mấy hằng số dưới đây. Để chung
// một file là thành vòng lặp:
//
//   app.config -> app.routes -> login.component -> app.config
//
// Vòng lặp kiểu đó khiến một module bị đọc khi chưa khởi tạo xong, nên phần tử
// trong mảng `imports` của component thành undefined, và Angular báo
// "Cannot read properties of undefined (reading 'ɵcmp')" lúc chạy.
//
// File này KHÔNG được import bất cứ thứ gì khác trong dự án — đó là điều kiện
// để nó luôn là nút lá của đồ thị import, không bao giờ tham gia vòng lặp nào.
//
// LƯU Ý KHI DEPLOY: Dockerfile thay dòng API_URL bên dưới bằng chỗ giữ chỗ
// __API_BASE_URL__ lúc build. Đổi tên file này hoặc đổi dạng dòng đó thì phải
// sửa Dockerfile theo.

export const API_URL = 'https://api.phhjob.click/api/v1/';

export const GOOGLE_CLIENT_ID = '881169755601-72svkhb53i1igp69p2s26e4it1ddoa5e.apps.googleusercontent.com';

export const SUPPORTED_LANGUAGES = ['vi', 'en'] as const;
export const DEFAULT_LANGUAGE = 'vi';
