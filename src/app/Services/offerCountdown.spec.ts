// Đếm ngược hạn trả lời: chia ngày/giờ/phút, ngưỡng gấp 24 giờ, và hết hạn
// theo cả cờ backend lẫn đồng hồ.

import {offerLeft, offerLeftKey} from './offerCountdown';

const NOW = Date.parse('2026-11-08T00:00:00Z');
const plus = (ms: number) => new Date(NOW + ms).toISOString();
const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('offerCountdown', () => {

  it('còn nhiều ngày: nói ngày và giờ, chưa gấp', () => {
    const left = offerLeft(plus(2 * DAY + 5 * HOUR + 30 * MIN), NOW)!;
    expect(left).toEqual(jasmine.objectContaining({expired: false, urgent: false, days: 2, hours: 5, minutes: 30}));
    expect(offerLeftKey(left)).toEqual({key: 'apps.offer.leftDays', params: {days: 2, hours: 5}});
  });

  it('dưới 24 giờ: chuyển giọng gấp, nói giờ và phút', () => {
    const left = offerLeft(plus(7 * HOUR + 20 * MIN + 59000), NOW)!;
    expect(left.urgent).toBeTrue();
    expect(offerLeftKey(left)).toEqual({key: 'apps.offer.leftHours', params: {hours: 7, minutes: 20}});
  });

  it('đúng 24 giờ chưa tính là gấp', () => {
    expect(offerLeft(plus(DAY), NOW)!.urgent).toBeFalse();
  });

  it('dưới một giờ: chỉ còn phút, làm tròn xuống', () => {
    const left = offerLeft(plus(59000), NOW)!;
    expect(offerLeftKey(left)).toEqual({key: 'apps.offer.leftMinutes', params: {minutes: 0}});
  });

  it('quá hạn theo đồng hồ, hoặc backend đã báo expired: "Đã hết hạn"', () => {
    expect(offerLeft(plus(-MIN), NOW)!.expired).toBeTrue();
    expect(offerLeft(plus(3 * DAY), NOW, true)!.expired).toBeTrue();
    expect(offerLeftKey(offerLeft(plus(0), NOW)!).key).toBe('apps.offer.leftExpired');
  });

  it('không có hạn đọc được: null', () => {
    expect(offerLeft(null, NOW)).toBeNull();
    expect(offerLeft('không phải ngày', NOW)).toBeNull();
  });
});
