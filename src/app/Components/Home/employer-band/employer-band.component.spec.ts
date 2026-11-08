// Mục "Bạn là doanh nghiệp?" phải dẫn đúng sang trang nhà tuyển dụng, ở tab mới.

import {TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';

import {EMPLOYER_WEB_URL} from '../../../app.constants';
import {EmployerBandComponent} from './employer-band.component';

describe('EmployerBandComponent', () => {

  it('liên kết sang trang nhà tuyển dụng, mở tab mới', () => {
    TestBed.configureTestingModule({imports: [EmployerBandComponent, TranslateModule.forRoot()]});
    const fixture = TestBed.createComponent(EmployerBandComponent);
    fixture.detectChanges();

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a.biz-button');
    expect(link.getAttribute('href')).toBe(EMPLOYER_WEB_URL);
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });
});
