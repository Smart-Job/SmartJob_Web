// Phần thuần của chat: không gọi mạng, không giữ trạng thái. Tách riêng để
// thử được từng quy tắc mà không phải dựng cả kết nối.

import {ChatBubble, ChatMessage} from '../Models/chat';

/** Backend giới hạn nội dung 1..4000 ký tự sau khi bỏ khoảng trắng hai đầu. */
export const CHAT_MAX_LENGTH = 4000;

/** Nối lại sau 1s → 2s → 5s → 10s, rồi giữ 10s. */
export const RECONNECT_STEPS_MS = [1000, 2000, 5000, 10000];

export function reconnectDelay(attempt: number): number {
  return RECONNECT_STEPS_MS[Math.min(Math.max(attempt, 0), RECONNECT_STEPS_MS.length - 1)];
}

/**
 * Địa chỉ WebSocket, suy ra LÚC CHẠY từ API_URL.
 *
 * API_URL trong image Docker là '__API_BASE_URL__/api/v1/' và chỉ được điền
 * khi container khởi động, nên không được ghi cứng host ở đâu cả.
 *   https://api.x/api/v1/ → wss://api.x/ws/chat
 *   http://localhost:8080/api/v1/ → ws://localhost:8080/ws/chat
 * API_URL tương đối ('/api/v1/') thì lấy origin của trang.
 */
export function chatSocketUrl(apiUrl: string, origin?: string): string {
  let base = (apiUrl ?? '').trim().replace(/\/+$/, '').replace(/\/api\/v1$/i, '').replace(/\/+$/, '');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(base)) {
    const page = (origin ?? (typeof location !== 'undefined' ? location.origin : '')).replace(/\/+$/, '');
    base = page + (base && !base.startsWith('/') ? '/' : '') + base;
  }
  base = base.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
  return base + '/ws/chat';
}

/** Việc phải làm khi socket đóng, theo mục 6 của tài liệu backend. */
export type CloseAction = 'refresh' | 'reauth' | 'stop-account' | 'stop-too-many' | 'retry' | 'none';

export function closeAction(code: number, reason: string | undefined | null, intentional: boolean): CloseAction {
  if (intentional) {
    return 'none';
  }
  if (code === 1008) {
    switch (reason) {
      case 'TOKEN_EXPIRED':
        return 'refresh';
      case 'INVALID_AUTH_OR_FRAME':
      case 'AUTH_REQUIRED':
        return 'reauth';
      case 'ACCOUNT_UNAVAILABLE':
        return 'stop-account';
      case 'TOO_MANY_CONNECTIONS':
        return 'stop-too-many';
      default:
        // HEARTBEAT_TIMEOUT, TRANSPORT_ERROR, CONNECTION_CLOSED,
        // AUTH_CHECK_UNAVAILABLE và mọi lý do lạ: chờ rồi thử lại.
        return 'retry';
    }
  }
  return 'retry';
}

/** UUID v4 cho clientMessageId. randomUUID chỉ có trên HTTPS/localhost. */
export function newClientMessageId(): string {
  const c: Crypto | undefined = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c && typeof c.randomUUID === 'function') {
    return c.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') {
    c.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const sameKey = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function toBubble(message: ChatMessage): ChatBubble {
  return {...message, status: 'sent', key: 'm' + message.id};
}

/**
 * Gộp tin đã lưu vào danh sách đang hiện.
 *
 * - Cùng id thì chỉ giữ một bản: POST và WebSocket có thể cùng mang một tin.
 * - Bong bóng đang gửi/hỏng có cùng clientMessageId thì được thay bằng bản đã
 *   lưu, nên tin của mình không bao giờ hiện hai lần.
 * - Tin đã lưu xếp theo sequence; tin chưa lưu xếp sau cùng, theo thứ tự tạo.
 */
export function mergeMessages(list: ChatBubble[], incoming: ChatMessage[]): ChatBubble[] {
  if (!incoming.length) {
    return list;
  }
  const byId = new Map<number, ChatBubble>();
  const local: ChatBubble[] = [];
  for (const row of list) {
    if (row.status === 'sent') {
      byId.set(row.id, row);
    } else {
      local.push(row);
    }
  }
  let unsaved = local;
  for (const message of incoming) {
    if (!message || typeof message.id !== 'number') {
      continue;
    }
    byId.set(message.id, toBubble(message));
    unsaved = unsaved.filter(row => !sameKey(row.clientMessageId, message.clientMessageId));
  }
  const saved = Array.from(byId.values()).sort((a, b) => a.sequence - b.sequence || a.id - b.id);
  const pending = [...unsaved].sort((a, b) => (a.localOrder ?? 0) - (b.localOrder ?? 0));
  return [...saved, ...pending];
}

/** Sequence lớn nhất của các tin đã lưu đang hiện; 0 khi chưa có tin nào. */
export function lastSavedSequence(list: ChatBubble[]): number {
  let max = 0;
  for (const row of list) {
    if (row.status === 'sent' && row.sequence > max) {
      max = row.sequence;
    }
  }
  return max;
}

/**
 * Con trỏ đã đọc chỉ tiến. Trả về throughSequence nên gửi, hoặc null khi không
 * cần gửi: đã đọc tới đó rồi, hoặc đang có lệnh gửi một số bằng/lớn hơn.
 */
export function nextReadThrough(current: number, inFlight: number, through: number): number | null {
  if (!Number.isFinite(through) || through <= 0) {
    return null;
  }
  return through > Math.max(current || 0, inFlight || 0) ? through : null;
}

/** Áp một con trỏ đọc mới: không bao giờ lùi, kể cả khi câu trả lời về trễ. */
export function advancePointer(current: number, next: number): number {
  return Math.max(current || 0, next || 0);
}

/**
 * Đẩy con trỏ "đã đồng bộ liền mạch" lên qua mọi sequence nối tiếp đang có.
 * Gặp chỗ hổng thì dừng ở đó: phần sau chỗ hổng chưa được coi là đủ.
 */
export function advanceSynced(synced: number, list: ChatBubble[]): number {
  const have = new Set<number>();
  for (const row of list) {
    if (row.status === 'sent') {
      have.add(row.sequence);
    }
  }
  let at = synced || 0;
  while (have.has(at + 1)) {
    at++;
  }
  return at;
}
