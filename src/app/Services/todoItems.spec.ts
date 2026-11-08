// Luật chọn và luật xếp của bảng "Việc cần làm".

import {Application} from '../Models/application';
import {Interview} from '../Models/interview';
import {buildTodo} from './todoItems';

const NOW = Date.parse('2026-11-08T00:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const iso = (ms: number) => new Date(NOW + ms).toISOString();

const app = (id: number, status: string, extra: Partial<Application> = {}): Application => ({
  id, status, postTitle: 'Tin ' + id, statusChangedAt: iso(-DAY), company: {name: 'Cty', tradeName: null},
  ...extra
} as unknown as Application);

const interview = (id: number, applicationId: number, extra: Partial<Interview> = {}): Interview => ({
  id, applicationId, status: 'SCHEDULED', scheduledAt: iso(DAY), post: {id: 1, title: 'PV ' + id},
  company: null, roundTitle: null, pendingRescheduleRequest: null, ...extra
} as unknown as Interview);

describe('todoItems', () => {

  it('xếp đề nghị trước (hạn gần nhất trước), rồi phỏng vấn, rồi đơn vừa đổi', () => {
    const offers = [
      app(1, 'OFFER', {offer: {status: 'SENT', expiresAt: iso(3 * DAY), expired: false} as never}),
      app(2, 'OFFER', {offer: {status: 'SENT', expiresAt: iso(DAY / 2), expired: false} as never})
    ];
    const items = buildTodo([interview(9, 5)], offers, [app(6, 'REVIEWING')], NOW);
    expect(items.map(item => item.kind + item.id)).toEqual(['offer2', 'offer1', 'interview9', 'changed6']);
    expect(items[0].left!.urgent).toBeTrue();
    expect(items[0].link).toEqual(['/applications', 2]);
    expect(items[2].link).toEqual(['/interviews', 9]);
  });

  it('bỏ đề nghị đã trả lời, chi tiết hỏng, và đơn OFFER chưa có nội dung', () => {
    const offers = [
      app(1, 'OFFER', {offer: {status: 'ACCEPTED', expiresAt: iso(DAY)} as never}),
      null,
      app(3, 'OFFER')
    ];
    expect(buildTodo([], offers, [], NOW)).toEqual([]);
  });

  it('bỏ buổi đang chờ nhà tuyển dụng trả lời lời xin đổi giờ', () => {
    const waiting = interview(1, 1, {pendingRescheduleRequest: {status: 'PENDING'} as never});
    expect(buildTodo([waiting], [], [], NOW)).toEqual([]);
  });

  it('đơn vừa đổi: chỉ trong 7 ngày, bỏ APPLIED/WITHDRAWN và đơn đã có ở nhóm trên, tối đa 3', () => {
    const recent = [
      app(1, 'APPLIED'), app(2, 'WITHDRAWN'), app(3, 'REJECTED', {statusChangedAt: iso(-8 * DAY)}),
      app(4, 'INTERVIEW'), app(5, 'REVIEWING', {statusChangedAt: iso(-2 * DAY)}),
      app(6, 'REVIEWING', {statusChangedAt: iso(-3 * DAY)}), app(7, 'HIRED', {statusChangedAt: iso(-4 * DAY)}),
      app(8, 'REJECTED', {statusChangedAt: iso(-1000)})
    ];
    const items = buildTodo([interview(20, 4)], [], recent, NOW);
    expect(items.filter(item => item.kind === 'changed').map(item => item.id)).toEqual([8, 5, 6]);
  });
});
