import {canUseServiceWorker, registerServiceWorker} from './pwa';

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
