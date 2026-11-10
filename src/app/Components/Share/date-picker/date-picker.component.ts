import {CommonModule} from '@angular/common';
import {
  Component, ElementRef, EventEmitter, forwardRef, HostListener, Input, OnChanges, OnDestroy, OnInit, Output,
  ViewChild
} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {Subscription} from 'rxjs';
import {ComboboxComponent, ComboOption} from '../combobox/combobox.component';
import {appLocale, formatDate, formatDateTime, formatMonthYear, toDateKey, toMonthKey} from '../../../Services/dateFormat';

export type DatePickerMode = 'date' | 'datetime' | 'month';

/** Một ô trong lưới ngày. `key` rỗng là ô đệm đầu tháng. */
export interface DayCell {
  key: string;
  day: number;
  disabled: boolean;
  today: boolean;
}

/** Một ô trong lưới tháng (chế độ month). */
export interface MonthCell {
  key: string;
  name: string;
  disabled: boolean;
  current: boolean;
}

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Ô chọn ngày tự vẽ, thay cho <input type="date" | "month" | "datetime-local">.
 *
 *   <app-date-picker [(value)]="dateFrom" [max]="dateTo"></app-date-picker>
 *   <app-date-picker name="dob" [(ngModel)]="birth" [max]="today"></app-date-picker>
 *   <app-date-picker mode="month" [(ngModel)]="item.startDate"></app-date-picker>
 *
 * Giá trị giữ đúng dạng ô gốc từng trả về, nên chỗ gửi dữ liệu đi không đổi:
 * - date:     'yyyy-MM-dd'        hiện dd/MM/yyyy
 * - datetime: 'yyyy-MM-ddTHH:mm'  hiện dd/MM/yyyy HH:mm
 * - month:    'yyyy-MM'           hiện MM/yyyy
 *
 * Tự vẽ vì ô gốc hiện ngày theo ngôn ngữ của TRÌNH DUYỆT (máy tiếng Anh Mỹ là
 * MM/dd/yyyy), không theo ứng dụng, mà người dùng muốn thấy ngày/tháng/năm ở
 * mọi nơi. Nhãn vì thế luôn ghép tay, không qua toLocaleDateString.
 */
@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [CommonModule, TranslateModule, ComboboxComponent],
  templateUrl: './date-picker.component.html',
  styleUrl: './date-picker.component.scss',
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => DatePickerComponent),
    multi: true
  }]
})
export class DatePickerComponent implements OnInit, OnChanges, OnDestroy, ControlValueAccessor {

  @Input() value: string = '';
  @Output() valueChange = new EventEmitter<string>();

  @Input() mode: DatePickerMode = 'date';

  /** Mốc sớm nhất / muộn nhất chọn được, cùng dạng với value. */
  @Input() min: string | null = '';
  @Input() max: string | null = '';

  @Input() placeholder: string = '';
  /** id gắn lên nút bấm, để <label for> trỏ tới được. */
  @Input() inputId: string | null = null;
  /** Tên trường đọc cho trình đọc màn hình, ví dụ "Từ ngày". */
  @Input() ariaLabel: string = '';
  /** Giữ để dùng được `name` như ô gốc; ngModel trong <form> cũng đọc nó. */
  @Input() name: string = '';

  @Input()
  set disabled(value: boolean | string | null | undefined) {
    this.isDisabled = value === '' || !!value;
    if (this.isDisabled) {
      this.open = false;
    }
  }

  get disabled(): boolean {
    return this.isDisabled;
  }

  @ViewChild('trigger') trigger?: ElementRef<HTMLButtonElement>;

  isDisabled: boolean = false;
  open: boolean = false;

  /** Tháng đang xem trong bảng, không phải tháng của ngày đã chọn. */
  viewYear: number = new Date().getFullYear();
  viewMonth: number = new Date().getMonth();

  hour: number = 9;
  minute: number = 0;

  weekdays: string[] = [];
  monthNames: string[] = [];
  cells: DayCell[] = [];
  months: MonthCell[] = [];
  years: number[] = [];
  readonly hours: number[] = Array.from({length: 24}, (_, i) => i);
  minutes: number[] = [];

  /** Lựa chọn cho bốn ô chọn tháng, năm, giờ, phút trong bảng. */
  monthOptions: ComboOption[] = [];
  yearOptions: ComboOption[] = [];
  readonly hourOptions: ComboOption[] = this.hours.map(h => ({value: h, label: pad(h)}));
  minuteOptions: ComboOption[] = [];

  private onChange: (value: string) => void = () => {
  };
  private onTouched: () => void = () => {
  };
  private langChange?: Subscription;

  constructor(private host: ElementRef<HTMLElement>, private translate: TranslateService) {
  }

  ngOnInit(): void {
    this.syncFromValue();
    this.rebuild();
    // Tên tháng và thứ lấy theo ngôn ngữ đang dùng: đổi ngôn ngữ thì dựng lại.
    this.langChange = this.translate.onLangChange.subscribe(() => this.rebuild());
  }

  ngOnChanges(): void {
    if (this.open) {
      this.rebuild();
    }
  }

  ngOnDestroy(): void {
    this.langChange?.unsubscribe();
  }

  // ---------- ControlValueAccessor ----------

  writeValue(value: string | null): void {
    this.value = value ?? '';
    this.syncFromValue();
    this.rebuild();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
  }

  // ---------- Hiển thị ----------

  /** Chữ trên nút: giá trị đã chọn, ghép tay; chưa chọn thì chữ gợi ý. */
  get label(): string {
    if (!this.value) {
      return this.placeholder || this.translate.instant('datePicker.pattern.' + this.mode);
    }
    const text = this.mode === 'month' ? formatMonthYear(this.value)
      : this.mode === 'datetime' ? formatDateTime(this.value)
        : formatDate(this.value);
    return text || this.value;
  }

  get triggerLabel(): string {
    const name = this.ariaLabel || this.translate.instant('datePicker.choose.' + this.mode);
    const state = this.value ? this.label : this.translate.instant('datePicker.empty');
    return `${name}: ${state}`;
  }

  get pickedDay(): string {
    return this.value ? this.value.slice(0, 10) : '';
  }

  get pickedMonth(): string {
    return this.value ? this.value.slice(0, 7) : '';
  }

  // ---------- Thao tác ----------

  toggle(): void {
    if (this.isDisabled) {
      return;
    }
    if (this.open) {
      this.close();
    } else {
      this.show();
    }
  }

  show(): void {
    this.syncFromValue();
    this.open = true;
    this.rebuild();
  }

  close(focusTrigger: boolean = false): void {
    if (!this.open) {
      return;
    }
    this.open = false;
    this.onTouched();
    if (focusTrigger) {
      this.trigger?.nativeElement.focus();
    }
  }

  chooseDay(cell: DayCell): void {
    if (cell.disabled || !cell.key) {
      return;
    }
    if (this.mode === 'datetime') {
      // Chọn ngày xong vẫn để bảng mở cho người dùng chỉnh giờ.
      this.commit(`${cell.key}T${pad(this.hour)}:${pad(this.minute)}`);
      this.rebuild();
      return;
    }
    this.commit(cell.key);
    this.close(true);
  }

  chooseMonth(cell: MonthCell): void {
    if (cell.disabled) {
      return;
    }
    this.commit(cell.key);
    this.close(true);
  }

  setHour(value: string | number): void {
    this.hour = Number(value);
    this.applyTime();
  }

  setMinute(value: string | number): void {
    this.minute = Number(value);
    this.applyTime();
  }

  setYear(value: string | number): void {
    this.viewYear = Number(value);
    this.rebuild();
  }

  setMonth(value: string | number): void {
    this.viewMonth = Number(value);
    this.rebuild();
  }

  /** Lùi/tiến một tháng (chế độ ngày) hoặc một năm (chế độ tháng). */
  shift(step: number): void {
    if (this.mode === 'month') {
      this.viewYear += step;
    } else {
      const moved = new Date(this.viewYear, this.viewMonth + step, 1);
      this.viewYear = moved.getFullYear();
      this.viewMonth = moved.getMonth();
    }
    this.rebuild();
  }

  /** Chọn hôm nay (tháng này); nằm ngoài khoảng cho phép thì chỉ lật tới. */
  goToday(): void {
    const now = new Date();
    this.viewYear = now.getFullYear();
    this.viewMonth = now.getMonth();
    this.rebuild();

    if (this.mode === 'month') {
      const cell = this.months.find(item => item.current);
      if (cell && !cell.disabled) {
        this.chooseMonth(cell);
      }
      return;
    }
    const cell = this.cells.find(item => item.today);
    if (cell && !cell.disabled) {
      this.chooseDay(cell);
    }
  }

  clear(): void {
    this.commit('');
    this.close(true);
  }

  two(value: number): string {
    return pad(value);
  }

  trackCell(_: number, cell: DayCell | MonthCell): string {
    return cell.key || String(_);
  }

  /**
   * Bấm ra ngoài thì đóng. Xét theo composedPath chứ không theo
   * contains(target): ô ngày vừa bấm có thể đã bị vẽ lại và rời khỏi DOM.
   */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open && !event.composedPath().includes(this.host.nativeElement)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close(true);
  }

  // ---------- Nội bộ ----------

  private commit(value: string): void {
    this.value = value;
    this.valueChange.emit(value);
    this.onChange(value);
  }

  private applyTime(): void {
    if (this.pickedDay) {
      this.commit(`${this.pickedDay}T${pad(this.hour)}:${pad(this.minute)}`);
    }
    this.rebuildMinutes();
  }

  /** Mở bảng thì nhảy tới tháng của giá trị đã chọn cho khỏi phải lật. */
  private syncFromValue(): void {
    const match = /^(\d{4})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2}))?)?/.exec(this.value ?? '');
    if (match) {
      this.viewYear = Number(match[1]);
      this.viewMonth = Number(match[2]) - 1;
      if (match[4] != null) {
        this.hour = Number(match[4]);
        this.minute = Number(match[5]);
      }
    } else if (this.max && this.max.slice(0, 10) < toDateKey(new Date())) {
      // Chưa chọn mà mốc muộn nhất đã qua: mở ngay ở tháng của mốc đó.
      const [year, month] = this.max.split('-').map(Number);
      if (year && month) {
        this.viewYear = year;
        this.viewMonth = month - 1;
      }
    }
  }

  private rebuild(): void {
    const locale = appLocale(this.translate.currentLang || this.translate.defaultLang);
    this.monthNames = Array.from({length: 12}, (_, i) =>
      new Date(2000, i, 1).toLocaleDateString(locale, {month: this.mode === 'month' ? 'short' : 'long'}));
    this.monthOptions = this.monthNames.map((name, i) => ({value: i, label: name}));
    this.rebuildYears();
    this.rebuildMinutes();
    if (this.mode === 'month') {
      this.rebuildMonths();
    } else {
      this.rebuildDays(locale);
    }
  }

  /** Danh sách năm cho ô chọn năm: đủ rộng để chọn ngày sinh trong một lần bấm. */
  private rebuildYears(): void {
    const now = new Date().getFullYear();
    const minYear = Number((this.min ?? '').slice(0, 4)) || now - 100;
    const maxYear = Number((this.max ?? '').slice(0, 4)) || now + 10;
    const from = Math.min(minYear, this.viewYear);
    const to = Math.max(maxYear, this.viewYear);
    this.years = [];
    for (let year = to; year >= from; year--) {
      this.years.push(year);
    }
    this.yearOptions = this.years.map(year => ({value: year, label: String(year)}));
  }

  private rebuildMinutes(): void {
    const list = Array.from({length: 12}, (_, i) => i * 5);
    if (!list.includes(this.minute)) {
      list.push(this.minute);
      list.sort((a, b) => a - b);
    }
    this.minutes = list;
    this.minuteOptions = list.map(m => ({value: m, label: pad(m)}));
  }

  private rebuildDays(locale: string): void {
    // Tuần bắt đầu từ thứ Hai. 04/01/1970 là Chủ nhật: cộng dần ra tên thứ.
    this.weekdays = [1, 2, 3, 4, 5, 6, 0].map(weekday =>
      new Date(1970, 0, 4 + weekday).toLocaleDateString(locale, {weekday: 'short'}));

    const first = new Date(this.viewYear, this.viewMonth, 1);
    const lead = (first.getDay() + 6) % 7;
    const total = new Date(this.viewYear, this.viewMonth + 1, 0).getDate();
    const minKey = (this.min ?? '').slice(0, 10);
    const maxKey = (this.max ?? '').slice(0, 10);
    const todayKey = toDateKey(new Date());

    this.cells = [];
    for (let i = 0; i < lead; i++) {
      this.cells.push({key: '', day: 0, disabled: true, today: false});
    }
    for (let day = 1; day <= total; day++) {
      const key = toDateKey(new Date(this.viewYear, this.viewMonth, day));
      this.cells.push({
        key,
        day,
        // Chuỗi 'yyyy-MM-dd' so theo thứ tự chữ cũng là thứ tự ngày.
        disabled: (!!minKey && key < minKey) || (!!maxKey && key > maxKey),
        today: key === todayKey
      });
    }
  }

  private rebuildMonths(): void {
    const minKey = (this.min ?? '').slice(0, 7);
    const maxKey = (this.max ?? '').slice(0, 7);
    const currentKey = toMonthKey(new Date());
    this.months = this.monthNames.map((name, i) => {
      const key = `${this.viewYear}-${pad(i + 1)}`;
      return {
        key,
        name,
        disabled: (!!minKey && key < minKey) || (!!maxKey && key > maxKey),
        current: key === currentKey
      };
    });
  }
}
