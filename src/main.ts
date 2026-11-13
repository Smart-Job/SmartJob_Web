import {isDevMode} from '@angular/core';
import {bootstrapApplication} from '@angular/platform-browser';
import {appConfig} from './app/app.config';
import {AppComponent} from './app/app.component';
import {applyDisplayMode, registerServiceWorker} from './pwa';

// Chạy như ứng dụng đã cài thì gắn class is-standalone lên <html> TRƯỚC khi vẽ,
// để giao diện bản app không nháy từ bố cục web sang. Tab trình duyệt thường:
// không làm gì.
applyDisplayMode();

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));

// PWA: chỉ đăng ký ở bản build production (không đăng ký khi ng serve/test).
// Đăng ký sau sự kiện load nên không tranh băng thông với lần tải trang đầu,
// và mọi lỗi đều bị nuốt: thiếu service worker thì web vẫn chạy như cũ.
if (!isDevMode()) {
  registerServiceWorker();
}
