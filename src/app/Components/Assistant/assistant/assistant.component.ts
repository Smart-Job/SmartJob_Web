// Trợ lý tìm việc: hỏi bằng tiếng thường, backend tìm tin đang mở rồi viết câu
// trả lời.
//
// KHÔNG PHẢI MỘT TRANG. Đây là khung nổi mở ra từ Jobi ở góc dưới bên phải, nên
// nó không có thanh menu, không có đường dẫn riêng, và đi theo người dùng qua
// mọi màn. Hỏi trợ lý giữa lúc đang đọc một tin tuyển dụng thì không phải rời
// khỏi tin đó.
//
// MỘT LỆNH DUY NHẤT: POST /agent/chat. Lệnh này công khai, nhưng đính kèm CV
// thì bắt buộc đăng nhập và CV phải của chính người hỏi.
//
// BACKEND KHÔNG NHỚ GÌ. Mỗi lượt là một lệnh độc lập; muốn trợ lý hiểu câu
// trước thì FE phải gửi kèm lịch sử. Lịch sử chỉ gồm văn bản — danh sách việc
// làm không gửi lại, backend tự tìm lại nếu cần.
//
// MỘT LƯỢT MẤT 9–15 GIÂY vì backend gọi mô hình ngôn ngữ hai lần. Nên màn này
// khoá ô gửi suốt thời gian chờ và nói rõ đang trả lời, thay vì để người ta
// tưởng hỏng rồi bấm thêm mấy lần nữa.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {
  AfterViewChecked,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output,
  ViewChild
} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {AgentChatRequest, AgentChatResponse, ChatMessage, ChatTurn} from '../../../Models/agent';
import {HomeJob} from '../../../Models/home';
import {ResponseBackend} from '../../../Models/response';
import {ResumeSummary} from '../../../Models/resume';
import {AgentService} from '../../../Services/agentService';
import {JobText} from '../../../Services/jobText';
import {MarkdownText} from '../../../Services/markdownText';
import {ResumeService} from '../../../Services/resumeService';
import {TokenService} from '../../../Services/tokenService';

/** Ràng buộc của backend, chặn luôn ở đây để không tốn một lượt gọi hỏng. */
const MAX_MESSAGE = 2000;
const MAX_HISTORY = 50;
const MAX_CONTENT = 4000;

/** Giữ hội thoại qua lần tải lại trang; chỉ trong một phiên trình duyệt. */
const STORE_KEY = 'agent.chat';
const MAX_TURNS_SAVED = 20;

/** Câu mẫu cho màn trống, đặt ở i18n nên đổi được theo ngôn ngữ. */
const SAMPLE_KEYS = ['agent.sample1', 'agent.sample2', 'agent.sample3'];

@Component({
  selector: 'app-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink],
  templateUrl: './assistant.component.html',
  styleUrl: './assistant.component.scss'
})
export class AssistantComponent implements OnInit, AfterViewChecked {

  turns: ChatTurn[] = [];
  question: string = '';
  sending: boolean = false;

  /** CV chọn được để đính kèm; rỗng khi chưa đăng nhập hoặc chưa có CV nào. */
  resumes: ResumeSummary[] = [];
  /** CV đang đính kèm, null là không đính. */
  attached: ResumeSummary | null = null;

  /** Bảng chọn CV đang mở hay không. */
  pickerOpen: boolean = false;
  resumesLoading: boolean = false;
  /** Đã hỏi backend lần nào chưa, để không hỏi lại mỗi lần mở bảng. */
  private resumesAsked: boolean = false;

  readonly maxMessage: number = MAX_MESSAGE;
  readonly samples: string[] = SAMPLE_KEYS;

  @ViewChild('tail') tail?: ElementRef<HTMLElement>;
  // Tên tham chiếu phải khác tên hàm ask(): biến tham chiếu của khuôn mẫu che
  // mất thành viên cùng tên của lớp, và lỗi hiện ra ở chỗ gọi hàm chứ không ở
  // chỗ khai biến.
  @ViewChild('box') askBox?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('attachBox') attachBox?: ElementRef<HTMLElement>;
  /** Chỉ cuộn khi vừa có lượt mới, không cuộn ở mỗi vòng dựng lại. */
  private scrollPending: boolean = false;
  private focusPending: boolean = false;

  private shown: boolean = false;

  /**
   * Khung mở hay đóng. Đóng rồi mở lại thì hội thoại còn nguyên: thành phần
   * này không bị huỷ, chỉ khung của nó thôi ẩn đi.
   */
  @Input() set open(value: boolean) {
    if (value && !this.shown) {
      this.focusPending = true;
    }
    this.shown = value;
  }

  get open(): boolean {
    return this.shown;
  }

  @Output() closed: EventEmitter<void> = new EventEmitter<void>();

  close(): void {
    this.closed.emit();
  }

  // Phím Esc đóng khung — trừ lúc đang chờ câu trả lời, vì đóng giữa chừng thì
  // câu trả lời về sẽ rơi vào một khung không ai nhìn.
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.shown && !this.sending) {
      this.close();
    }
  }

  constructor(private http: HttpClient, private translate: TranslateService) {
  }

  agentService: AgentService = new AgentService(this.http);
  resumeService: ResumeService = new ResumeService(this.http);
  tokenService: TokenService = new TokenService();
  text: JobText = new JobText(this.translate);
  markdown: MarkdownText = new MarkdownText();

  ngOnInit() {
    this.restore();
  }

  ngAfterViewChecked() {
    if (this.focusPending && this.askBox) {
      this.focusPending = false;
      this.askBox.nativeElement.focus();
    }
    if (this.scrollPending && this.tail) {
      this.scrollPending = false;
      this.tail.nativeElement.scrollIntoView({block: 'end', behavior: 'smooth'});
    }
  }

  get isGuest(): boolean {
    return !this.tokenService.isLoggedIn();
  }

  /** Còn gõ được bao nhiêu ký tự; chỉ hiện khi sắp chạm trần. */
  get left(): number {
    return MAX_MESSAGE - this.question.length;
  }

  // ---------- Đính kèm CV ----------

  /**
   * Nút đính kèm luôn hiện, kể cả với khách và cả khi chưa có CV nào. Ẩn nó đi
   * thì tính năng thành vô hình: không ai biết trợ lý chấm điểm được theo CV.
   * Bảng chọn sẽ tự nói đang thiếu gì và đi đâu để có.
   */
  togglePicker(): void {
    if (this.sending) {
      return;
    }
    this.pickerOpen = !this.pickerOpen;
    if (this.pickerOpen && !this.resumesAsked && this.tokenService.isLoggedIn()) {
      this.loadResumes();
    }
  }

  choose(cv: ResumeSummary | null): void {
    this.attached = cv;
    this.pickerOpen = false;
  }

  detach(): void {
    this.attached = null;
    this.pickerOpen = false;
  }

  /** Danh sách CV chỉ hỏi một lần, lúc người dùng mở bảng chọn lần đầu. */
  private loadResumes(): void {
    this.resumesAsked = true;
    this.resumesLoading = true;
    this.resumeService.searchResumes(0, 50, '').subscribe({
      next: (response: ResponseBackend) => {
        this.resumesLoading = false;
        const rows: ResumeSummary[] = response.data?.items ?? [];
        // CV chính lên đầu, nó là cái người ta muốn đính kèm trong hầu hết lần.
        this.resumes = [...rows.filter(row => row.primary), ...rows.filter(row => !row.primary)];
      },
      error: () => {
        this.resumesLoading = false;
        this.resumes = [];
        // Hỏi lại được ở lần mở sau: danh sách rỗng vì lệnh hỏng khác hẳn với
        // danh sách rỗng vì chưa có CV nào, mà bảng chọn thì không phân biệt nổi.
        this.resumesAsked = false;
      }
    });
  }

  // Bấm ra ngoài thì đóng bảng chọn. Dùng pointerdown chứ không dùng click:
  // bấm vào một CV trong bảng sẽ đóng bảng ở ngay trình xử lý của nó, nếu nghe
  // click thì sự kiện ngoài chạy trước và bảng đóng mất trước khi chọn xong.
  @HostListener('document:pointerdown', ['$event'])
  onOutside(event: Event): void {
    if (!this.pickerOpen) {
      return;
    }
    const inside = this.attachBox?.nativeElement.contains(event.target as Node);
    if (!inside) {
      this.pickerOpen = false;
    }
  }

  ask(key: string): void {
    this.question = this.translate.instant(key);
    this.send();
  }

  send(): void {
    const message = this.question.trim();
    if (this.sending || !message) {
      return;
    }
    if (message.length > MAX_MESSAGE) {
      return;
    }

    // Lịch sử phải lấy TRƯỚC khi thêm câu hỏi mới: backend nhận câu hỏi ở
    // trường message, gửi kèm trong history nữa là nó thấy câu đó hai lần.
    const history = this.buildHistory();
    this.pickerOpen = false;
    this.push({role: 'user', content: message, jobs: [], failed: false});
    this.question = '';
    this.sending = true;

    const body: AgentChatRequest = {
      message: message,
      resumeId: this.attached?.id ?? null,
      history: history
    };

    this.agentService.chat(body).subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success || !response.data) {
          this.fail(response.message);
          return;
        }
        const answer = response.data as AgentChatResponse;
        this.push({
          role: 'assistant',
          content: answer.reply ?? '',
          jobs: answer.jobs ?? [],
          failed: false
        });
        this.save();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        this.fail(this.errorText(error));
      }
    });
  }

  /**
   * Hỏi lại câu vừa hỏng. Bỏ lượt báo hỏng lẫn câu hỏi đi kèm rồi gửi lại
   * nguyên văn, để lịch sử không đọng một lượt trống giữa dòng hội thoại.
   */
  retry(): void {
    if (this.sending) {
      return;
    }
    const last = this.turns[this.turns.length - 1];
    if (!last?.failed) {
      return;
    }
    this.turns.pop();
    const asked = this.turns.pop();
    this.question = asked?.content ?? '';
    this.send();
  }

  reset(): void {
    this.turns = [];
    this.question = '';
    this.save();
  }

  /** Enter gửi, Shift+Enter xuống dòng — thói quen của mọi ô chat. */
  onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  html(turn: ChatTurn): string {
    return this.markdown.render(turn.content);
  }

  jobsOf(turn: ChatTurn): HomeJob[] {
    return turn.jobs ?? [];
  }

  private push(turn: ChatTurn): void {
    this.turns.push(turn);
    this.scrollPending = true;
  }

  private fail(message: string): void {
    this.push({
      role: 'assistant',
      content: message || this.translate.instant('common.systemError'),
      jobs: [],
      failed: true
    });
  }

  /**
   * Lịch sử gửi lên: chỉ văn bản, bỏ lượt hỏng, cắt theo đúng hai trần của
   * backend. Cắt ở đuôi vì lượt gần nhất mới là thứ giữ mạch câu chuyện.
   */
  private buildHistory(): ChatMessage[] {
    return this.turns
      .filter(turn => !turn.failed && turn.content.trim())
      .slice(-MAX_HISTORY)
      .map(turn => ({role: turn.role, content: turn.content.slice(0, MAX_CONTENT)}));
  }

  /**
   * Thông điệp của backend đã bằng tiếng Việt và chỉ đúng chỗ sai, nên ưu tiên
   * dùng nguyên văn; chỉ những mã mà người dùng tự xử lý được mới viết lại cho
   * rõ phải làm gì.
   */
  private errorText(error: HttpErrorResponse): string {
    const sent = error.error?.message ?? '';
    if (error.status === 401) {
      return this.translate.instant('agent.needLogin');
    }
    if (error.status === 404) {
      return this.translate.instant('agent.resumeGone');
    }
    if (error.status === 503) {
      return this.translate.instant('agent.busy');
    }
    if (error.status === 0) {
      return this.translate.instant('common.networkError');
    }
    return sent || this.translate.instant('common.systemError');
  }

  // ---------- Giữ hội thoại qua lần tải lại trang ----------

  private save(): void {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(this.turns.slice(-MAX_TURNS_SAVED)));
    } catch {
      // Hết chỗ hoặc trình duyệt chặn lưu trữ: hội thoại chỉ sống tới khi tải
      // lại trang, không hỏng gì thêm.
    }
  }

  private restore(): void {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? '[]');
      if (Array.isArray(saved)) {
        this.turns = saved.filter((turn: ChatTurn) => turn?.role && typeof turn.content === 'string');
      }
    } catch {
      this.turns = [];
    }
  }
}
