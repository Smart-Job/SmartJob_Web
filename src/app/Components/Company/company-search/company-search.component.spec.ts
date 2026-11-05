// Trang tìm công ty.
//
// Hai chỗ dễ sai: từ khoá phải nằm trên thanh địa chỉ (chia sẻ được, bấm lùi
// được), và công ty chưa có tin mở VẪN phải hiện với số 0 — khác hẳn dải nổi
// bật ở trang chủ, nơi backend đã lọc chúng đi.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, Router, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {BehaviorSubject} from 'rxjs';

import {CompanySearchComponent} from './company-search.component';

const PAGE = {
  content: [
    {id: 7, name: 'Cong ty FlexTech', tradeName: 'FlexTech', logoUrl: null,
     provinceName: 'TP. Hồ Chí Minh', badgeLabel: 'Nhà tuyển dụng VIP', openPostCount: 3},
    {id: 9, name: 'Cong ty Lặng Lẽ', tradeName: null, logoUrl: null,
     provinceName: null, badgeLabel: null, openPostCount: 0}
  ],
  totalElements: 2, totalPages: 1, number: 0, size: 20
};

describe('CompanySearchComponent', () => {

  let fixture: ComponentFixture<CompanySearchComponent>;
  let component: CompanySearchComponent;
  let http: HttpTestingController;
  let query: BehaviorSubject<any>;

  beforeEach(() => {
    query = new BehaviorSubject(convertToParamMap({}));

    TestBed.configureTestingModule({
      imports: [CompanySearchComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {provide: ActivatedRoute, useValue: {queryParamMap: query.asObservable()}}
      ]
    });

    fixture = TestBed.createComponent(CompanySearchComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  function searchCall() {
    return http.expectOne(request => request.url.includes('/companies/search'));
  }

  it('mở trang là tìm với từ khoá rỗng, trang 0', () => {
    const request = searchCall();
    expect(request.request.url).toContain('keyword=');
    expect(request.request.url).toContain('page=0');
  });

  it('công ty chưa có tin mở VẪN hiện, kèm số 0', () => {
    searchCall().flush({success: true, statusCode: 200, message: '', data: PAGE});
    fixture.detectChanges();

    expect(component.companies.length).toBe(2);
    const cards = fixture.nativeElement.querySelectorAll('.cs-card');
    expect(cards.length).toBe(2);
    // Thẻ thứ hai là công ty 0 tin: phải nhạt đi chứ không biến mất.
    expect(cards[1].querySelector('.cs-card-jobs.is-none')).not.toBeNull();
  });

  it('không có tên thương mại thì dùng tên đăng ký', () => {
    searchCall().flush({success: true, statusCode: 200, message: '', data: PAGE});
    fixture.detectChanges();

    expect(component.nameOf(component.companies[0])).toBe('FlexTech');
    expect(component.nameOf(component.companies[1])).toBe('Cong ty Lặng Lẽ');
  });

  it('bấm tìm thì ĐƯA TỪ KHOÁ LÊN THANH ĐỊA CHỈ, không tự gọi API', () => {
    searchCall().flush({success: true, statusCode: 200, message: '', data: PAGE});
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate');

    component.typed = '  flex  ';
    component.onSearch();

    // Cắt khoảng trắng hai đầu, và luôn về trang 0.
    expect(navigate).toHaveBeenCalled();
    const params = navigate.calls.mostRecent().args[1]!.queryParams!;
    expect(params['keyword']).toBe('flex');
    expect(params['page']).toBeNull();
  });

  it('địa chỉ đổi thì nạp lại theo từ khoá mới', () => {
    searchCall().flush({success: true, statusCode: 200, message: '', data: PAGE});

    query.next(convertToParamMap({keyword: 'flex', page: '2'}));
    const request = searchCall();

    expect(request.request.url).toContain('keyword=flex');
    expect(request.request.url).toContain('page=2');
    expect(component.keyword).toBe('flex');
  });

  it('gọi hỏng thì báo lỗi và cho thử lại, không dựng lưới rỗng', () => {
    searchCall().flush({}, {status: 500, statusText: 'Server Error'});
    fixture.detectChanges();

    expect(component.failed).toBeTrue();
    expect(fixture.nativeElement.querySelector('.cs-grid')).toBeNull();
  });
});
