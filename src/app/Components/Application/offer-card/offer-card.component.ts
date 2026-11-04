// Thẻ "Đề nghị làm việc" ở màn chi tiết đơn ứng tuyển.
//
// Vì sao là một thành phần riêng chứ không phải một khối trong application-list:
// thẻ này mang theo đồng hồ đếm ngược, hai khung hỏi lại và một bộ màu trạng
// thái riêng. Để hết trong màn kia thì bảng kiểu của màn vượt ngưỡng 10 kB mà
// Angular đặt cho một thành phần, và màn đó vốn đã chở cả danh sách, bộ lọc,
// tờ CV lẫn lịch sử đơn.
//
// Thành phần này KHÔNG gọi API. Nó nhận một lời đề nghị, hỏi lại cho chắc, rồi
// báo ra ngoài; màn cha giữ số bản của đề nghị và gọi lệnh. Nhờ vậy nó không
// cần biết gì về khoá lạc quan hay về đơn ứng tuyển.

import {CommonModule} from '@angular/common';
import {Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, ViewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslateModule, TranslateService} from '@ngx-translate/core';

import {ApplicationOffer} from '../../../Models/application';

/** Dưới mức này thì hạn trả lời chuyển sang đếm ngược. */
const SOON_MS = 24 * 60 * 60 * 1000;

/**
 * Nhịp chạy lại của đồng hồ đếm ngược.
 *
 * Một phút, không phải một giây: thứ hiển thị là "còn 7 giờ 20 phút", nên nhảy
 * từng giây chỉ để vẽ lại màn hình sáu mươi lần cho một con số không đổi.
 */
const TICK_MS = 60000;

/** Độ dài tối đa của lý do từ chối, theo schema backend. */
const REASON_MAX = 500;

@Component({
  selector: 'app-offer-card',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './offer-card.component.html',
  styleUrl: './offer-card.component.scss'
})
export class OfferCardComponent implements OnChanges, OnDestroy {

  /** Lời đề nghị đang hiện. Màn cha chỉ dựng thẻ này khi đã có một cái. */
  @Input({required: true}) offer!: ApplicationOffer;

  /**
   * Cờ canRespondOffer của backend: đơn đang OFFER, đề nghị SENT và chưa hết hạn.
   *
   * ĐỌC CỜ NÀY cho nút "Chấp nhận", đừng suy từ status: điều kiện còn gồm cả
   * hạn trả lời, mà hạn thì trôi qua trong lúc trang đang mở.
   */
  @Input() canRespond: boolean = false;

  /** Màn cha đang gửi một lệnh đi; khoá mọi nút để không bấm hai lần. */
  @Input() busy: boolean = false;

  @Output() accept = new EventEmitter<void>();
  @Output() decline = new EventEmitter<string>();

  readonly reasonMax: number = REASON_MAX;

  /** Khung hỏi lại trước khi nhận việc. Nhận rồi là đơn sang đã tuyển, không lùi được. */
  acceptOpen: boolean = false;
  /** Khung nhập lý do từ chối. Lý do không bắt buộc. */
  declineOpen: boolean = false;
  declineReason: string = '';

  /**
   * Mốc dùng để đếm ngược, làm mới mỗi phút.
   *
   * Phải là một thuộc tính chứ không phải Date.now() gọi thẳng trong template:
   * gọi thẳng thì con số chỉ đổi khi có việc khác làm Angular vẽ lại, nên đồng
   * hồ đứng im hàng phút rồi nhảy một nhịp lớn.
   */
  now: number = Date.now();
  private tick: ReturnType<typeof setInterval> | null = null;

  // Nhận lời đề nghị là việc không lấy lại được: khi khung hỏi lại mở ra, đưa
  // con trỏ vào chính nó để trình đọc màn hình đọc lời cảnh báo.
  @ViewChild('acceptPanel') set acceptPanel(panel: ElementRef<HTMLElement> | undefined) {
    panel?.nativeElement.focus();
  }

  constructor(private translate: TranslateService) {
  }

  /**
   * Đề nghị vừa đổi: đóng mọi khung đang mở.
   *
   * Màn cha tải lại đơn sau MỌI lệnh ghi, kể cả khi lệnh hỏng — và lỗi hay gặp
   * nhất chính là 409 "đề nghị vừa được cập nhật". Đóng khung lại là đúng việc
   * cần làm: nội dung trong tay vừa cũ đi, bấm lại ngay cũng hỏng tiếp, nên
   * phải để người dùng đọc tờ mới trước.
   */
  ngOnChanges(): void {
    this.closePanels();
    this.syncTick();
  }

  ngOnDestroy(): void {
    this.stopTick();
  }

  /**
   * Chỉ chạy đồng hồ khi còn một hạn trả lời đang trôi. Đề nghị đã có câu trả
   * lời thì không để lại một bộ đếm gõ mãi vào một thẻ không còn gì đổi.
   */
  private syncTick(): void {
    this.now = Date.now();
    if (this.pending) {
      if (!this.tick) {
        this.tick = setInterval(() => {
          this.now = Date.now();
        }, TICK_MS);
      }
      return;
    }
    this.stopTick();
  }

  private stopTick(): void {
    if (this.tick) {
      clearInterval(this.tick);
      this.tick = null;
    }
  }

  /** Đề nghị còn đang chờ trả lời, kể cả khi đã quá hạn nhận. */
  get pending(): boolean {
    return this.offer?.status === 'SENT';
  }

  /** Hết hạn nhận. Vẫn từ chối được — chỉ nút "Chấp nhận" là mất. */
  get expired(): boolean {
    return !!this.offer?.expired && this.pending;
  }

  /**
   * Từ chối được hay không.
   *
   * Rộng hơn canRespondOffer của backend ĐÚNG MỘT trường hợp: đề nghị đã hết
   * hạn thì không nhận được nữa nhưng vẫn từ chối được, và đó là lúc người ta
   * cần nút ấy nhất — để nhà tuyển dụng thôi chờ.
   */
  get canDecline(): boolean {
    return this.canRespond || this.expired;
  }

  /** Viên trạng thái: hết hạn là một mặt riêng của SENT, không phải một giá trị backend. */
  get stateKey(): string {
    return this.expired ? 'EXPIRED' : (this.offer?.status ?? '');
  }

  /** Còn dưới một ngày: đổi hạn trả lời thành đồng hồ đếm ngược. */
  get soon(): boolean {
    const left = this.leftMs;
    return left !== null && left > 0 && left < SOON_MS;
  }

  private get leftMs(): number | null {
    const at = this.offer?.expiresAt;
    if (!at || !this.pending) {
      return null;
    }
    const until = Date.parse(at);
    return Number.isNaN(until) ? null : until - this.now;
  }

  /** "Còn 7 giờ 20 phút" / "Còn 18 phút". Chỉ gọi khi soon là true. */
  get leftText(): string {
    const minutes = Math.max(0, Math.floor((this.leftMs ?? 0) / 60000));
    const hours = Math.floor(minutes / 60);
    return hours
      ? this.translate.instant('apps.offer.leftHours', {hours: hours, minutes: minutes % 60})
      : this.translate.instant('apps.offer.leftMinutes', {minutes: minutes});
  }

  openAccept(): void {
    this.declineOpen = false;
    this.acceptOpen = true;
  }

  openDecline(): void {
    this.acceptOpen = false;
    this.declineOpen = true;
    this.declineReason = '';
  }

  closePanels(): void {
    this.acceptOpen = false;
    this.declineOpen = false;
  }

  sendAccept(): void {
    if (!this.busy) {
      this.accept.emit();
    }
  }

  sendDecline(): void {
    if (!this.busy) {
      this.decline.emit(this.declineReason);
    }
  }

  /** Lương đã định dạng, ví dụ 20.000.000 ₫. */
  get moneyText(): string {
    const value = this.offer?.salary;
    return value == null ? '' : value.toLocaleString(this.locale()) + ' ₫';
  }

  /**
   * Ngày bắt đầu, không giờ.
   *
   * startDate là yyyy-MM-dd TRẦN, không mang múi giờ: đẩy qua new Date(chuỗi)
   * thì trình duyệt đọc nó là nửa đêm UTC và ở múi giờ âm nó lùi một ngày. Tách
   * tay rồi dựng theo lịch máy nên ngày hiện ra đúng ngày backend gửi.
   */
  get startText(): string {
    const value = this.offer?.startDate ?? '';
    const parts = value.split('-');
    if (parts.length !== 3) {
      return value;
    }
    const time = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return Number.isNaN(time.getTime())
      ? value
      : time.toLocaleDateString(this.locale(), {day: '2-digit', month: '2-digit', year: 'numeric'});
  }

  /** Hạn trả lời: mốc này CÓ giờ và múi giờ, nên hiện theo giờ máy người dùng. */
  get expiresText(): string {
    const time = new Date(this.offer?.expiresAt ?? '');
    return Number.isNaN(time.getTime())
      ? ''
      : time.toLocaleString(this.locale(), {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
  }

  private locale(): string {
    return (this.translate.currentLang ?? '').startsWith('en') ? 'en-GB' : 'vi-VN';
  }
}
