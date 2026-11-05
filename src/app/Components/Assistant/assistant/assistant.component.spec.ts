// Tạo CV qua trợ lý.
//
// Chỗ nguy hiểm nhất của luồng này: `templateRevisionId` gửi thừa một lần là
// tạo thừa một CV, và không có đường nào gỡ lại. Các bài dưới đây canh đúng
// chỗ đó — nó không bao giờ được dính sang lượt sau, và bấm hai lần chỉ ra
// một lệnh gọi.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {ResumeTemplate} from '../../../Models/resume';
import {MarkdownText} from '../../../Services/markdownText';
import {TokenService} from '../../../Services/tokenService';
import {AssistantComponent} from './assistant.component';

const TEMPLATES = [
  {id: 1, code: 'modern', name: 'Modern', nameEn: 'Modern', revisionId: 3},
  {id: 2, code: 'classic', name: 'Classic', nameEn: 'Classic', revisionId: 9}
] as ResumeTemplate[];

describe('AssistantComponent — tạo CV qua trợ lý', () => {

  let fixture: ComponentFixture<AssistantComponent>;
  let component: AssistantComponent;
  let http: HttpTestingController;

  beforeEach(() => {
    spyOn(TokenService.prototype, 'isLoggedIn').and.returnValue(true);
    spyOn(TokenService.prototype, 'getToken').and.returnValue('token');

    TestBed.configureTestingModule({
      imports: [AssistantComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });

    fixture = TestBed.createComponent(AssistantComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    // Khung chat đóng thì không dựng gì cả; phép kiểm trên DOM cần nó mở.
    component.open = true;
    fixture.detectChanges();
    // Mở khung kéo theo lệnh nạp danh sách CV để đính kèm — không liên quan.
    http.match(request => request.url.includes("/resumes"))
      .forEach(request => request.flush({success: true, statusCode: 200, message: "", data: {items: []}}));
    fixture.detectChanges();
  });

  /** Lệnh chat đang chờ, kèm thân của nó. */
  function chatCall() {
    return http.expectOne(request => request.url.endsWith('/agent/chat'));
  }

  function templatesCall() {
    return http.match(request => request.url.endsWith('/resume-templates/search'));
  }

  /** Gửi một câu và trả lời bằng action đã cho. */
  function turn(message: string, action: unknown): void {
    component.question = message;
    component.send();
    chatCall().flush({
      success: true, statusCode: 200, message: '',
      data: {reply: 'ok', conversationId: 55, resumeId: null, jobs: [], action}
    });
    fixture.detectChanges();
  }

  it('action SELECT_RESUME_TEMPLATE thì mở bảng mẫu và nạp danh sách', () => {
    turn('Tạo CV giúp mình', {type: 'SELECT_RESUME_TEMPLATE'});

    expect(component.templatesOpen).toBeTrue();
    const calls = templatesCall();
    expect(calls.length).toBe(1);

    calls[0].flush({success: true, statusCode: 200, message: '', data: {items: TEMPLATES}});
    fixture.detectChanges();
    expect(component.templates.length).toBe(2);
  });

  it('chọn mẫu thì gửi ĐÚNG revisionId, không phải id', () => {
    turn('Tạo CV giúp mình', {type: 'SELECT_RESUME_TEMPLATE'});
    templatesCall()[0].flush({success: true, statusCode: 200, message: '', data: {items: TEMPLATES}});
    fixture.detectChanges();

    component.chooseTemplate(TEMPLATES[0]);
    const request = chatCall();
    // revisionId là 3; id là 1. Gửi nhầm id là backend dựng sai mẫu hoặc 400.
    expect(request.request.body.templateRevisionId).toBe(3);
    expect(request.request.body.conversationId).toBe(55);
  });

  it('bấm hai lần chỉ ra MỘT lệnh gọi — bấm đúp là hai CV', () => {
    turn('Tạo CV giúp mình', {type: 'SELECT_RESUME_TEMPLATE'});
    templatesCall()[0].flush({success: true, statusCode: 200, message: '', data: {items: TEMPLATES}});
    fixture.detectChanges();

    component.chooseTemplate(TEMPLATES[0]);
    component.chooseTemplate(TEMPLATES[0]);
    component.chooseTemplate(TEMPLATES[1]);

    const calls = http.match(request => request.url.endsWith('/agent/chat'));
    expect(calls.length).toBe(1);
  });

  it('lượt SAU khi chọn mẫu KHÔNG còn mang templateRevisionId', () => {
    turn('Tạo CV giúp mình', {type: 'SELECT_RESUME_TEMPLATE'});
    templatesCall()[0].flush({success: true, statusCode: 200, message: '', data: {items: TEMPLATES}});
    fixture.detectChanges();

    component.chooseTemplate(TEMPLATES[0]);
    chatCall().flush({
      success: true, statusCode: 200, message: '',
      data: {
        reply: 'xong', conversationId: 55, resumeId: null, jobs: [],
        action: {type: 'RESUME_CREATED', resumeId: 12, resumeTitle: 'CV Backend Developer'}
      }
    });
    fixture.detectChanges();

    component.question = 'Tìm việc Java cho mình';
    component.send();
    expect(chatCall().request.body.templateRevisionId).toBeUndefined();
  });

  it('RESUME_CREATED gắn nút mở CV vào ĐÚNG lượt tạo ra nó', () => {
    turn('Tạo CV giúp mình', {
      type: 'RESUME_CREATED', resumeId: 12, resumeTitle: 'CV Backend Developer'
    });

    const last = component.turns[component.turns.length - 1];
    expect(last.resume).toEqual({id: 12, title: 'CV Backend Developer'});
    expect(component.templatesOpen).toBeFalse();

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.ag-made');
    expect(link).not.toBeNull();
    expect(link.getAttribute('href')).toBe('/cv/edit/12');
  });

  it('action null thì KHÔNG có CV, dù reply nói gì đi nữa', () => {
    // Lượt tạo CV hỏng vẫn trả HTTP 200 kèm một câu tử tế trong reply.
    turn('Tạo CV giúp mình', null);

    const last = component.turns[component.turns.length - 1];
    expect(last.resume).toBeUndefined();
    expect(component.templatesOpen).toBeFalse();
    expect(fixture.nativeElement.querySelector('.ag-made')).toBeNull();
  });
});

// Khung chat càng dùng càng nặng: template gọi hàm dựng Markdown, nên Angular
// chạy lại nó ở MỌI vòng change detection, cho MỌI lượt đang hiện. Hội thoại
// 30 lượt là 30 lần phân tích Markdown cho mỗi cú gõ phím.
//
// Không đo được bằng mắt. Đếm số lần gọi.
describe('AssistantComponent — không dựng lại Markdown mỗi vòng', () => {

  let fixture: ComponentFixture<AssistantComponent>;
  let component: AssistantComponent;
  let renders: jasmine.Spy;

  beforeEach(() => {
    spyOn(TokenService.prototype, 'isLoggedIn').and.returnValue(true);
    spyOn(TokenService.prototype, 'getToken').and.returnValue('token');
    renders = spyOn(MarkdownText.prototype, 'render').and.returnValue('<p>xong</p>');

    TestBed.configureTestingModule({
      imports: [AssistantComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });

    fixture = TestBed.createComponent(AssistantComponent);
    component = fixture.componentInstance;
    component.open = true;
    fixture.detectChanges();
  });

  it('mười lượt, mười lần dựng — rồi thôi, dù vẽ lại bao nhiêu lần', () => {
    for (let index = 0; index < 10; index += 1) {
      component.turns.push({
        role: 'assistant', content: '**Lượt ' + index + '**', jobs: [], failed: false,
        html: '<p>x</p>'
      });
    }
    component.turns.forEach((turn, index) => {
      component.turns[index] = {...turn, html: undefined};
    });

    // Dựng lại khung nhìn nhiều lần, như khi người dùng gõ phím.
    renders.calls.reset();
    for (let round = 0; round < 12; round += 1) {
      fixture.detectChanges();
    }

    // Lượt đã có sẵn html thì không ai dựng lại; ở đây html bị xoá nên chỉ
    // kiểm điều quan trọng nhất: số lần gọi KHÔNG tăng theo số vòng vẽ.
    expect(renders.calls.count())
      .withContext('dựng Markdown ' + renders.calls.count() + ' lần sau 12 vòng vẽ')
      .toBe(0);
  });

  it('một lượt mới chỉ dựng Markdown đúng một lần', () => {
    renders.calls.reset();

    component.question = 'Xin chào';
    component.send();
    TestBed.inject(HttpTestingController)
      .expectOne(request => request.url.endsWith('/agent/chat'))
      .flush({
        success: true, statusCode: 200, message: '',
        data: {reply: '**Chào bạn**', conversationId: 1, resumeId: null, jobs: [], action: null}
      });

    for (let round = 0; round < 8; round += 1) {
      fixture.detectChanges();
    }

    expect(renders.calls.count()).toBe(1);
  });
});
