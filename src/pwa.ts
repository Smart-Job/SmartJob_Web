// Đăng ký service worker cho PWA (xem src/sw.js).
//
// Tách khỏi main.ts để test được. Không bao giờ ném lỗi ra ngoài: trình duyệt
// không hỗ trợ, trang không chạy HTTPS, hay đăng ký thất bại thì web vẫn chạy
// đúng như khi chưa có PWA.

export function canUseServiceWorker(win: Window = window): boolean {
  return 'serviceWorker' in win.navigator && win.isSecureContext;
}

export function registerServiceWorker(win: Window = window, url: string = '/sw.js'): void {
  if (!canUseServiceWorker(win)) {
    return;
  }
  const register = (): void => {
    win.navigator.serviceWorker.register(url, {scope: '/'})
      .catch((error: unknown) => console.warn('Service worker registration failed', error));
  };
  if (win.document.readyState === 'complete') {
    register();
  } else {
    win.addEventListener('load', register, {once: true});
  }
}
