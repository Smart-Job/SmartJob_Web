import {applyDisplayMode, canUseServiceWorker, isStandaloneDisplay, registerServiceWorker, STANDALONE_CLASS} from './pwa';

/** Một window giả vừa đủ cho pwa.ts. */
function fakeWindow(opts: {sw?: boolean; secure?: boolean; ready?: string; register?: jasmine.Spy}) {
  const listeners: Record<string, () => void> = {};
  const register = opts.register ?? jasmine.createSpy('register').and.returnValue(Promise.resolve({}));
  const navigator: any = opts.sw === false ? {} : {serviceWorker: {register}};
  const win: any = {
    navigator,
    isSecureContext: opts.secure ?? true,
    document: {readyState: opts.ready ?? 'complete'},
    addEventListener: (name: string, fn: () => void) => { listeners[name] = fn; }
  };
  return {win: win as Window, register, listeners};
}

describe('pwa — đăng ký service worker', () => {
  it('không đăng ký khi trình duyệt không có serviceWorker', () => {
    const {win, register} = fakeWindow({sw: false});
    expect(canUseServiceWorker(win)).toBeFalse();
    registerServiceWorker(win);
    expect(register).not.toHaveBeenCalled();
  });

  it('không đăng ký khi trang không chạy HTTPS (không phải secure context)', () => {
    const {win, register} = fakeWindow({secure: false});
    registerServiceWorker(win);
    expect(register).not.toHaveBeenCalled();
  });

  it('trang đã tải xong thì đăng ký /sw.js ngay với scope /', () => {
    const {win, register} = fakeWindow({});
    registerServiceWorker(win);
    expect(register).toHaveBeenCalledOnceWith('/sw.js', {scope: '/'});
  });

  it('trang chưa tải xong thì đợi sự kiện load mới đăng ký', () => {
    const {win, register, listeners} = fakeWindow({ready: 'loading'});
    registerServiceWorker(win);
    expect(register).not.toHaveBeenCalled();
    listeners['load']();
    expect(register).toHaveBeenCalledTimes(1);
  });

  it('đăng ký thất bại thì chỉ cảnh báo, không ném lỗi ra ngoài', async () => {
    const failing = jasmine.createSpy('register').and.returnValue(Promise.reject(new Error('blocked')));
    const warn = spyOn(console, 'warn');
    const {win} = fakeWindow({register: failing});
    expect(() => registerServiceWorker(win)).not.toThrow();
    await Promise.resolve();
    await Promise.resolve();
    expect(warn).toHaveBeenCalled();
  });
});

describe('pwa — chế độ ứng dụng đã cài', () => {
  const VIEWPORT = 'width=device-width, initial-scale=1';

  function displayWindow(opts: {standalone?: boolean; iosStandalone?: boolean}) {
    const doc = document.implementation.createHTMLDocument('t');
    const meta = doc.createElement('meta');
    meta.setAttribute('name', 'viewport');
    meta.setAttribute('content', VIEWPORT);
    doc.head.appendChild(meta);
    const win: any = {
      document: doc,
      navigator: {standalone: opts.iosStandalone},
      matchMedia: (q: string) => ({matches: !!opts.standalone && q === '(display-mode: standalone)'}),
      visualViewport: null
    };
    return {win: win as Window, doc, meta};
  }

  it('tab trình duyệt thường: không gắn class, không đụng thẻ meta viewport', () => {
    const {win, doc, meta} = displayWindow({});
    expect(isStandaloneDisplay(win)).toBeFalse();
    expect(applyDisplayMode(win)).toBeFalse();
    expect(doc.documentElement.classList.contains(STANDALONE_CLASS)).toBeFalse();
    expect(meta.getAttribute('content')).toBe(VIEWPORT);
    expect(doc.documentElement.getAttribute('style')).toBeNull();
  });

  it('display-mode standalone: gắn is-standalone và thêm viewport-fit=cover', () => {
    const {win, doc, meta} = displayWindow({standalone: true});
    expect(applyDisplayMode(win)).toBeTrue();
    expect(doc.documentElement.classList.contains(STANDALONE_CLASS)).toBeTrue();
    expect(meta.getAttribute('content')).toContain('viewport-fit=cover');
    expect(meta.getAttribute('content')).toContain('interactive-widget=resizes-content');
  });

  it('iOS mở từ màn hình chính (navigator.standalone) cũng là chế độ ứng dụng', () => {
    const {win, doc} = displayWindow({iosStandalone: true});
    applyDisplayMode(win);
    expect(doc.documentElement.classList.contains(STANDALONE_CLASS)).toBeTrue();
  });

  it('matchMedia ném lỗi: coi như trình duyệt thường', () => {
    const {win} = displayWindow({});
    (win as any).matchMedia = () => { throw new Error('x'); };
    expect(isStandaloneDisplay(win)).toBeFalse();
  });
});
