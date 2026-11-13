// Cài SmartJob như ứng dụng (PWA): bắt lời mời cài đặt của trình duyệt và quyết
// định khi nào được mời người dùng.
//
// Phải là singleton (providedIn: 'root') như ToastService: sự kiện
// `beforeinstallprompt` chỉ đến MỘT lần mỗi lượt tải trang, nên phải có đúng một
// nơi giữ nó, rồi cả dải mời cài lẫn trang /cai-dat-ung-dung cùng đọc ra.

import {computed, Injectable, signal} from '@angular/core';
import {isStandaloneDisplay} from '../../pwa';

/** Sự kiện riêng của Chromium; TypeScript chưa có kiểu sẵn. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform?: string}>;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

export const INSTALL_DISMISSED_KEY = 'smartjob.installBanner.dismissed';
export const INSTALLED_KEY = 'smartjob.app.installed';

function readFlag(win: Window, key: string): boolean {
  try {
    return win.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(win: Window, key: string): void {
  try {
    win.localStorage.setItem(key, '1');
  } catch {
    // Trình duyệt chặn lưu trữ (chế độ riêng tư...): chỉ nhớ trong phiên này.
  }
}

function matches(win: Window, query: string): boolean {
  try {
    return !!win.matchMedia && win.matchMedia(query).matches;
  } catch {
    return false;
  }
}

/** iPhone, iPod, iPad — kể cả iPad đời mới tự xưng là máy Mac. */
export function detectIos(win: Window): boolean {
  const nav = win.navigator;
  const ua = nav.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) {
    return true;
  }
  return /Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1;
}

/**
 * Safari thật trên iOS. Chrome, Firefox, Edge, trình duyệt nhúng của Facebook,
 * Zalo... trên iOS cũng mang chữ "Safari" trong userAgent nhưng không có (hoặc
 * giấu kỹ) mục "Thêm vào MH chính", nên chỉ hướng dẫn trên Safari.
 */
export function detectIosSafari(win: Window): boolean {
  const ua = win.navigator.userAgent || '';
  return detectIos(win) && /Safari\//.test(ua)
    && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|YaBrowser|FBAN|FBAV|Instagram|Line\/|Zalo|DuckDuckGo/i.test(ua);
}

/** Điện thoại hay máy tính bảng: màn cảm ứng nhỏ, hoặc trình duyệt tự nhận là di động. */
export function detectMobile(win: Window): boolean {
  const nav = win.navigator as Navigator & {userAgentData?: {mobile?: boolean}};
  if (nav.userAgentData?.mobile === true) {
    return true;
  }
  if (matches(win, '(pointer: coarse)') && matches(win, '(max-width: 820px)')) {
    return true;
  }
  return /Android|iPhone|iPod|Mobile/i.test(nav.userAgent || '') || detectIos(win);
}

@Injectable({providedIn: 'root', useFactory: () => new InstallService(window)})
export class InstallService {

  /** Đang chạy như ứng dụng đã cài. */
  readonly standalone = signal(false);
  readonly ios: boolean;
  readonly iosSafari: boolean;
  readonly mobile: boolean;

  /** Lời mời cài của trình duyệt (Android/Chrome/Edge), dùng được đúng một lần. */
  private readonly deferred = signal<BeforeInstallPromptEvent | null>(null);
  private readonly installed = signal(false);
  private readonly dismissed = signal(false);

  readonly canPrompt = computed(() => this.deferred() !== null);

  /**
   * Dải mời cài ở đáy màn hình. Chỉ hiện khi đủ CẢ BỐN điều kiện:
   * điện thoại; chưa chạy như ứng dụng và chưa cài; người dùng chưa tắt nó;
   * và thật sự cài được — có lời mời của trình duyệt, hoặc là Safari iOS (khi
   * đó hiện hướng dẫn). Máy tính để bàn không bao giờ thấy.
   */
  readonly showBanner = computed(() =>
    this.mobile
    && !this.standalone()
    && !this.installed()
    && !this.dismissed()
    && (this.canPrompt() || this.iosSafari));

  constructor(private readonly win: Window) {
    this.ios = detectIos(win);
    this.iosSafari = detectIosSafari(win);
    this.mobile = detectMobile(win);
    this.standalone.set(isStandaloneDisplay(win));
    this.installed.set(readFlag(win, INSTALLED_KEY));
    this.dismissed.set(readFlag(win, INSTALL_DISMISSED_KEY));

    win.addEventListener('beforeinstallprompt', (event: Event) => {
      // Chặn thanh mời mặc định của Chrome; ta tự mời đúng lúc, đúng chỗ.
      event.preventDefault();
      this.deferred.set(event as BeforeInstallPromptEvent);
      // Có lời mời nghĩa là trình duyệt thấy app CHƯA được cài (gỡ rồi cài lại).
      this.installed.set(false);
    });
    win.addEventListener('appinstalled', () => this.markInstalled());

    try {
      win.matchMedia?.('(display-mode: standalone)')
        ?.addEventListener?.('change', (e: MediaQueryListEvent) => this.standalone.set(e.matches));
    } catch {
      // Trình duyệt cũ không có addEventListener trên MediaQueryList: bỏ qua.
    }
  }

  /** Mở hộp cài đặt của trình duyệt. Không có lời mời thì trả 'unavailable'. */
  async prompt(): Promise<InstallOutcome> {
    const event = this.deferred();
    if (!event) {
      return 'unavailable';
    }
    // Lời mời chỉ gọi được một lần, dù người dùng đồng ý hay không.
    this.deferred.set(null);
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === 'accepted') {
        this.markInstalled();
      }
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }

  /** Bấm ✕ trên dải mời: không mời lại nữa. */
  dismiss(): void {
    this.dismissed.set(true);
    writeFlag(this.win, INSTALL_DISMISSED_KEY);
  }

  private markInstalled(): void {
    this.installed.set(true);
    this.deferred.set(null);
    writeFlag(this.win, INSTALLED_KEY);
  }
}
