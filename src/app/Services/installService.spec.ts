import {BeforeInstallPromptEvent, INSTALL_DISMISSED_KEY, INSTALLED_KEY, InstallService} from './installService';

const UA = {
  desktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  iosSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iosChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1',
  iPadOs: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'
};

interface FakeOptions {
  ua?: string;
  /** Các media query đang khớp, ví dụ '(pointer: coarse)'. */
  media?: string[];
  standalone?: boolean;
  iosStandalone?: boolean;
  touchPoints?: number;
  store?: Record<string, string>;
  storageThrows?: boolean;
}

function fakeWindow(opts: FakeOptions = {}) {
  const listeners: Record<string, Array<(e: Event) => void>> = {};
  const store: Record<string, string> = {...(opts.store ?? {})};
  const media = new Set(opts.media ?? []);
  if (opts.standalone) {
    media.add('(display-mode: standalone)');
  }
  const localStorage = {
    getItem: (k: string) => {
      if (opts.storageThrows) {
        throw new Error('SecurityError');
      }
      return k in store ? store[k] : null;
    },
    setItem: (k: string, v: string) => {
      if (opts.storageThrows) {
        throw new Error('SecurityError');
      }
      store[k] = v;
    }
  };
  const win: any = {
    navigator: {userAgent: opts.ua ?? UA.desktop, maxTouchPoints: opts.touchPoints ?? 0, standalone: opts.iosStandalone},
    matchMedia: (q: string) => ({matches: media.has(q), addEventListener: () => undefined}),
    localStorage,
    addEventListener: (name: string, fn: (e: Event) => void) => (listeners[name] ??= []).push(fn)
  };
  const fire = (name: string, event: Event = new Event(name)) => (listeners[name] ?? []).forEach(fn => fn(event));
  return {win: win as Window, store, fire};
}

function fakePrompt(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const event = new Event('beforeinstallprompt', {cancelable: true}) as BeforeInstallPromptEvent;
  const prompt = jasmine.createSpy('prompt').and.returnValue(Promise.resolve());
  Object.defineProperty(event, 'prompt', {value: prompt});
  Object.defineProperty(event, 'userChoice', {value: Promise.resolve({outcome})});
  return {event, prompt};
}

const PHONE = ['(pointer: coarse)', '(max-width: 820px)'];

describe('InstallService — khi nào mời cài ứng dụng', () => {

  it('máy tính để bàn: không bao giờ hiện dải mời, kể cả khi trình duyệt mời cài được', () => {
    const {win, fire} = fakeWindow({ua: UA.desktop});
    const service = new InstallService(win);
    fire('beforeinstallprompt', fakePrompt().event);

    expect(service.mobile).toBeFalse();
    expect(service.canPrompt()).toBeTrue();
    expect(service.showBanner()).toBeFalse();
  });

  it('Android chưa có lời mời của trình duyệt: chưa hiện (không có gì để bấm)', () => {
    const {win} = fakeWindow({ua: UA.android, media: PHONE});
    expect(new InstallService(win).showBanner()).toBeFalse();
  });

  it('Android có beforeinstallprompt: chặn thanh mời mặc định, giữ lại và hiện dải mời', () => {
    const {win, fire} = fakeWindow({ua: UA.android, media: PHONE});
    const service = new InstallService(win);
    const {event} = fakePrompt();
    fire('beforeinstallprompt', event);

    expect(event.defaultPrevented).toBeTrue();
    expect(service.canPrompt()).toBeTrue();
    expect(service.showBanner()).toBeTrue();
  });

  it('màn cảm ứng hẹp được coi là điện thoại dù userAgent không nói', () => {
    const {win} = fakeWindow({ua: UA.desktop, media: PHONE});
    expect(new InstallService(win).mobile).toBeTrue();
  });

  it('prompt(): gọi hộp cài của trình duyệt, đồng ý thì nhớ là đã cài và tắt dải mời', async () => {
    const {win, fire, store} = fakeWindow({ua: UA.android, media: PHONE});
    const service = new InstallService(win);
    const {event, prompt} = fakePrompt('accepted');
    fire('beforeinstallprompt', event);

    const outcome = await service.prompt();

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(outcome).toBe('accepted');
    expect(service.canPrompt()).toBeFalse();
    expect(service.showBanner()).toBeFalse();
    expect(store[INSTALLED_KEY]).toBe('1');
  });

  it('prompt(): từ chối thì lời mời đã dùng hết, dải mời tự ẩn; gọi lại trả unavailable', async () => {
    const {win, fire} = fakeWindow({ua: UA.android, media: PHONE});
    const service = new InstallService(win);
    fire('beforeinstallprompt', fakePrompt('dismissed').event);

    expect(await service.prompt()).toBe('dismissed');
    expect(service.showBanner()).toBeFalse();
    expect(await service.prompt()).toBe('unavailable');
  });

  it('sự kiện appinstalled: không mời nữa', () => {
    const {win, fire, store} = fakeWindow({ua: UA.android, media: PHONE});
    const service = new InstallService(win);
    fire('beforeinstallprompt', fakePrompt().event);
    fire('appinstalled');

    expect(service.showBanner()).toBeFalse();
    expect(store[INSTALLED_KEY]).toBe('1');
  });

  it('đang chạy như ứng dụng (display-mode: standalone): không hiện', () => {
    const {win, fire} = fakeWindow({ua: UA.android, media: PHONE, standalone: true});
    const service = new InstallService(win);
    fire('beforeinstallprompt', fakePrompt().event);

    expect(service.standalone()).toBeTrue();
    expect(service.showBanner()).toBeFalse();
  });

  it('iOS mở từ màn hình chính (navigator.standalone): không hiện', () => {
    const {win} = fakeWindow({ua: UA.iosSafari, iosStandalone: true});
    const service = new InstallService(win);
    expect(service.standalone()).toBeTrue();
    expect(service.showBanner()).toBeFalse();
  });

  it('đã bấm ✕ lần trước (cờ trong localStorage): không hiện', () => {
    const {win, fire} = fakeWindow({ua: UA.android, media: PHONE, store: {[INSTALL_DISMISSED_KEY]: '1'}});
    const service = new InstallService(win);
    fire('beforeinstallprompt', fakePrompt().event);
    expect(service.showBanner()).toBeFalse();
  });

  it('dismiss(): ẩn ngay và ghi cờ để lần sau không mời', () => {
    const {win, store} = fakeWindow({ua: UA.iosSafari});
    const service = new InstallService(win);
    expect(service.showBanner()).toBeTrue();

    service.dismiss();

    expect(service.showBanner()).toBeFalse();
    expect(store[INSTALL_DISMISSED_KEY]).toBe('1');
  });

  it('localStorage bị chặn: không ném lỗi, dismiss() vẫn ẩn trong phiên', () => {
    const {win} = fakeWindow({ua: UA.iosSafari, storageThrows: true});
    const service = new InstallService(win);
    expect(service.showBanner()).toBeTrue();
    expect(() => service.dismiss()).not.toThrow();
    expect(service.showBanner()).toBeFalse();
  });

  it('Safari trên iPhone: hiện dải mời (kèm hướng dẫn) dù không có beforeinstallprompt', () => {
    const {win} = fakeWindow({ua: UA.iosSafari});
    const service = new InstallService(win);
    expect(service.ios).toBeTrue();
    expect(service.iosSafari).toBeTrue();
    expect(service.canPrompt()).toBeFalse();
    expect(service.showBanner()).toBeTrue();
  });

  it('Chrome trên iPhone: không hiện (không có mục Thêm vào MH chính để chỉ)', () => {
    const {win} = fakeWindow({ua: UA.iosChrome});
    const service = new InstallService(win);
    expect(service.ios).toBeTrue();
    expect(service.iosSafari).toBeFalse();
    expect(service.showBanner()).toBeFalse();
  });

  it('iPad tự xưng là Mac nhưng có cảm ứng: vẫn nhận ra là iOS Safari', () => {
    const {win} = fakeWindow({ua: UA.iPadOs, touchPoints: 5});
    const service = new InstallService(win);
    expect(service.iosSafari).toBeTrue();
    expect(service.mobile).toBeTrue();
  });

  it('Mac thật (không cảm ứng) với Safari: không phải iOS, không hiện', () => {
    const {win} = fakeWindow({ua: UA.iPadOs, touchPoints: 0});
    const service = new InstallService(win);
    expect(service.ios).toBeFalse();
    expect(service.showBanner()).toBeFalse();
  });
});
