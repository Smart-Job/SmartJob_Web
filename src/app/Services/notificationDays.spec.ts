// Gom thông báo theo ngày lịch của máy: Hôm nay, Hôm qua, rồi từng ngày.

import {groupByDay} from './notificationDays';

// Dựng mốc theo giờ máy, để kiểm thử đúng ở mọi múi giờ.
const at = (day: number, hour: number) => new Date(2026, 10, day, hour, 0, 0).toISOString();
const row = (id: number, createdAt: string) => ({id, createdAt});

describe('notificationDays', () => {
  const now = new Date(2026, 10, 8, 9, 0, 0);

  it('chia theo ngày lịch, giữ thứ tự mới trước', () => {
    const groups = groupByDay([
      row(1, at(8, 8)), row(2, at(8, 1)), row(3, at(7, 23)), row(4, at(2, 10)), row(5, at(2, 9))
    ], now);
    expect(groups.map(group => group.kind)).toEqual(['today', 'yesterday', 'date']);
    expect(groups.map(group => group.rows.map(item => item.id))).toEqual([[1, 2], [3], [4, 5]]);
    expect(groups[2].date.getDate()).toBe(2);
  });

  it('23 giờ đêm qua là hôm qua, dù mới cách hai tiếng', () => {
    const groups = groupByDay([row(1, at(7, 23))], new Date(2026, 10, 8, 1, 0, 0));
    expect(groups[0].kind).toBe('yesterday');
  });

  it('ngày hỏng đi theo nhóm ngay trước nó', () => {
    const groups = groupByDay([row(1, at(8, 8)), row(2, 'hỏng')], now);
    expect(groups.length).toBe(1);
    expect(groups[0].rows.length).toBe(2);
  });

  it('danh sách rỗng thì không có nhóm nào', () => {
    expect(groupByDay([], now)).toEqual([]);
  });
});
