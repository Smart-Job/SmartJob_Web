// Service worker tối giản cho web ứng viên.
//
// Chỉ làm ĐÚNG MỘT việc: khi người dùng mở một trang mà mất mạng hẳn, trả về
// trang offline.html thay cho màn lỗi của trình duyệt. Còn lại không đụng gì:
//   - KHÔNG cache JS/CSS/ảnh của app, nên deploy bản mới là người dùng nhận
//     ngay, không có chuyện kẹt bản cũ.
//   - KHÔNG chặn request API, SSE thông báo hay WebSocket chat (khác origin
//     api.phhjob.click, và cũng không phải request điều hướng).
//
// Vì sao không dùng @angular/service-worker: docker-entrypoint.sh sửa nội dung
// các file .js lúc container khởi động (điền API_BASE_URL), làm lệch mã hash
// trong ngsw.json và Angular SW sẽ hỏng phiên bản.
//
// Muốn gỡ hẳn service worker: thay nội dung file này bằng
//   self.addEventListener('install', () => self.skipWaiting());
//   self.addEventListener('activate', () => self.registration.unregister());
// rồi deploy; trình duyệt tự gỡ ở lần mở trang kế tiếp.

const CACHE = 'smartjob-offline-v1';
const OFFLINE_URL = '/offline.html';
const PRECACHE = [OFFLINE_URL, '/assets/pwa/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, {cache: 'reload'}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Bỏ cache của các phiên bản cũ của chính file này.
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('smartjob-') && key !== CACHE)
      .map((key) => caches.delete(key)));
    // Tải trang song song với lúc khởi động SW, để có SW không làm chậm trang.
    if (self.registration.navigationPreload) {
      await self.registration.navigationPreload.enable();
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  // Chỉ xử lý điều hướng trang (gõ địa chỉ, mở link, tải lại). Mọi request khác
  // đi thẳng ra mạng như khi không có service worker.
  if (request.mode !== 'navigate' || request.method !== 'GET') {
    return;
  }
  event.respondWith((async () => {
    try {
      const preloaded = await event.preloadResponse;
      if (preloaded) {
        return preloaded;
      }
      return await fetch(request);
    } catch (error) {
      // Chỉ tới đây khi không có mạng (fetch lỗi), không phải khi máy chủ trả 4xx/5xx.
      const cached = await caches.match(OFFLINE_URL);
      if (cached) {
        return cached;
      }
      throw error;
    }
  })());
});
