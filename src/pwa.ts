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

// ---------- Chế độ ứng dụng đã cài (display-mode: standalone) ----------
//
// Mọi chỉnh sửa giao diện cho bản cài đặt đều treo dưới class `is-standalone`
// trên <html>. Class này CHỈ được gắn khi trang đang chạy như ứng dụng đã cài
// (Android/desktop: display-mode standalone; iOS: navigator.standalone), nên
// trong tab trình duyệt thường — máy tính lẫn điện thoại — không có gì đổi.

export const STANDALONE_CLASS = 'is-standalone';

export function isStandaloneDisplay(win: Window = window): boolean {
  try {
    if ((win.navigator as Navigator & {standalone?: boolean}).standalone === true) {
      return true;
    }
    return !!win.matchMedia && win.matchMedia('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
}

/**
 * Gắn class `is-standalone` khi chạy như ứng dụng, và chỉ khi đó mới:
 *  - thêm `viewport-fit=cover` để env(safe-area-inset-*) có giá trị thật
 *    (tai thỏ, thanh home), cùng `interactive-widget=resizes-content` để bàn
 *    phím Android thu nhỏ khung trang thay vì đè lên ô soạn tin;
 *  - ghi chiều cao vùng nhìn thấy (visualViewport) vào biến `--sj-vvh`, để
 *    màn tin nhắn co theo bàn phím cả trên iOS (iOS không đổi 100dvh).
 * Trình duyệt thường: không làm gì cả, kể cả không đụng thẻ meta viewport.
 */
export function applyDisplayMode(win: Window = window): boolean {
  if (!isStandaloneDisplay(win)) {
    return false;
  }
  const doc = win.document;
  doc.documentElement.classList.add(STANDALONE_CLASS);
  const meta = doc.querySelector('meta[name="viewport"]');
  if (meta) {
    const content = meta.getAttribute('content') ?? '';
    const extra = ['viewport-fit=cover', 'interactive-widget=resizes-content']
      .filter(part => !content.includes(part.split('=')[0]));
    if (extra.length) {
      meta.setAttribute('content', [content, ...extra].filter(Boolean).join(', '));
    }
  }
  const vv = win.visualViewport;
  if (vv) {
    const write = (): void => doc.documentElement.style.setProperty('--sj-vvh', Math.round(vv.height) + 'px');
    write();
    vv.addEventListener('resize', write);
  }
  return true;
}
