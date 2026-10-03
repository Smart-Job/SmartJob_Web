// Hằng số cấu hình. Tách khỏi app.config.ts để không tạo vòng lặp import
// app.config -> app.routes -> component -> app.config. File này không được
// import gì trong dự án. Dockerfile thay dòng API_URL lúc build.

export const API_URL = 'https://api.phhjob.click/api/v1/';

export const GOOGLE_CLIENT_ID = '881169755601-72svkhb53i1igp69p2s26e4it1ddoa5e.apps.googleusercontent.com';

export const SUPPORTED_LANGUAGES = ['vi', 'en'] as const;
export const DEFAULT_LANGUAGE = 'vi';
