// Chuông thông báo trên thanh đầu trang: huy hiệu số chưa đọc và bảng danh
// sách mở ra từ nó.
//
// Thành phần này KHÔNG giữ dữ liệu. Danh sách, số chưa đọc và kết nối realtime
// đều nằm ở NotificationHub — một bản duy nhất cho cả ứng dụng. Thanh menu
// được dựng lại ở mỗi lần chuyển màn, nên nếu chuông tự giữ dữ liệu thì mỗi
// lần chuyển trang là mất hết và mở thêm một kết nối mới.

import {CommonModule} from '@angular/common';
import {Component, computed, ElementRef, HostListener, OnInit, ViewChild} from '@angular/core';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {NotificationItem, NotificationTargetType} from '../../../Models/notification';
import {DayGroup, groupByDay} from '../../../Services/notificationDays';
import {NotificationHub} from '../../../Services/notificationHub';

/** Quá số này thì huy hiệu thôi đếm chính xác, vì chỗ chỉ đủ hai chữ số. */
const BADGE_MAX = 99;

const MINUTE = 60000;
const HOUR = 3600000;
const DAY = 86400000;

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.scss'
})
export class NotificationBellComponent implements OnInit {

  open: boolean = false;

  /** Loại thông báo ứng viên nhận được; SUBSCRIPTION và POST là của nhà tuyển dụng. */
  readonly types: NotificationTargetType[] = ['APPLICATION', 'INTERVIEW'];

  @ViewChild('box') box?: ElementRef<HTMLElement>;

  constructor(public hub: NotificationHub, private translate: TranslateService) {
  }

  /**
   * Thông báo chia theo ngày. computed chỉ tính lại khi danh sách trong hub
   * đổi, không tính lại mỗi vòng kiểm tra thay đổi của thanh menu.
   */
  readonly groups = computed(() => groupByDay(this.hub.items(), new Date()));

  /** Tên nhóm: "Hôm nay", "Hôm qua", hoặc "Thứ Hai, 02/11". */
  dayText(group: DayGroup<NotificationItem>): string {
    if (group.kind === 'today') {
      return this.translate.instant('notif.today');
    }
    if (group.kind === 'yesterday') {
      return this.translate.instant('notif.yesterday');
    }
    const english = (this.translate.currentLang ?? '').startsWith('en');
    // Năm chỉ ghi khi khác năm nay: "Thứ Hai, 02/11" đọc nhanh hơn khi ai
    // cũng biết là năm nào.
    const options: Intl.DateTimeFormatOptions = {weekday: 'long', day: '2-digit', month: '2-digit'};
    if (group.date.getFullYear() !== new Date().getFullYear()) {
      options.year = 'numeric';
    }
    return group.date.toLocaleDateString(english ? 'en-GB' : 'vi-VN', options);
  }

  trackGroup(_: number, group: DayGroup<NotificationItem>): string {
    return group.key;
  }

  ngOnInit() {
    // Gọi mỗi lần thanh menu được dựng; hub tự bỏ qua lần thứ hai trở đi.
    this.hub.start();
  }

  get badge(): string {
    const count = this.hub.unreadCount();
    return count > BADGE_MAX ? BADGE_MAX + '+' : String(count);
  }

  toggle(): void {
    this.open = !this.open;
    // Mở bảng mà dòng realtime đang đứt thì danh sách trên màn có thể đã cũ:
    // lấy lại cho chắc. Còn đang nối thì nó vốn đã đúng tới từng giây.
    if (this.open && !this.hub.live()) {
      this.hub.reload();
    }
  }

  // Dùng pointerdown chứ không dùng click: nút avatar cạnh bên chặn lan truyền
  // của click để thanh menu tự xử lý, nên nghe click thì bấm sang nút đó bảng
  // này không biết mà đóng.
  @HostListener('document:pointerdown', ['$event'])
  onOutside(event: Event): void {
    if (!this.open) {
      return;
    }
    if (!this.box?.nativeElement.contains(event.target as Node)) {
      this.open = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open = false;
  }

  /** Đang lọc thì hộp thư trống nghĩa là "không có gì khớp", không phải "chưa có gì". */
  get filtered(): boolean {
    return this.hub.unreadOnly() || !!this.hub.targetType();
  }

  toggleUnread(): void {
    this.hub.setFilter(!this.hub.unreadOnly(), this.hub.targetType());
  }

  /** Hai loại loại trừ nhau: bấm lại loại đang bật là bỏ lọc theo loại. */
  toggleType(type: NotificationTargetType): void {
    this.hub.setFilter(this.hub.unreadOnly(), this.hub.targetType() === type ? null : type);
  }

  pick(item: NotificationItem): void {
    this.open = false;
    this.hub.open(item);
  }

  /** Xoá không được đóng bảng và không được tính là đã bấm vào thông báo. */
  drop(event: Event, item: NotificationItem): void {
    event.stopPropagation();
    this.hub.remove(item);
  }

  /**
   * "5 phút trước" thay vì một dấu thời gian đầy đủ: thông báo đáng đọc là
   * thông báo vừa tới, mà cái đó thì khoảng cách nói rõ hơn ngày tháng.
   */
  timeText(value: string): string {
    const time = new Date(value).getTime();
    if (Number.isNaN(time)) {
      return '';
    }
    const gap = Date.now() - time;

    if (gap < MINUTE) {
      return this.translate.instant('notif.justNow');
    }
    if (gap < HOUR) {
      return this.translate.instant('notif.minutes', {count: Math.floor(gap / MINUTE)});
    }
    if (gap < DAY) {
      return this.translate.instant('notif.hours', {count: Math.floor(gap / HOUR)});
    }
    if (gap < 7 * DAY) {
      return this.translate.instant('notif.days', {count: Math.floor(gap / DAY)});
    }
    // Quá một tuần thì khoảng cách thành vô nghĩa ("37 ngày trước"), lúc đó
    // ngày tháng mới là thứ đọc được.
    return new Date(time).toLocaleDateString(
      (this.translate.currentLang ?? '').startsWith('en') ? 'en-GB' : 'vi-VN',
      {day: '2-digit', month: '2-digit', year: 'numeric'});
  }
}
