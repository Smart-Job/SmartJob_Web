// Vạch tiến trình: bản gọn trên hàng danh sách và bản đủ ở màn chi tiết.

import {Component} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';

import {ApplicationHistory, ApplicationStatus} from '../../../Models/application';
import {StatusTrackComponent} from './status-track.component';

@Component({
  standalone: true,
  imports: [StatusTrackComponent],
  template: '<app-status-track [status]="status" [histories]="histories" [compact]="compact"></app-status-track>'
})
class HostComponent {
  status: ApplicationStatus = 'APPLIED';
  histories: ApplicationHistory[] | null = null;
  compact: boolean = false;
}

describe('StatusTrackComponent', () => {

  function render(status: ApplicationStatus, histories: ApplicationHistory[] | null, compact: boolean): HTMLElement {
    TestBed.configureTestingModule({imports: [HostComponent, TranslateModule.forRoot()]});
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.status = status;
    fixture.componentInstance.histories = histories;
    fixture.componentInstance.compact = compact;
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('bản gọn: năm chấm, bước hiện tại là "now"', () => {
    const el = render('INTERVIEW', null, true);
    const dots = Array.from(el.querySelectorAll('.st-mini i')).map(dot => dot.getAttribute('data-state'));
    expect(dots).toEqual(['done', 'done', 'now', 'next', 'next']);
    expect(el.querySelector('.st-mini-stop')).toBeNull();
    expect(el.querySelector('.st')).toBeNull();
  });

  it('bản gọn, đơn đã dừng không có lịch sử: dấu dừng ở cuối, không đoán bước', () => {
    const el = render('REJECTED', null, true);
    expect(el.querySelector('.st-mini-stop')).not.toBeNull();
    expect(el.querySelector('[data-state="stop"]')).toBeNull();
    expect(el.querySelector('.st-mini')!.getAttribute('aria-label')).toBe('apps.trackStopped');
  });

  it('bản đủ, đơn bị từ chối: dừng tại bước cuối đã qua, kèm tên trạng thái dừng', () => {
    const histories = [{fromStatus: 'REVIEWING', toStatus: 'INTERVIEW'}, {fromStatus: 'INTERVIEW', toStatus: 'REJECTED'}]
      .map((step, id) => ({id, action: 'STATUS_CHANGED', ...step}) as unknown as ApplicationHistory);
    const el = render('REJECTED', histories, false);
    const steps = el.querySelectorAll('.st li');
    expect(steps.length).toBe(5);
    expect(steps[2].getAttribute('data-state')).toBe('stop');
    expect(steps[2].querySelector('.st-stop')!.textContent).toContain('REJECTED');
    expect(el.querySelector('[aria-current="step"]')).toBeNull();
  });
});
