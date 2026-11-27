import {CommonModule} from '@angular/common';
import {
  AfterViewChecked, ChangeDetectorRef, Component, ElementRef, EventEmitter, forwardRef, Input, NgZone,
  OnDestroy, Output, ViewChild
} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {TranslateModule} from '@ngx-translate/core';

/** Một lựa chọn. `value` giữ nguyên kiểu (số, chữ, null) và so bằng ===. */
export interface ComboOption {
  value: unknown;
  label: string;
  disabled?: boolean;
  group?: string;
}

/** Một dòng đang hiện trong danh sách: lựa chọn kèm vị trí gốc và tiêu đề nhóm nếu mở nhóm mới. */
interface ComboRow {
  option: ComboOption;
  index: number;
  header: string | null;
}

/**
 * Chuẩn hoá để lọc: bỏ hoa thường, bỏ dấu (NFD rồi xoá dấu kết hợp), đ → d.
 * Gõ "ha noi" vẫn ra "Hà Nội".
 */
export function foldText(text: string | null | undefined): string {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function sameOptions(a: ComboOption[], b: ComboOption[]): boolean {
  if (a === b) {
    return true;
  }
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x.value !== y.value || x.label !== y.label || !!x.disabled !== !!y.disabled || (x.group ?? '') !== (y.group ?? '')) {
      return false;
    }
  }
  return true;
}

let nextId = 0;

/** Khoảng cách giữa ô và bảng, và lề tối thiểu với mép cửa sổ. */
const GAP = 6;
const EDGE = 8;
const MAX_PANEL = 288;

/**
 * Ô chọn gõ-để-lọc, thay cho ô select gốc. Theo mẫu combobox của WAI-ARIA:
 * ô nhập role="combobox" điều khiển một listbox.
 *
 *   <app-combobox name="prov" [(ngModel)]="provinceCode" [options]="provinceOptions"
 *                 (changed)="onProvince()"></app-combobox>
 *   <app-combobox [(value)]="hour" [options]="hourOptions" [searchable]="false"></app-combobox>
 *
 * Bảng xổ dùng position: fixed nên không bị cắt bởi hộp thoại hay vùng cuộn,
 * và tự lật lên trên khi bên dưới không đủ chỗ.
 */
@Component({
  selector: 'app-combobox',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './combobox.component.html',
  styleUrl: './combobox.component.scss',
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => ComboboxComponent),
    multi: true
  }]
})
export class ComboboxComponent implements ControlValueAccessor, AfterViewChecked, OnDestroy {

  @Input()
  set options(list: ComboOption[] | null | undefined) {
    const next = list ?? [];
    if (sameOptions(this._options, next)) {
      return;
    }
    this._options = next;
    this.folded = next.map(option => foldText(option.label));
    this.refilter();
    if (!this.filtering) {
      this.syncText();
    }
  }

  get options(): ComboOption[] {
    return this._options;
  }

  @Input()
  set value(value: unknown) {
    this._value = value;
    if (!this.filtering) {
      this.syncText();
    }
  }

  get value(): unknown {
    return this._value;
  }

  @Output() valueChange = new EventEmitter<unknown>();
  /** Phát SAU khi model đã cập nhật: thay cho (change) / (ngModelChange) của ô select gốc. */
  @Output() changed = new EventEmitter<unknown>();

  @Input() placeholder: string = '';
  /** id gắn lên ô nhập, để <label for> trỏ tới được. */
  @Input() inputId: string | null = null;
  @Input() ariaLabel: string = '';
  @Input() name: string = '';
  @Input() searchable: boolean = true;
  @Input() clearable: boolean = false;
  @Input() invalid: boolean = false;
  @Input() required: boolean | string | null = false;
  /** Chữ hiện khi lọc không ra gì; bỏ trống thì lấy từ i18n. */
  @Input() emptyText: string = '';

  @Input()
  set disabled(value: boolean | string | null | undefined) {
    this.isDisabled = value === '' || !!value;
    if (this.isDisabled) {
      this.close(false);
    }
  }

  get disabled(): boolean {
    return this.isDisabled;
  }

  @ViewChild('input', {static: true}) inputRef!: ElementRef<HTMLInputElement>;
  @ViewChild('panel') panelRef?: ElementRef<HTMLElement>;

  readonly uid = `cb-${++nextId}`;
  readonly listId = `${this.uid}-list`;

  isDisabled: boolean = false;
  open: boolean = false;
  dropUp: boolean = false;
  /** Chữ trong ô: nhãn đã chọn, hoặc chữ người dùng đang gõ. */
  text: string = '';
  /** Người dùng đã gõ từ lúc mở: chỉ khi đó danh sách mới bị lọc. */
  filtering: boolean = false;
  rows: ComboRow[] = [];
  /** Vị trí (trong rows) của dòng đang được tô. -1 là chưa tô gì. */
  active: number = -1;

  private _options: ComboOption[] = [];
  private _value: unknown = null;
  private folded: string[] = [];
  private query: string = '';
  private needsPosition: boolean = false;
  private needsScroll: boolean = false;
  private typeahead: string = '';
  private typeaheadAt: number = 0;
  private unlisten: (() => void) | null = null;

  private onChange: (value: unknown) => void = () => {
  };
  private onTouched: () => void = () => {
  };

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone, private cdr: ChangeDetectorRef) {
  }

  // ---------- ControlValueAccessor ----------

  writeValue(value: unknown): void {
    this._value = value;
    if (!this.filtering) {
      this.syncText();
    }
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: unknown) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    this.cdr.markForCheck();
  }

  // ---------- Đọc trạng thái ----------

  get selectedIndex(): number {
    return this._options.findIndex(option => option.value === this._value);
  }

  get selectedLabel(): string {
    const index = this.selectedIndex;
    return index >= 0 ? this._options[index].label : '';
  }

  get hasValue(): boolean {
    return this.selectedIndex >= 0 && this._value !== null && this._value !== undefined && this._value !== '';
  }

  get activeId(): string | null {
    const row = this.rows[this.active];
    return this.open && row ? this.optionId(row.index) : null;
  }

  get isRequired(): boolean {
    return this.required === '' || this.required === 'true' || this.required === true;
  }

  optionId(index: number): string {
    return `${this.uid}-opt-${index}`;
  }

  isSelected(option: ComboOption): boolean {
    return option.value === this._value;
  }

  trackRow(_: number, row: ComboRow): number {
    return row.index;
  }

  // ---------- Mở / đóng ----------

  openList(highlight: 'selected' | 'first' | 'last' = 'selected'): void {
    if (this.isDisabled) {
      return;
    }
    if (!this.open) {
      this.open = true;
      this.filtering = false;
      this.query = '';
      this.refilter();
      this.listen();
    }
    const selected = this.rows.findIndex(row => row.index === this.selectedIndex);
    if (highlight === 'last') {
      this.active = this.step(this.rows.length, -1);
    } else if (highlight === 'first' || selected < 0 || this.rows[selected].option.disabled) {
      this.active = this.step(-1, 1);
    } else {
      this.active = selected;
    }
    this.needsPosition = true;
    this.needsScroll = true;
  }

  /** Đóng và trả chữ trong ô về nhãn đang chọn; không đổi giá trị. */
  close(touched: boolean = true): void {
    const wasOpen = this.open;
    this.open = false;
    this.filtering = false;
    this.query = '';
    this.active = -1;
    this.dropUp = false;
    this.unlisten?.();
    this.unlisten = null;
    this.syncText();
    if (wasOpen && touched) {
      this.onTouched();
    }
  }

  toggle(): void {
    if (this.isDisabled) {
      return;
    }
    if (this.open) {
      this.close();
    } else {
      this.openList();
    }
    this.focusInput();
  }

  // ---------- Chọn ----------

  choose(option: ComboOption | undefined): void {
    if (!option || option.disabled) {
      return;
    }
    const changed = option.value !== this._value;
    this._value = option.value;
    this.close();
    if (changed) {
      this.onChange(option.value);
      this.valueChange.emit(option.value);
      this.changed.emit(option.value);
    }
  }

  clear(): void {
    if (this.isDisabled) {
      return;
    }
    const empty = this._options.find(option => option.value === null || option.value === '');
    this.choose(empty ?? {value: null, label: ''});
    this.focusInput();
  }

  // ---------- Sự kiện của ô nhập ----------

  onInput(event: Event): void {
    if (!this.searchable) {
      return;
    }
    const input = event.target as HTMLInputElement;
    this.text = input.value;
    if (!this.open) {
      this.openList();
    }
    this.filtering = true;
    this.query = foldText(input.value);
    this.refilter();
    this.active = this.step(-1, 1);
    this.needsPosition = true;
    this.needsScroll = true;
  }

  onInputClick(): void {
    if (this.isDisabled) {
      return;
    }
    if (!this.open) {
      this.openList();
      if (this.searchable) {
        this.inputRef.nativeElement.select();
      }
    } else if (!this.searchable) {
      this.close();
    }
  }

  onBlur(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && this.host.nativeElement.contains(next)) {
      return;
    }
    if (this.open) {
      this.close();
    } else {
      this.onTouched();
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.isDisabled) {
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!this.open) {
          this.openList();
        } else if (!event.altKey) {
          this.move(1);
        }
        return;
      case 'ArrowUp':
        event.preventDefault();
        if (!this.open) {
          this.openList(this.selectedIndex >= 0 ? 'selected' : 'last');
        } else if (event.altKey) {
          this.choose(this.rows[this.active]?.option);
        } else {
          this.move(-1);
        }
        return;
      case 'Home':
      case 'End':
      case 'PageUp':
      case 'PageDown':
        if (!this.open) {
          return;
        }
        event.preventDefault();
        if (event.key === 'Home') {
          this.active = this.step(-1, 1);
        } else if (event.key === 'End') {
          this.active = this.step(this.rows.length, -1);
        } else {
          this.move(event.key === 'PageUp' ? -8 : 8);
        }
        this.needsScroll = true;
        return;
      case 'Enter':
        if (this.open) {
          event.preventDefault();
          if (this.active >= 0) {
            this.choose(this.rows[this.active].option);
          } else if (!this.filtering) {
            this.close();
          }
        }
        return;
      case 'Escape':
        if (this.open) {
          // Chỉ đóng bảng của mình: không để bộ chọn ngày hay hộp thoại bên ngoài đóng theo.
          event.preventDefault();
          event.stopPropagation();
          this.close();
        }
        return;
      case 'Tab':
        if (this.open) {
          this.close();
        }
        return;
      case ' ':
        if (!this.searchable) {
          event.preventDefault();
          if (!this.open) {
            this.openList();
          } else if (this.active >= 0) {
            this.choose(this.rows[this.active].option);
          }
        }
        return;
      default:
        if (!this.searchable && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          this.jumpTo(event.key);
        }
    }
  }

  /** Bấm chuột trong bảng: giữ tiêu điểm ở ô nhập, và không để <label> bọc ngoài bấm hộ lần nữa. */
  onPanelMousedown(event: MouseEvent): void {
    event.preventDefault();
  }

  onOptionClick(event: MouseEvent, row: ComboRow): void {
    event.preventDefault();
    event.stopPropagation();
    this.choose(row.option);
  }

  hover(index: number): void {
    if (!this.rows[index]?.option.disabled) {
      this.active = index;
    }
  }

  onToggleMousedown(event: MouseEvent): void {
    event.preventDefault();
  }

  /** Bấm ra ngoài thì đóng. Chỉ nghe khi đang mở (xem listen()). */
  onDocumentMousedown(event: Event): void {
    if (this.open && !event.composedPath().includes(this.host.nativeElement)) {
      this.zone.run(() => this.close());
    }
  }

  onFocus(): void {
    // Chọn sẵn cả chữ: gõ là thay nhãn cũ bằng chữ lọc, không gõ nối vào sau nó.
    if (this.searchable && !this.filtering) {
      this.inputRef.nativeElement.select();
    }
  }

  // ---------- Vẽ ----------

  ngAfterViewChecked(): void {
    if (!this.open) {
      return;
    }
    if (this.needsPosition) {
      this.needsPosition = false;
      this.position();
    }
    if (this.needsScroll) {
      this.needsScroll = false;
      this.scrollActive();
    }
  }

  ngOnDestroy(): void {
    this.unlisten?.();
  }

  // ---------- Nội bộ ----------

  private syncText(): void {
    this.text = this.selectedLabel;
    const input = this.inputRef?.nativeElement;
    if (input && input.value !== this.text) {
      input.value = this.text;
    }
  }

  private refilter(): void {
    const rows: ComboRow[] = [];
    let group: string | undefined;
    this._options.forEach((option, index) => {
      if (this.filtering && this.query && !this.folded[index].includes(this.query)) {
        return;
      }
      const header = option.group && option.group !== group ? option.group : null;
      group = option.group;
      rows.push({option, index, header});
    });
    this.rows = rows;
    if (this.active >= rows.length) {
      this.active = this.step(-1, 1);
    }
  }

  /** Dòng bật kế tiếp tính từ `from`, theo hướng `dir`; bỏ qua dòng bị khoá. */
  private step(from: number, dir: number): number {
    for (let i = from + dir; i >= 0 && i < this.rows.length; i += dir) {
      if (!this.rows[i].option.disabled) {
        return i;
      }
    }
    return -1;
  }

  private move(delta: number): void {
    const dir = delta > 0 ? 1 : -1;
    let index = this.active;
    for (let n = 0; n < Math.abs(delta); n++) {
      const next = this.step(index, dir);
      if (next < 0) {
        break;
      }
      index = next;
    }
    if (index < 0) {
      index = this.step(dir > 0 ? -1 : this.rows.length, dir);
    }
    this.active = index;
    this.needsScroll = true;
  }

  /** Ô chỉ đọc: gõ chữ cái thì nhảy tới lựa chọn bắt đầu bằng chữ đó, như ô select gốc. */
  private jumpTo(char: string): void {
    const now = Date.now();
    this.typeahead = now - this.typeaheadAt > 700 ? char : this.typeahead + char;
    this.typeaheadAt = now;
    const needle = foldText(this.typeahead);
    if (!needle) {
      return;
    }
    if (!this.open) {
      this.openList();
    }
    const start = needle.length === 1 ? this.active + 1 : Math.max(this.active, 0);
    for (let n = 0; n < this.rows.length; n++) {
      const i = (start + n) % this.rows.length;
      const row = this.rows[i];
      if (!row.option.disabled && this.folded[row.index].startsWith(needle)) {
        this.active = i;
        this.needsScroll = true;
        return;
      }
    }
  }

  private focusInput(): void {
    const input = this.inputRef?.nativeElement;
    if (input && document.activeElement !== input) {
      input.focus();
    }
  }

  /** Nghe cuộn và đổi cỡ cửa sổ khi bảng đang mở, để bảng bám theo ô. */
  private listen(): void {
    if (this.unlisten || typeof window === 'undefined') {
      return;
    }
    this.zone.runOutsideAngular(() => {
      const reposition = (event: Event) => {
        // Cuộn bên trong chính bảng thì không phải dời bảng.
        if (event.type === 'scroll' && this.panelRef && event.target === this.panelRef.nativeElement) {
          return;
        }
        this.position();
      };
      const outside = (event: Event) => this.onDocumentMousedown(event);
      window.addEventListener('scroll', reposition, true);
      window.addEventListener('resize', reposition);
      document.addEventListener('mousedown', outside, true);
      document.addEventListener('touchstart', outside, true);
      this.unlisten = () => {
        window.removeEventListener('scroll', reposition, true);
        window.removeEventListener('resize', reposition);
        document.removeEventListener('mousedown', outside, true);
        document.removeEventListener('touchstart', outside, true);
      };
    });
  }

  /**
   * Đặt bảng (position: fixed) ngay dưới ô, hoặc lật lên trên nếu bên dưới
   * thiếu chỗ. Đo lại sau khi đặt để bù cho tổ tiên có transform (hộp thoại
   * đang chạy hiệu ứng), vì khi đó fixed tính theo tổ tiên chứ không theo cửa sổ.
   */
  private position(): void {
    const panel = this.panelRef?.nativeElement;
    const anchor = this.host.nativeElement.querySelector('.cb-box') as HTMLElement | null;
    if (!panel || !anchor) {
      return;
    }
    const rect = anchor.getBoundingClientRect();
    const viewH = window.innerHeight;
    const viewW = window.innerWidth;
    const below = viewH - rect.bottom - GAP - EDGE;
    const above = rect.top - GAP - EDGE;
    const natural = Math.min(panel.scrollHeight, MAX_PANEL);
    const up = below < natural && above > below;
    const room = Math.max(up ? above : below, 96);

    panel.style.maxHeight = `${Math.min(MAX_PANEL, room)}px`;
    panel.style.minWidth = `${rect.width}px`;
    panel.style.maxWidth = `${Math.max(rect.width, Math.min(viewW - 2 * EDGE, 420))}px`;

    const height = Math.min(panel.scrollHeight, Math.min(MAX_PANEL, room));
    const width = panel.offsetWidth || rect.width;
    let left = rect.left;
    if (left + width > viewW - EDGE) {
      left = Math.max(EDGE, viewW - EDGE - width);
    }
    const top = up ? rect.top - GAP - height : rect.bottom + GAP;

    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    const placed = panel.getBoundingClientRect();
    const dx = placed.left - left;
    const dy = placed.top - top;
    if (Math.abs(dx) > .5 || Math.abs(dy) > .5) {
      panel.style.left = `${left - dx}px`;
      panel.style.top = `${top - dy}px`;
    }

    this.dropUp = up;
    panel.classList.toggle('cb-panel--up', up);
  }

  /** Cuộn trong bảng cho dòng đang tô lọt vào khung nhìn; không cuộn trang. */
  private scrollActive(): void {
    const panel = this.panelRef?.nativeElement;
    const row = this.rows[this.active];
    if (!panel || !row) {
      return;
    }
    const item = panel.querySelector(`#${this.optionId(row.index)}`) as HTMLElement | null;
    if (!item) {
      return;
    }
    const top = item.offsetTop;
    const bottom = top + item.offsetHeight;
    if (top < panel.scrollTop) {
      panel.scrollTop = top - 4;
    } else if (bottom > panel.scrollTop + panel.clientHeight) {
      panel.scrollTop = bottom - panel.clientHeight + 4;
    }
  }
}
