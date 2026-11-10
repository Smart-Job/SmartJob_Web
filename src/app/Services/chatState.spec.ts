// Các quy tắc thuần của chat: gộp tin, địa chỉ socket, xử lý lý do đóng và
// con trỏ đã đọc. Không cần mạng, không cần TestBed.

import {ChatBubble, ChatMessage} from '../Models/chat';
import {
  advancePointer,
  advanceSynced,
  chatSocketUrl,
  closeAction,
  mergeMessages,
  newClientMessageId,
  nextReadThrough,
  reconnectDelay,
  toBubble
} from './chatState';

const msg = (id: number, sequence: number, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id: id,
  conversationId: 7,
  sequence: sequence,
  senderId: 42,
  clientMessageId: 'uuid-' + id,
  content: 'tin ' + id,
  createdAt: '2026-11-10T03:00:00Z',
  ...extra
});

const pending = (clientMessageId: string, order: number, status: ChatBubble['status'] = 'pending'): ChatBubble => ({
  id: 0,
  conversationId: 7,
  sequence: 0,
  senderId: 42,
  clientMessageId: clientMessageId,
  content: 'đang gửi',
  createdAt: '2026-11-10T03:00:00Z',
  status: status,
  key: 'c' + clientMessageId,
  localOrder: order
});

describe('chatState — gộp tin', () => {

  it('một tin tới cả qua POST lẫn WebSocket chỉ hiện một lần', () => {
    const viaPost = mergeMessages([], [msg(25, 1)]);
    const viaSocket = mergeMessages(viaPost, [msg(25, 1)]);
    expect(viaSocket.length).toBe(1);
    expect(viaSocket[0].id).toBe(25);
  });

  it('sắp theo sequence dù tới lộn xộn', () => {
    const list = mergeMessages([], [msg(3, 3), msg(1, 1)]);
    const merged = mergeMessages(list, [msg(2, 2)]);
    expect(merged.map(row => row.sequence)).toEqual([1, 2, 3]);
  });

  it('bong bóng đang gửi được thay bằng bản đã lưu cùng clientMessageId', () => {
    const list = [toBubble(msg(1, 1)), pending('ABC-def', 1)];
    const merged = mergeMessages(list, [msg(2, 2, {clientMessageId: 'abc-DEF'})]);
    expect(merged.length).toBe(2);
    expect(merged.every(row => row.status === 'sent')).toBeTrue();
  });

  it('tin chưa lưu luôn nằm sau tin đã lưu, theo thứ tự tạo', () => {
    const list = [pending('b', 2), pending('a', 1, 'failed')];
    const merged = mergeMessages(list, [msg(9, 9)]);
    expect(merged.map(row => row.key)).toEqual(['m9', 'ca', 'cb']);
  });

  it('không có gì mới thì trả lại đúng mảng cũ', () => {
    const list = [toBubble(msg(1, 1))];
    expect(mergeMessages(list, [])).toBe(list);
  });

  it('con trỏ đồng bộ dừng ở chỗ hổng sequence', () => {
    const list = mergeMessages([], [msg(1, 1), msg(2, 2), msg(5, 5)]);
    expect(advanceSynced(0, list)).toBe(2);
    expect(advanceSynced(2, mergeMessages(list, [msg(3, 3), msg(4, 4)]))).toBe(5);
  });
});

describe('chatState — địa chỉ WebSocket', () => {

  it('https sang wss, bỏ /api/v1/, thêm /ws/chat', () => {
    expect(chatSocketUrl('https://api.phhjob.click/api/v1/')).toBe('wss://api.phhjob.click/ws/chat');
  });

  it('http sang ws, giữ cổng', () => {
    expect(chatSocketUrl('http://localhost:8080/api/v1/')).toBe('ws://localhost:8080/ws/chat');
    expect(chatSocketUrl('http://localhost:8080/api/v1')).toBe('ws://localhost:8080/ws/chat');
  });

  it('giữ tiền tố đường dẫn khi backend nằm sau một đường dẫn con', () => {
    expect(chatSocketUrl('https://x.example/be/api/v1/')).toBe('wss://x.example/be/ws/chat');
  });

  it('API_URL tương đối thì dựa vào origin của trang', () => {
    expect(chatSocketUrl('/api/v1/', 'https://web.example')).toBe('wss://web.example/ws/chat');
  });

  it('suy ra lúc chạy từ giá trị đã điền vào chỗ giữ chỗ của Docker', () => {
    const placeholder = '__API_BASE_URL__/api/v1/';
    const filled = placeholder.replace('__API_BASE_URL__', 'https://api.other.example');
    expect(chatSocketUrl(filled)).toBe('wss://api.other.example/ws/chat');
  });
});

describe('chatState — lý do đóng socket', () => {

  it('TOKEN_EXPIRED thì làm mới token', () => {
    expect(closeAction(1008, 'TOKEN_EXPIRED', false)).toBe('refresh');
  });

  it('ACCOUNT_UNAVAILABLE và TOO_MANY_CONNECTIONS thì dừng hẳn', () => {
    expect(closeAction(1008, 'ACCOUNT_UNAVAILABLE', false)).toBe('stop-account');
    expect(closeAction(1008, 'TOO_MANY_CONNECTIONS', false)).toBe('stop-too-many');
  });

  it('AUTH bị từ chối thì xác thực lại (có giới hạn)', () => {
    expect(closeAction(1008, 'INVALID_AUTH_OR_FRAME', false)).toBe('reauth');
    expect(closeAction(1008, 'AUTH_REQUIRED', false)).toBe('reauth');
  });

  it('mất kết nối thường thì thử lại', () => {
    expect(closeAction(1008, 'HEARTBEAT_TIMEOUT', false)).toBe('retry');
    expect(closeAction(1008, 'AUTH_CHECK_UNAVAILABLE', false)).toBe('retry');
    expect(closeAction(1006, '', false)).toBe('retry');
  });

  it('tự mình đóng thì không làm gì', () => {
    expect(closeAction(1000, 'logout', true)).toBe('none');
  });

  it('backoff 1s → 2s → 5s → 10s rồi giữ 10s', () => {
    expect([0, 1, 2, 3, 4, 9].map(reconnectDelay)).toEqual([1000, 2000, 5000, 10000, 10000, 10000]);
  });
});

describe('chatState — con trỏ đã đọc', () => {

  it('chỉ gửi khi tiến lên', () => {
    expect(nextReadThrough(3, 0, 5)).toBe(5);
    expect(nextReadThrough(5, 0, 5)).toBeNull();
    expect(nextReadThrough(5, 0, 4)).toBeNull();
  });

  it('không gửi lại khi đang có lệnh bằng hoặc lớn hơn', () => {
    expect(nextReadThrough(0, 6, 6)).toBeNull();
    expect(nextReadThrough(0, 6, 7)).toBe(7);
  });

  it('không gửi sequence vô nghĩa', () => {
    expect(nextReadThrough(0, 0, 0)).toBeNull();
    expect(nextReadThrough(0, 0, NaN)).toBeNull();
  });

  it('câu trả lời về trễ không kéo lùi con trỏ', () => {
    expect(advancePointer(8, 5)).toBe(8);
    expect(advancePointer(5, 8)).toBe(8);
  });
});

describe('chatState — UUID', () => {

  const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  it('tạo UUID v4, mỗi lần một khác', () => {
    const a = newClientMessageId();
    const b = newClientMessageId();
    expect(a).toMatch(V4);
    expect(a).not.toBe(b);
  });

  it('vẫn tạo được khi không có crypto.randomUUID', () => {
    const original = crypto.randomUUID;
    try {
      (crypto as any).randomUUID = undefined;
      expect(newClientMessageId()).toMatch(V4);
    } finally {
      (crypto as any).randomUUID = original;
    }
  });
});
