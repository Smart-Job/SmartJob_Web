import {Component} from '@angular/core';
import {ComponentFixture, fakeAsync, TestBed, tick} from '@angular/core/testing';
import {FormsModule} from '@angular/forms';
import {TranslateModule} from '@ngx-translate/core';
import {ComboboxComponent, ComboOption, foldText} from './combobox.component';

const PROVINCES: ComboOption[] = [
  {value: '', label: 'Tất cả tỉnh'},
  {value: '1', label: 'Hà Nội'},
  {value: '48', label: 'Đà Nẵng'},
  {value: '79', label: 'Hồ Chí Minh'},
  {value: '92', label: 'Cần Thơ'}
];

@Component({
  standalone: true,
  imports: [FormsModule, ComboboxComponent],
  template: `
    <label for="cv">CV</label>
    <app-combobox inputId="cv" name="cv" [(ngModel)]="resumeId" [options]="options" [disabled]="locked"
                  (changed)="seen.push(resumeId)"></app-combobox>
    <p id="outside">ngoài</p>`
})
class HostComponent {
  resumeId: number | null = 7;
  locked: boolean = false;
  seen: (number | null)[] = [];
  options: ComboOption[] = [
    {value: null, label: 'Không chọn'},
    {value: 7, label: 'CV Frontend'},
    {value: 8, label: 'CV Backend'}
  ];
}

describe('ComboboxComponent', () => {

  let fixture: ComponentFixture<ComboboxComponent>;
  let combo: ComboboxComponent;
  let emitted: any[];
  let changed: any[];

  const el = (): HTMLElement => fixture.nativeElement;
  const input = (): HTMLInputElement => el().querySelector('input[role="combobox"]') as HTMLInputElement;
  const optionEls = (): HTMLElement[] => Array.from(el().querySelectorAll<HTMLElement>('[role="option"]'));
  const labels = (): string[] => optionEls().map(item => item.textContent!.trim());
  const key = (name: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', {key: name, bubbles: true, cancelable: true, ...init});
    input().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };
  const type = (text: string): void => {
    input().value = text;
    input().dispatchEvent(new Event('input', {bubbles: true}));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ComboboxComponent, HostComponent, TranslateModule.forRoot()]
    }).compileComponents();

    fixture = TestBed.createComponent(ComboboxComponent);
    combo = fixture.componentInstance;
    combo.options = PROVINCES;
    combo.value = '';
    emitted = [];
    changed = [];
    combo.valueChange.subscribe(value => emitted.push(value));
    combo.changed.subscribe(value => changed.push(value));
    fixture.detectChanges();
  });

  it('foldText bỏ dấu, bỏ hoa thường và đổi đ thành d', () => {
    expect(foldText('Đà Nẵng')).toBe('da nang');
    expect(foldText('HỒ CHÍ MINH')).toBe('ho chi minh');
    expect(foldText(null)).toBe('');
  });

  it('đóng thì hiện nhãn đang chọn, kể cả lựa chọn có giá trị rỗng', () => {
    expect(input().value).toBe('Tất cả tỉnh');
    expect(input().getAttribute('aria-expanded')).toBe('false');
    expect(input().getAttribute('aria-autocomplete')).toBe('list');
    expect(el().querySelector('[role="listbox"]')).toBeNull();
  });

  it('gõ không dấu vẫn lọc ra tên có dấu', () => {
    type('da nang');
    expect(combo.open).toBeTrue();
    expect(labels()).toEqual(['Đà Nẵng']);

    type('CHI MINH');
    expect(labels()).toEqual(['Hồ Chí Minh']);

    type('dđ');
    expect(labels()).toEqual([]);
    expect(el().querySelector('.cb-empty')).not.toBeNull();
  });

  it('emptyText thay chữ mặc định khi không có gì khớp', () => {
    combo.emptyText = 'Không thấy tỉnh nào';
    type('xyz');
    expect(el().querySelector('.cb-empty')!.textContent!.trim()).toBe('Không thấy tỉnh nào');
  });

  it('mũi tên xuống mở bảng, di chuyển, Enter chọn và phát giá trị', () => {
    key('ArrowDown');
    expect(combo.open).toBeTrue();
    expect(input().getAttribute('aria-expanded')).toBe('true');
    // Mở ra thì tô sẵn lựa chọn đang chọn.
    expect(input().getAttribute('aria-activedescendant')).toBe(optionEls()[0].id);

    key('ArrowDown');
    key('ArrowDown');
    expect(optionEls()[2].classList).toContain('is-active');
    expect(input().getAttribute('aria-activedescendant')).toBe(optionEls()[2].id);

    const enter = key('Enter');
    expect(enter.defaultPrevented).withContext('Enter không được gửi biểu mẫu khi bảng mở').toBeTrue();
    expect(combo.open).toBeFalse();
    expect(combo.value).toBe('48');
    expect(emitted).toEqual(['48']);
    expect(changed).toEqual(['48']);
    expect(input().value).toBe('Đà Nẵng');
  });

  it('Home, End, ArrowUp đi tới đầu, cuối và lùi lại', () => {
    key('ArrowDown');
    key('End');
    expect(optionEls()[4].classList).toContain('is-active');
    key('ArrowUp');
    expect(optionEls()[3].classList).toContain('is-active');
    key('Home');
    expect(optionEls()[0].classList).toContain('is-active');
  });

  it('Escape đóng bảng, trả lại nhãn cũ, không đổi giá trị và không lan ra ngoài', () => {
    let reachedDocument = false;
    const spy = () => reachedDocument = true;
    document.addEventListener('keydown', spy);

    type('can');
    expect(labels()).toEqual(['Cần Thơ']);
    const escape = key('Escape');

    document.removeEventListener('keydown', spy);
    expect(combo.open).toBeFalse();
    expect(input().value).toBe('Tất cả tỉnh');
    expect(combo.value).toBe('');
    expect(emitted).toEqual([]);
    expect(escape.defaultPrevented).toBeTrue();
    expect(reachedDocument).toBeFalse();
  });

  it('Tab đóng bảng mà không đổi giá trị', () => {
    type('ha');
    key('Tab');
    expect(combo.open).toBeFalse();
    expect(combo.value).toBe('');
    expect(input().value).toBe('Tất cả tỉnh');
  });

  it('bấm vào một lựa chọn thì chọn nó; bấm ra ngoài thì đóng', () => {
    input().click();
    fixture.detectChanges();
    expect(combo.open).toBeTrue();
    optionEls()[3].click();
    fixture.detectChanges();
    expect(combo.value).toBe('79');
    expect(changed).toEqual(['79']);

    input().click();
    fixture.detectChanges();
    expect(combo.open).toBeTrue();
    document.body.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
    fixture.detectChanges();
    expect(combo.open).toBeFalse();
    expect(combo.value).toBe('79');
  });

  it('chọn lại đúng giá trị đang có thì không phát changed', () => {
    key('ArrowDown');
    key('Enter');
    expect(combo.value).toBe('');
    expect(changed).toEqual([]);
  });

  it('bỏ qua lựa chọn bị khoá khi đi bằng phím và khi bấm', () => {
    combo.options = [
      {value: 'a', label: 'Alpha'},
      {value: 'b', label: 'Beta', disabled: true},
      {value: 'c', label: 'Gamma'}
    ];
    combo.value = 'a';
    fixture.detectChanges();

    key('ArrowDown');
    key('ArrowDown');
    expect(optionEls()[2].classList).toContain('is-active');
    expect(optionEls()[1].getAttribute('aria-disabled')).toBe('true');

    optionEls()[1].click();
    fixture.detectChanges();
    expect(combo.value).toBe('a');
    expect(combo.open).toBeTrue();

    key('Enter');
    expect(combo.value).toBe('c');
  });

  it('hiện tiêu đề nhóm khi lựa chọn có group', () => {
    combo.options = [
      {value: 1, label: 'Kế toán', group: 'Tài chính'},
      {value: 2, label: 'Kiểm toán', group: 'Tài chính'},
      {value: 3, label: 'Lập trình', group: 'CNTT'}
    ];
    fixture.detectChanges();
    key('ArrowDown');
    const headers = Array.from(el().querySelectorAll('.cb-group')).map(item => item.textContent!.trim());
    expect(headers).toEqual(['Tài chính', 'CNTT']);
  });

  it('searchable=false: không gõ được nhưng phím vẫn chạy', () => {
    combo.searchable = false;
    combo.options = [0, 5, 10, 15].map(m => ({value: m, label: String(m).padStart(2, '0')}));
    combo.value = 5;
    fixture.detectChanges();
    expect(input().readOnly).toBeTrue();
    expect(input().value).toBe('05');

    key(' ');
    expect(combo.open).toBeTrue();
    key('ArrowDown');
    key('Enter');
    expect(combo.value).toBe(10);
    expect(typeof combo.value).toBe('number');
  });

  it('chạy với ngModel: giữ kiểu số, null là lựa chọn bình thường, changed phát sau khi model đổi', fakeAsync(() => {
    const host = TestBed.createComponent(HostComponent);
    host.detectChanges();
    tick();
    host.detectChanges();
    const root: HTMLElement = host.nativeElement;
    const box = root.querySelector('#cv') as HTMLInputElement;
    expect(box.value).toBe('CV Frontend');
    expect(box.getAttribute('name')).toBe('cv');

    box.click();
    host.detectChanges();
    const items = Array.from(root.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(items[1].getAttribute('aria-selected')).toBe('true');
    items[2].click();
    host.detectChanges();
    expect(host.componentInstance.resumeId).toBe(8);
    expect(host.componentInstance.seen).toEqual([8]);

    box.click();
    host.detectChanges();
    root.querySelectorAll<HTMLElement>('[role="option"]')[0].click();
    host.detectChanges();
    expect(host.componentInstance.resumeId).toBeNull();
    expect(host.componentInstance.seen).toEqual([8, null]);
    expect(box.value).toBe('Không chọn');

    host.componentInstance.resumeId = 7;
    host.detectChanges();
    tick();
    host.detectChanges();
    expect(box.value).toBe('CV Frontend');

    host.componentInstance.locked = true;
    host.detectChanges();
    tick();
    host.detectChanges();
    expect(box.disabled).toBeTrue();
    box.click();
    host.detectChanges();
    expect(root.querySelector('[role="listbox"]')).toBeNull();
  }));
});
