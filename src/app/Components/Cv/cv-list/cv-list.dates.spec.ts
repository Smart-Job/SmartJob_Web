// Khoảng ngày tạo CV: đọc từ đường dẫn, gửi lên backend với đầu cuối loại trừ,
// ghi lại vào đường dẫn, và không bao giờ gửi một khoảng ngược chiều.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter, Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {By} from '@angular/platform-browser';

import {DatePickerComponent} from '../../Share/date-picker/date-picker.component';
import {CvListComponent} from './cv-list.component';

const ok = (data: unknown) => ({success: true, statusCode: 200, message: '', data});
const isSearch = (url: string) => url.endsWith('/resumes/search');
const instant = (value: string) => new Date(value).getTime();

describe('CvListComponent — khoảng ngày tạo', () => {

  let fixture: ComponentFixture<CvListComponent>;
  let http: HttpTestingController;
  let navigate: jasmine.Spy;

  function setup(query: Record<string, string> = {}): void {
    TestBed.configureTestingModule({
      imports: [CvListComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {snapshot: {paramMap: convertToParamMap({}), queryParamMap: convertToParamMap(query)}}
        }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(CvListComponent);
    fixture.detectChanges();
  }

  function body(): any {
    const request = http.expectOne(r => isSearch(r.url));
    const sent = request.request.body;
    request.flush(ok({items: []}));
    fixture.detectChanges();
    return sent;
  }

  it('không lọc ngày thì không gửi createdFrom/createdTo, cũng không gửi resumeSource', () => {
    setup();
    const sent = body();
    expect(sent.createdFrom).toBeUndefined();
    expect(sent.createdTo).toBeUndefined();
    expect(sent.resumeSource).toBeUndefined();
  });

  it('đọc from/to từ đường dẫn, gửi đầu ngày "từ" và đầu ngày SAU ngày "đến"', () => {
    setup({from: '2026-11-01', to: '2026-11-08'});
    const sent = body();
    expect(instant(sent.createdFrom)).toBe(new Date(2026, 10, 1).getTime());
    expect(instant(sent.createdTo)).toBe(new Date(2026, 10, 9).getTime());
    expect(sent.createdFrom).toMatch(/^2026-11-01T00:00:00[+-]\d{2}:\d{2}$/);
  });

  it('đường dẫn ngược chiều thì đổi chỗ, ngày hỏng thì bỏ', () => {
    setup({from: '2026-11-08', to: '2026-11-01'});
    const sent = body();
    expect(instant(sent.createdFrom)).toBeLessThan(instant(sent.createdTo));
    expect(fixture.componentInstance.dateFrom).toBe('2026-11-01');

    TestBed.resetTestingModule();
    setup({from: '2026-02-30'});
    expect(body().createdFrom).toBeUndefined();
  });

  it('chọn ngày ngược thì đổi chỗ rồi tải lại, ghi from/to lên đường dẫn', () => {
    setup();
    body();
    const component = fixture.componentInstance;
    component.dateFrom = '2026-11-08';
    component.dateTo = '2026-11-03';
    component.onDates();

    const sent = body();
    expect(component.dateFrom).toBe('2026-11-03');
    expect(instant(sent.createdTo)).toBe(new Date(2026, 10, 9).getTime());
    const params = navigate.calls.mostRecent().args[1].queryParams;
    expect(params).toEqual({from: '2026-11-03', to: '2026-11-08'});
  });

  it('dùng ô chọn ngày dùng chung (dd/MM/yyyy), không còn <input type="date">; hai đầu chặn nhau', async () => {
    setup({from: '2026-11-01', to: '2026-11-08'});
    body();
    // ngModel ghi giá trị vào ô sau một nhịp.
    await fixture.whenStable();
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('input[type="date"]')).toBeNull();
    const triggers = root.querySelectorAll('.flt-dates app-date-picker .dp-trigger');
    expect(triggers.length).toBe(2);
    expect(triggers[0].textContent!.trim()).toBe('01/11/2026');
    expect(triggers[1].textContent!.trim()).toBe('08/11/2026');
    const pickers = fixture.debugElement.queryAll(By.directive(DatePickerComponent))
      .map(item => item.componentInstance as DatePickerComponent);
    expect(pickers[0].max).toBe('2026-11-08');
    expect(pickers[1].min).toBe('2026-11-01');
  });

  it('lọc ngày mà không có CV nào thì báo "không khớp" kèm nút bỏ lọc, không phải "chưa có CV"', () => {
    setup({from: '2026-11-01'});
    body();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('cvList.noMatch');
    expect(text).not.toContain('cvList.createFirst');

    fixture.componentInstance.clearFilters();
    const sent = body();
    expect(sent.createdFrom).toBeUndefined();
    expect(fixture.componentInstance.dateFrom).toBe('');
  });
});
