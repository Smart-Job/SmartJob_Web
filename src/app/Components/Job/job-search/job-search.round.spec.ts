// Nộp đơn có thể hỏng dù vừa hỏi được canApply = true: người khác nhận offer
// làm tin đủ người giữa hai lệnh. Lúc đó phải hỏi lại điều kiện, không để nút
// "Ứng tuyển" đứng nguyên.

import {HttpErrorResponse, provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {of, throwError} from 'rxjs';

import {Job} from '../../../Models/job';
import {TokenService} from '../../../Services/tokenService';
import {JobSearchComponent} from './job-search.component';

const OK = {success: true, statusCode: 200, message: ''};

describe('JobSearchComponent — nộp đơn khi tin vừa đủ người', () => {

  let component: JobSearchComponent;

  beforeEach(() => {
    spyOn(TokenService.prototype, 'isLoggedIn').and.returnValue(true);
    TestBed.configureTestingModule({
      imports: [JobSearchComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {paramMap: convertToParamMap({}), queryParamMap: convertToParamMap({})},
            paramMap: of(convertToParamMap({})),
            queryParamMap: of(convertToParamMap({}))
          }
        }
      ]
    });
    component = TestBed.createComponent(JobSearchComponent).componentInstance;
    component.selected = {id: 42, title: 'Dev'} as unknown as Job;
    component.selectedId = 42;
    component.applyResumeId = 18;
    component.applyName = 'B';
    component.applyEmail = 'b@example.com';
    component.applyPhone = '0910000000';
  });

  function failWith(status: number): void {
    spyOn(component.jobService, 'apply').and.returnValue(
      throwError(() => new HttpErrorResponse({status, error: {message: 'Tin đã tuyển đủ'}})));
    spyOn(component.jobService, 'getEligibility').and.returnValue(of({
      ...OK,
      data: {canApply: false, reason: 'POSITIONS_FILLED', recruitmentRound: 1, existingApplicationId: null,
        reapplyAvailableAt: null, resumes: [], fullName: 'B', email: 'b@example.com', phone: ''}
    }));
    component.submitApply();
  }

  it('400 thì hỏi lại điều kiện và báo tin đã đủ người thay cho nút nộp', () => {
    failWith(400);
    expect(component.jobService.getEligibility).toHaveBeenCalledWith(42);
    expect(component.canApply).toBeFalse();
    expect(component.eligibility?.reason).toBe('POSITIONS_FILLED');
    expect(component.blockReason).not.toBe('');
    expect(component.formOpen).toBeFalse();
  });

  it('500 thì không hỏi lại: đó là lỗi máy chủ, điều kiện không đổi', () => {
    failWith(500);
    expect(component.jobService.getEligibility).not.toHaveBeenCalled();
  });
});
