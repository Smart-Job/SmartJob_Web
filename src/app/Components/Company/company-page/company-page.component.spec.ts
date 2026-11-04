// Trang công ty công khai.
//
// Hai chỗ dễ sai và im lặng:
//  1. 404 ở API này gộp BA trường hợp — không có, đã xoá, chưa xác minh — nên
//     nó phải ra màn "không mở được", không phải màn "lỗi hệ thống".
//  2. Hai lệnh gọi độc lập nhau. Danh sách việc hỏng mà kéo sập cả hồ sơ công
//     ty là mất trắng phần nội dung chính vì một khối phụ.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {of} from 'rxjs';

import {CompanyPageComponent} from './company-page.component';

const COMPANY = {
  id: 7,
  name: 'Cong ty Co phan FlexTech Vietnam',
  tradeName: 'FlexTech Vietnam',
  website: 'flextech.example.com',
  phone: '+842812345678',
  address: {
    detailAddress: 'Floor 12, 72 Le Loi',
    ward: null,
    province: {code: 79, name: 'Thành phố Hồ Chí Minh', nameEn: 'HCMC', divisionType: 'city'}
  },
  verificationStatus: 'VERIFIED',
  openPostCount: 3
};

describe('CompanyPageComponent', () => {

  let fixture: ComponentFixture<CompanyPageComponent>;
  let component: CompanyPageComponent;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CompanyPageComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {provide: ActivatedRoute, useValue: {paramMap: of(convertToParamMap({id: '7'}))}}
      ]
    });

    fixture = TestBed.createComponent(CompanyPageComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  function profileCall() {
    return http.expectOne(request => request.url.endsWith('/companies/7'));
  }

  function postsCall() {
    return http.expectOne(request => request.url.includes('/companies/7/posts'));
  }

  it('gọi SONG SONG cả hồ sơ lẫn danh sách việc', () => {
    expect(profileCall()).toBeTruthy();
    expect(postsCall()).toBeTruthy();
  });

  it('tải xong thì dựng hồ sơ và danh sách', () => {
    profileCall().flush({success: true, statusCode: 200, message: '', data: COMPANY});
    postsCall().flush({
      success: true, statusCode: 200, message: '',
      data: {content: [{id: 1, title: 'Lập trình viên'}], totalElements: 1, totalPages: 1, number: 0}
    });
    fixture.detectChanges();

    expect(component.displayName).toBe('FlexTech Vietnam');
    expect(component.isVerified).toBeTrue();
    expect(component.jobs.length).toBe(1);
    expect(fixture.nativeElement.querySelector('.co-head h1').textContent)
      .toContain('FlexTech Vietnam');
  });

  it('404 ra màn "không mở được", KHÔNG phải màn lỗi hệ thống', () => {
    profileCall().flush({}, {status: 404, statusText: 'Not Found'});
    postsCall().flush({}, {status: 404, statusText: 'Not Found'});
    fixture.detectChanges();

    expect(component.notFound).toBeTrue();
    expect(component.failed).toBeFalse();
  });

  it('danh sách việc hỏng thì hồ sơ công ty VẪN hiện', () => {
    profileCall().flush({success: true, statusCode: 200, message: '', data: COMPANY});
    postsCall().flush({}, {status: 500, statusText: 'Server Error'});
    fixture.detectChanges();

    expect(component.jobsFailed).toBeTrue();
    expect(component.company).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.co-head')).not.toBeNull();
  });

  describe('đọc dữ liệu thành chữ', () => {

    beforeEach(() => {
      profileCall().flush({success: true, statusCode: 200, message: '', data: COMPANY});
      postsCall().flush({
        success: true, statusCode: 200, message: '',
        data: {content: [], totalElements: 0, totalPages: 0, number: 0}
      });
      fixture.detectChanges();
    });

    it('địa chỉ bỏ qua phần trống, không để lại dấu phẩy thừa', () => {
      // ward là null trong mẫu — chuỗi không được có ", ," ở giữa.
      expect(component.addressText).toBe('Floor 12, 72 Le Loi, Thành phố Hồ Chí Minh');
    });

    it('website thiếu giao thức được bù https, nếu không nó thành đường dẫn nội bộ', () => {
      expect(component.websiteHref).toBe('https://flextech.example.com');
    });

    it('không có tin nào thì vẫn dựng trang, chỉ báo trống', () => {
      expect(component.jobs.length).toBe(0);
      expect(component.jobsFailed).toBeFalse();
      expect(fixture.nativeElement.querySelector('.co-head')).not.toBeNull();
    });
  });
});
