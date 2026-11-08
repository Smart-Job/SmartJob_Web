// Vạch tiến trình: đơn đang mở đứng đúng bước, đơn đã dừng đọc lịch sử để
// biết dừng ở đâu, và không có lịch sử thì không đoán.

import {ApplicationHistory} from '../Models/application';
import {reachedStep, trackStates} from './applicationTrack';

const step = (fromStatus: string | null, toStatus: string | null): ApplicationHistory => ({
  id: 1, action: 'STATUS_CHANGED', fromStatus: fromStatus as never, toStatus: toStatus as never,
  actorType: null, actorName: null, reasonCode: null, note: null, createdAt: '2026-11-01T00:00:00Z'
});

describe('applicationTrack', () => {

  it('đơn đang mở: bước hiện tại là "now", trước đó là "done"', () => {
    expect(trackStates('INTERVIEW', null)).toEqual(['done', 'done', 'now', 'next', 'next']);
    expect(trackStates('APPLIED', null)).toEqual(['now', 'next', 'next', 'next', 'next']);
    expect(trackStates('HIRED', null)).toEqual(['done', 'done', 'done', 'done', 'now']);
  });

  it('bị từ chối sau phỏng vấn: dừng ở INTERVIEW, kể cả khi chỉ fromStatus nói điều đó', () => {
    const histories = [step(null, 'APPLIED'), step('APPLIED', 'REVIEWING'), step('INTERVIEW', 'REJECTED')];
    expect(reachedStep('REJECTED', histories)).toBe(2);
    expect(trackStates('REJECTED', histories)).toEqual(['done', 'done', 'stop', 'next', 'next']);
  });

  it('tự rút từ bước đề nghị: dừng ở OFFER', () => {
    const histories = [step('REVIEWING', 'INTERVIEW'), step('INTERVIEW', 'OFFER'), step('OFFER', 'WITHDRAWN')];
    expect(trackStates('WITHDRAWN', histories)).toEqual(['done', 'done', 'done', 'stop', 'next']);
  });

  it('đã dừng, lịch sử rỗng: ít nhất đã qua bước nộp', () => {
    expect(trackStates('REJECTED', [])).toEqual(['stop', 'next', 'next', 'next', 'next']);
  });

  it('đã dừng mà không có lịch sử (hàng danh sách): không đoán bước nào', () => {
    expect(reachedStep('REJECTED', null)).toBe(-1);
    expect(trackStates('WITHDRAWN', null)).toEqual(['next', 'next', 'next', 'next', 'next']);
  });
});
