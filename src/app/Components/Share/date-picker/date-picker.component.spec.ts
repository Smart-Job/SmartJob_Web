import {Component} from '@angular/core';
import {ComponentFixture, fakeAsync, TestBed, tick} from '@angular/core/testing';
import {FormsModule} from '@angular/forms';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {DatePickerComponent} from './date-picker.component';

@Component({
  standalone: true,
  imports: [FormsModule, DatePickerComponent],
  template: `
    <app-date-picker name="birth" [(ngModel)]="birth" [max]="max" [disabled]="locked"
                     inputId="dob" ariaLabel="Ngày sinh"></app-date-picker>
    <p id="outside">ngoài</p>`
})
class HostComponent {
  birth: string = '2001-07-09';
  max: string = '2026-11-10';
  locked: boolean = false;
}

describe('DatePickerComponent', () => {

  let fixture: ComponentFixture<DatePickerComponent>;
  let picker: DatePickerComponent;
  let emitted: string[];

  const el = (): HTMLElement => fixture.nativeElement;
  const trigger = (): HTMLButtonElement => el().querySelector('.dp-trigger') as HTMLButtonElement;
  const dayButton = (day: number): HTMLButtonElement =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('.dp-days .dp-cell'))
      .find(button => button.textContent!.trim() === String(day))!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DatePickerComponent, HostComponent, TranslateModule.forRoot()]
    }).compileComponents();

    fixture = TestBed.createComponent(DatePickerComponent);
    picker = fixture.componentInstance;
    emitted = [];
    picker.valueChange.subscribe(value => emitted.push(value));
  });

  it('hiện dd/MM/yyyy dù ngôn ngữ là tiếng Anh', () => {
    TestBed.inject(TranslateService).use('en');
    picker.value = '2026-03-04';
    fixture.detectChanges();
    expect(trigger().textContent!.trim()).toBe('04/03/2026');
    expect(trigger().getAttribute('aria-label')).toContain('04/03/2026');
    expect(trigger().getAttribute('type')).toBe('button');
  });

  it('chưa chọn thì hiện chữ gợi ý', () => {
    picker.placeholder = 'Chọn ngày';
    fixture.detectChanges();
    expect(trigger().textContent!.trim()).toBe('Chọn ngày');
    expect(trigger().classList).toContain('is-empty');
  });

  it('bấm một ngày thì phát yyyy-MM-dd và đóng bảng', () => {
    picker.value = '2026-03-04';
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();
    expect(el().querySelector('.dp-panel')).not.toBeNull();

    dayButton(15).click();
    fixture.detectChanges();
    expect(emitted).toEqual(['2026-03-15']);
    expect(el().querySelector('.dp-panel')).toBeNull();
    expect(trigger().textContent!.trim()).toBe('15/03/2026');
  });

  it('khoá ngày ngoài min/max', () => {
    picker.value = '2026-03-10';
    picker.min = '2026-03-05';
    picker.max = '2026-03-20';
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();
    expect(dayButton(4).disabled).toBeTrue();
    expect(dayButton(5).disabled).toBeFalse();
    expect(dayButton(20).disabled).toBeFalse();
    expect(dayButton(21).disabled).toBeTrue();
  });

  it('Xóa phát chuỗi rỗng; Esc và bấm ra ngoài thì đóng', () => {
    picker.value = '2026-03-10';
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();
    picker.clear();
    expect(emitted).toEqual(['']);
    expect(picker.open).toBeFalse();

    trigger().click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    expect(picker.open).toBeFalse();

    trigger().click();
    fixture.detectChanges();
    (el().querySelector('.dp-nav') as HTMLButtonElement).click();
    expect(picker.open).withContext('bấm trong bảng không đóng').toBeTrue();
    document.body.click();
    expect(picker.open).toBeFalse();
  });

  it('ô chọn năm nhảy thẳng tới năm xa, đủ cho ngày sinh', () => {
    picker.max = '2026-11-10';
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();
    expect(picker.years[0]).toBe(2026);
    expect(picker.years).toContain(1930);

    picker.setYear('1990');
    picker.setMonth('4');
    fixture.detectChanges();
    dayButton(17).click();
    expect(emitted).toEqual(['1990-05-17']);
  });

  it('Hôm nay chọn ngày hôm nay', () => {
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();
    picker.goToday();
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    expect(emitted).toEqual([`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`]);
  });

  it('mode month: lưới 12 tháng, giá trị yyyy-MM, hiện MM/yyyy', () => {
    picker.mode = 'month';
    picker.value = '2024-06';
    fixture.detectChanges();
    expect(trigger().textContent!.trim()).toBe('06/2024');

    trigger().click();
    fixture.detectChanges();
    const cells = el().querySelectorAll<HTMLButtonElement>('.dp-months .dp-cell');
    expect(cells.length).toBe(12);
    expect(cells[5].classList).toContain('is-picked');

    picker.shift(1);
    fixture.detectChanges();
    (el().querySelectorAll<HTMLButtonElement>('.dp-months .dp-cell')[1]).click();
    expect(emitted).toEqual(['2025-02']);
  });

  it('mode datetime: chọn ngày rồi giờ, giá trị yyyy-MM-ddTHH:mm, hiện dd/MM/yyyy HH:mm', () => {
    picker.mode = 'datetime';
    picker.value = '';
    picker.min = '2026-03-02T08:00';
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();
    picker.shift(0);
    picker.setYear('2026');
    picker.setMonth('2');
    fixture.detectChanges();

    expect(dayButton(1).disabled).toBeTrue();
    dayButton(3).click();
    fixture.detectChanges();
    expect(picker.open).withContext('vẫn mở để chọn giờ').toBeTrue();
    expect(el().querySelector('.dp-time')).not.toBeNull();

    picker.setHour('14');
    picker.setMinute('30');
    fixture.detectChanges();
    expect(emitted[emitted.length - 1]).toBe('2026-03-03T14:30');
    expect(trigger().textContent!.trim()).toBe('03/03/2026 14:30');
  });

  it('chạy với ngModel: nhận giá trị, phát giá trị mới, [disabled] khoá nút', fakeAsync(() => {
    const host = TestBed.createComponent(HostComponent);
    host.detectChanges();
    tick();
    host.detectChanges();
    const root: HTMLElement = host.nativeElement;
    const button = root.querySelector('#dob') as HTMLButtonElement;
    expect(button.textContent!.trim()).toBe('09/07/2001');
    expect(button.getAttribute('aria-label')).toContain('Ngày sinh');

    button.click();
    host.detectChanges();
    const twelve = Array.from(root.querySelectorAll<HTMLButtonElement>('.dp-days .dp-cell'))
      .find(item => item.textContent!.trim() === '12')!;
    twelve.click();
    host.detectChanges();
    expect(host.componentInstance.birth).toBe('2001-07-12');

    host.componentInstance.locked = true;
    host.detectChanges();
    tick();
    host.detectChanges();
    expect(button.disabled).toBeTrue();
  }));
});
