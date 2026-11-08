// Thẻ đề nghị: đếm ngược luôn hiện khi còn chờ, và hạn trôi qua trong lúc
// trang đang mở thì nút "Chấp nhận" tự mất dù backend vẫn nói canRespondOffer.

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';

import {ApplicationOffer} from '../../../Models/application';
import {OfferCardComponent} from './offer-card.component';

const offer = (expiresAt: string, extra: Partial<ApplicationOffer> = {}): ApplicationOffer => ({
  id: 1, position: 'Dev', salary: 1000, startDate: '2026-12-01', expiresAt, status: 'SENT',
  expired: false, version: 1, ...extra
});

describe('OfferCardComponent', () => {
  let fixture: ComponentFixture<OfferCardComponent>;

  function render(value: ApplicationOffer, canRespond: boolean = true): HTMLElement {
    TestBed.configureTestingModule({imports: [OfferCardComponent, TranslateModule.forRoot()]});
    fixture = TestBed.createComponent(OfferCardComponent);
    fixture.componentRef.setInput('offer', value);
    fixture.componentRef.setInput('canRespond', canRespond);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  afterEach(() => fixture.destroy());

  it('còn ba ngày: câu đếm ngược theo ngày, chưa gấp, nút chấp nhận còn', () => {
    const el = render(offer(new Date(Date.now() + 3 * 86400000).toISOString()));
    const left = el.querySelector('.of-left')!;
    expect(left.textContent).toContain('apps.offer.leftDays');
    expect(left.classList).not.toContain('of-soon');
    expect(el.textContent).toContain('apps.offer.accept');
  });

  it('dưới một ngày: giọng gấp', () => {
    const el = render(offer(new Date(Date.now() + 2 * 3600000).toISOString()));
    expect(el.querySelector('.of-left')!.classList).toContain('of-soon');
  });

  it('đồng hồ đã qua hạn dù backend chưa báo: "Đã hết hạn", mất nút chấp nhận, còn nút từ chối', () => {
    const el = render(offer(new Date(Date.now() - 60000).toISOString()));
    expect(el.querySelector('.of-left')!.textContent).toContain('apps.offer.leftExpired');
    expect(el.querySelector('.of-left')!.classList).toContain('is-over');
    expect(el.querySelector('.btn--primary')).toBeNull();
    expect(el.querySelector('.btn--stop')).not.toBeNull();
  });

  it('đề nghị đã nhận: không đếm ngược nữa', () => {
    const el = render(offer(new Date(Date.now() + 86400000).toISOString(), {status: 'ACCEPTED'}), false);
    expect(el.querySelector('.of-left')).toBeNull();
  });
});
