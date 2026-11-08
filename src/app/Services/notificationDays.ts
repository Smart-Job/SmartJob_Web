// Chia danh sách thông báo theo ngày: Hôm nay, Hôm qua, rồi từng ngày cụ thể.
//
// "3 giờ trước" trên từng dòng nói được mỗi dòng cách đây bao lâu, nhưng
// không nói được dòng nào cùng một buổi với dòng nào. Mở chuông sau một kỳ
// nghỉ, người ta cần biết đâu là chuyện mới hôm nay, đâu là chuyện tuần trước.

export type DayKind = 'today' | 'yesterday' | 'date';

export interface DayGroup<T> {
  /** yyyy-m-d theo lịch máy người dùng, dùng làm trackBy. */
  key: string;
  kind: DayKind;
  /** Nửa đêm đầu ngày của nhóm, theo giờ máy. */
  date: Date;
  rows: T[];
}

function dayKey(value: Date): string {
  return value.getFullYear() + '-' + (value.getMonth() + 1) + '-' + value.getDate();
}

/**
 * Gom thông báo theo ngày LỊCH của máy người dùng, giữ nguyên thứ tự backend
 * trả về (mới trước). Chia theo ngày lịch chứ không theo "24 giờ": thông báo
 * lúc 23 giờ đêm qua là của hôm qua, dù mới cách đây hai tiếng.
 *
 * Dòng có createdAt hỏng thì đi theo nhóm ngay trước nó, không lập một nhóm
 * không tên.
 */
export function groupByDay<T extends {createdAt: string}>(rows: T[], now: Date): DayGroup<T>[] {
  const today = dayKey(now);
  const yesterdayAt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterday = dayKey(yesterdayAt);

  const groups: DayGroup<T>[] = [];
  for (const row of rows) {
    const at = new Date(row.createdAt);
    if (Number.isNaN(at.getTime())) {
      if (groups.length) {
        groups[groups.length - 1].rows.push(row);
      } else {
        groups.push({key: today, kind: 'today', date: new Date(now.getFullYear(), now.getMonth(), now.getDate()), rows: [row]});
      }
      continue;
    }
    const key = dayKey(at);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.rows.push(row);
      continue;
    }
    // Backend xếp mới trước, nhưng "Xem thêm" nối trang sau vào đuôi: một ngày
    // có thể đã có nhóm ở xa hơn phía trên nếu dữ liệu không thật sự có thứ tự.
    const earlier = groups.find(group => group.key === key);
    if (earlier) {
      earlier.rows.push(row);
      continue;
    }
    groups.push({
      key: key,
      kind: key === today ? 'today' : key === yesterday ? 'yesterday' : 'date',
      date: new Date(at.getFullYear(), at.getMonth(), at.getDate()),
      rows: [row]
    });
  }
  return groups;
}
