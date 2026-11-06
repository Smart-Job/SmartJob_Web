// CV tải lên không sửa được; CV web vẫn sửa bình thường.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter, Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {CvListComponent} from './cv-list.component';

describe('CvListComponent — nút sửa theo nguồn gốc', () => {

  let fixture: ComponentFixture<CvListComponent>;
  let http: HttpTestingController;

  function open(resumeSource: string): HTMLButtonElement {
    http.expectOne(r => r.url.endsWith('/resumes/2')).flush({
      success: true, statusCode: 200, message: '',
      data: {id: 2, title: 'CV', primary: true, resumeSource, lastSavedAt: '', version: {html: '<p>x</p>'}, sourceFile: null}
    });
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('.cl-tools .btn--primary');
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CvListComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {snapshot: {paramMap: convertToParamMap({id: '2'}), queryParamMap: convertToParamMap({})}}
        }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CvListComponent);
    fixture.detectChanges();
  });

  it('CV tải lên: nút sửa bị khoá, có lời giải thích, gọi trực tiếp cũng không chuyển trang', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    const button = open('UPLOADED');
    expect(button.disabled).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('cvList.uploadedNoEdit');

    fixture.componentInstance.onEdit(fixture.componentInstance.items[0]);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('CV web: nút sửa dùng được', () => {
    const button = open('BUILDER');
    expect(button.disabled).toBeFalse();
    expect(fixture.nativeElement.textContent).not.toContain('cvList.uploadedNoEdit');
  });
});
