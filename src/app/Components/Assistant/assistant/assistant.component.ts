// Trợ lý tìm việc: hỏi bằng tiếng thường, backend tìm tin đang mở rồi viết câu
// trả lời.
//
// KHÔNG PHẢI MỘT TRANG. Đây là khung nổi mở ra từ Jobi ở góc dưới bên phải, nên
// nó không có thanh menu, không có đường dẫn riêng, và đi theo người dùng qua
// mọi màn. Hỏi trợ lý giữa lúc đang đọc một tin tuyển dụng thì không phải rời
// khỏi tin đó.
//
// AI NHỚ HỘI THOẠI THÌ TUỲ NGƯỜI HỎI LÀ AI.
//   Đã đăng nhập: backend lưu từng lượt và trả về conversationId. Gửi lại mã
//     đó ở lượt sau là nó tự nạp lịch sử của chính nó — FE không gửi kèm
//     history nữa, gửi thêm là backend đọc cùng một đoạn hai lần. Đóng trình
//     duyệt rồi mở lại vẫn còn, và còn trên cả máy khác.
//   Chưa đăng nhập: backend không lưu gì cả. Mạch chuyện hoàn toàn do FE gửi
//     kèm ở trường history, và chỉ sống trong một phiên trình duyệt.
//
// ĐÍNH KÈM CV thì bắt buộc đăng nhập và CV phải của chính người hỏi.
//
// MỘT LƯỢT MẤT 9–18 GIÂY vì backend gọi mô hình ngôn ngữ hai lần. Nên màn này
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
import {AGENT_CHAT_STORE_KEY} from '../../../app.constants';
import {
  AgentAction,
  AgentChatRequest,
  AgentChatResponse,
  ChatMessage,
  ChatTurn,
  Conversation,
  ConversationDetail,
  ConversationMessage
} from '../../../Models/agent';
import {HomeJob} from '../../../Models/home';
import {PagedItems, ResponseBackend, SpringPage} from '../../../Models/response';
import {ResumeTemplate} from '../../../Models/resume';
import {ResumeSummary} from '../../../Models/resume';
import {AgentService} from '../../../Services/agentService';
import {ResumeService} from '../../../Services/resumeService';
import {JobText} from '../../../Services/jobText';
import {MarkdownText} from '../../../Services/markdownText';
import {TokenService} from '../../../Services/tokenService';

/** Ràng buộc của backend, chặn luôn ở đây để không tốn một lượt gọi hỏng. */
const MAX_MESSAGE = 2000;
const MAX_HISTORY = 50;
const MAX_CONTENT = 4000;

/** Số đoạn chat lấy về một lần; danh sách này để tìm lại, không để duyệt hết. */
const CONVERSATION_PAGE = 30;
/** Chờ bấy nhiêu sau phím cuối cùng rồi mới tìm đoạn chat. */
const LIST_SEARCH_DELAY_MS = 300;

/**
 * Giữ hội thoại của KHÁCH qua lần tải lại trang; đã đăng nhập thì backend giữ.
 * Tên khoá nằm ở app.constants vì lúc đăng xuất thanh menu cũng phải dọn nó.
 */
const MAX_TURNS_SAVED = 20;

/** Câu mẫu cho màn trống, đặt ở i18n nên đổi được theo ngôn ngữ. */
const SAMPLE_KEYS = ['agent.sample1', 'agent.sample2', 'agent.sample3'];

/** Số mẫu nạp một lần. Bảng chọn trong khung chat không cần phân trang. */
const TEMPLATE_PAGE_SIZE = 20;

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

  /**
   * Đoạn chat backend đang giữ. null nghĩa là lượt tới sẽ mở một đoạn mới —
   * hoặc không mở gì cả, nếu người hỏi là khách.
   */
  conversationId: number | null = null;

  /* ---------- Tạo CV: chọn mẫu ---------- */

  /**
   * Bảng chọn mẫu CV, mở khi backend trả action SELECT_RESUME_TEMPLATE.
   *
   * KHÔNG khôi phục được sau khi tải lại trang: backend không lưu `action`.
   * Người dùng nhắn lại "tạo CV" là được mời chọn lần nữa.
   */
  templatesOpen: boolean = false;
  templates: ResumeTemplate[] = [];
  loadingTemplates: boolean = false;
  templatesFailed: boolean = false;

  /** Mẫu đang gửi. Khoá cả bảng trong lúc chờ: bấm hai lần là hai CV. */
  choosing: number = 0;
  /** Đang nạp một đoạn chat: màn trống lúc này không phải là chưa hỏi gì. */
  threadLoading: boolean = false;

  /** Danh sách đoạn chat cũ, đoạn vừa nói gần đây nhất lên đầu. */
  conversations: Conversation[] = [];
  listOpen: boolean = false;
  listLoading: boolean = false;
  /**
   * Từ khoá tìm theo tiêu đề đoạn chat — lọc duy nhất mà backend nhận cho
   * agent/conversations/search. Danh sách chỉ lấy 30 đoạn gần nhất, nên không
   * có ô tìm thì đoạn cũ hơn thế không bao giờ mở lại được.
   */
  listKeyword: string = '';
  private listTimer: ReturnType<typeof setTimeout> | null = null;
  /** Lần tìm mới nhất; câu trả lời của lần gõ trước về muộn thì bỏ. */
  private listToken: number = 0;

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
  @ViewChild('listBox') listBox?: ElementRef<HTMLElement>;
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
    if (!this.shown || this.sending) {
      return;
    }
    // Esc gỡ thứ đang phủ lên trên trước, rồi mới tới cả khung.
    if (this.listOpen || this.pickerOpen) {
      this.listOpen = false;
      this.pickerOpen = false;
      return;
    }
    this.close();
  }

  constructor(private http: HttpClient, private translate: TranslateService) {
  }

  agentService: AgentService = new AgentService(this.http);
  resumeService: ResumeService = new ResumeService(this.http);
  tokenService: TokenService = new TokenService();
  text: JobText = new JobText(this.translate);
  markdown: MarkdownText = new MarkdownText();

  ngOnInit() {
    if (this.isGuest) {
      this.restore();
      return;
    }
    // Đã đăng nhập thì backend mới là nơi giữ hội thoại, không phải máy này.
    this.loadLatest();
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

  // ---------- Đoạn chat cũ ----------

  /**
   * Mở khung là nạp luôn đoạn gần nhất, không đợi người dùng đi tìm: hội thoại
   * bỏ dở ở máy khác cũng phải hiện ra đúng chỗ nó đang dở.
   */
  private loadLatest(): void {
    this.threadLoading = true;
    this.agentService.getLatestConversation().subscribe({
      next: (response: ResponseBackend) => {
        this.threadLoading = false;
        const detail = response.data as ConversationDetail | null;
        if (detail) {
          this.apply(detail);
          return;
        }
        // Chưa chat lần nào trên tài khoản này: có thể vẫn còn đoạn đã hỏi lúc
        // chưa đăng nhập, nó nằm ở máy.
        this.restore();
      },
      error: () => {
        this.threadLoading = false;
        this.restore();
      }
    });
  }

  toggleList(): void {
    if (this.sending) {
      return;
    }
    this.listOpen = !this.listOpen;
    if (this.listOpen) {
      this.pickerOpen = false;
      // Hỏi lại mỗi lần mở: vừa chat xong là danh sách đã khác, và đây là lệnh
      // nhẹ chứ không phải một lượt gọi mô hình ngôn ngữ.
      this.loadConversations();
    }
  }

  /** Gõ vào ô tìm: chờ người dùng ngừng tay một nhịp rồi mới hỏi, không hỏi theo từng chữ. */
  onListKeyword(): void {
    if (this.listTimer) {
      clearTimeout(this.listTimer);
    }
    this.listTimer = setTimeout(() => {
      this.listTimer = null;
      this.loadConversations();
    }, LIST_SEARCH_DELAY_MS);
  }

  loadConversations(): void {
    if (this.listTimer) {
      clearTimeout(this.listTimer);
      this.listTimer = null;
    }
    const token = ++this.listToken;
    this.listLoading = true;
    this.agentService.searchConversations(0, CONVERSATION_PAGE, this.listKeyword.trim()).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.listToken) {
          return;
        }
        this.listLoading = false;
        this.conversations = (response.data as Partial<PagedItems<Conversation>> | null)?.items ?? [];
      },
      error: () => {
        if (token !== this.listToken) {
          return;
        }
        this.listLoading = false;
        this.conversations = [];
      }
    });
  }

  openConversation(row: Conversation): void {
    this.listOpen = false;
    if (row.id === this.conversationId || this.sending) {
      return;
    }
    this.threadLoading = true;
    this.turns = [];
    // Bỏ mã đoạn cũ ngay từ đây: mở không được thì màn hình trống, mà màn hình
    // trống còn đeo mã một đoạn chat thì câu hỏi kế tiếp lại nối vào một đoạn
    // người dùng không còn nhìn thấy.
    this.conversationId = null;
    this.agentService.getConversation(row.id).subscribe({
      next: (response: ResponseBackend) => {
        this.threadLoading = false;
        const detail = response.data as ConversationDetail | null;
        if (detail) {
          this.apply(detail);
          return;
        }
        this.fail(this.translate.instant('agent.chatGone'));
      },
      error: (error: HttpErrorResponse) => {
        this.threadLoading = false;
        this.fail(error.status === 404
          ? this.translate.instant('agent.chatGone')
          : this.translate.instant('common.systemError'));
      }
    });
  }

  /**
   * Đổ một đoạn chat của backend lên màn.
   *
   * Hai chỗ không tin lời khai của backend: role khai là chuỗi tự do chứ không
   * phải hai giá trị cố định, nên hạ chữ thường rồi mới so — khai sai hoa
   * thường thì mất trắng cả đoạn chat; và jobs lưu dưới dạng khối JSON tự do,
   * nên có thể không phải mảng.
   */
  private apply(detail: ConversationDetail): void {
    this.conversationId = detail.id;
    this.turns = (detail.messages ?? [])
      .map((row: ConversationMessage) => ({
        role: (row.role ?? '').toLowerCase(),
        content: row.content ?? '',
        jobs: Array.isArray(row.jobs) ? row.jobs : [],
        failed: false
      }))
      .filter(turn => turn.role === 'user' || turn.role === 'assistant')
      .map(turn => this.rendered({...turn, role: turn.role as 'user' | 'assistant'}));
    this.scrollPending = true;
  }

  dateText(value: string): string {
    return this.text.dateText(value);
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
    if (this.pickerOpen) {
      this.listOpen = false;
      if (!this.resumesAsked && this.tokenService.isLoggedIn()) {
        this.loadResumes();
      }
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
        const rows = (response.data as Partial<PagedItems<ResumeSummary>> | null)?.items ?? [];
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

  // Bấm ra ngoài thì đóng bảng đang mở. Dùng pointerdown chứ không dùng click:
  // bấm vào một hàng trong bảng sẽ đóng bảng ở ngay trình xử lý của nó, nếu
  // nghe click thì sự kiện ngoài chạy trước và bảng đóng mất trước khi chọn xong.
  @HostListener('document:pointerdown', ['$event'])
  onOutside(event: Event): void {
    const target = event.target as Node;
    if (this.pickerOpen && !this.attachBox?.nativeElement.contains(target)) {
      this.pickerOpen = false;
    }
    if (this.listOpen && !this.listBox?.nativeElement.contains(target)) {
      this.listOpen = false;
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
    this.question = '';
    this.dispatch(message);
  }

  /**
   * Gửi một lượt chat.
   *
   * `templateRevisionId` là THAM SỐ chứ không phải trường của component, và đó
   * là chủ ý: mỗi lượt mang giá trị này có thể tạo thêm một CV, nên không được
   * tồn tại chỗ nào để nó dính lại sang lượt sau.
   */
  private dispatch(message: string, templateRevisionId?: number): void {

    // Gửi mã đoạn chat mà không kèm token thì backend trả 401, kể cả khi câu
    // hỏi vốn công khai — nên khách thì tuyệt đối không gửi.
    const saved = this.isGuest ? null : this.conversationId;

    this.pickerOpen = false;
    this.listOpen = false;
    this.templatesOpen = false;
    this.push({role: 'user', content: message, jobs: [], failed: false});
    this.sending = true;

    const body: AgentChatRequest = {
      message: message,
      resumeId: this.attached?.id ?? null,
      conversationId: saved,
      // Có mã đoạn chat thì backend tự nạp lịch sử của nó; gửi thêm là nó đọc
      // cùng một đoạn hai lần. Chưa có mã thì mạch chuyện nằm cả ở đây.
      history: saved === null ? this.buildHistory() : []
    };

    // Chỉ đính khi lượt này THẬT SỰ là lượt chọn mẫu.
    if (templateRevisionId) {
      body.templateRevisionId = templateRevisionId;
    }

    this.agentService.chat(body).subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success || !response.data) {
          this.fail(response.message);
          return;
        }
        const answer = response.data as AgentChatResponse;
        // Lượt đầu của người đã đăng nhập mở ra một đoạn mới: nhớ lấy mã, từ
        // lượt sau backend tự lo lịch sử.
        this.conversationId = answer.conversationId ?? this.conversationId;
        const created = answer.action?.type === 'RESUME_CREATED' ? answer.action : null;
        this.push({
          role: 'assistant',
          content: answer.reply ?? '',
          jobs: answer.jobs ?? [],
          failed: false,
          resume: created ? {id: created.resumeId, title: created.resumeTitle} : undefined
        });
        this.applyAction(answer.action ?? null);
        this.save();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        this.choosing = 0;
        this.fail(this.errorText(error, saved !== null));
        // Mẫu đã bị tắt hoặc xoá giữa chừng: danh sách trên màn đã cũ.
        if (error.status === 400 && error.error?.message
          && String(error.error.message).includes('RESUME_TEMPLATE_NOT_FOUND')) {
          this.openTemplates();
        }
      }
    });
  }

  /* ---------- Tạo CV ---------- */

  /**
   * Làm theo việc backend yêu cầu sau một lượt.
   *
   * Chỉ đọc `action`, không đọc `reply`: lượt tạo CV hỏng vẫn trả HTTP 200 với
   * một câu giải thích tử tế trong `reply`, và đoán theo câu chữ là sai.
   */
  private applyAction(action: AgentAction | null): void {
    this.choosing = 0;
    if (action?.type === 'SELECT_RESUME_TEMPLATE') {
      this.openTemplates();
    }
  }

  openTemplates(): void {
    this.templatesOpen = true;
    this.templatesFailed = false;
    // Đã có danh sách thì dùng lại; mẫu không đổi giữa hai lượt chat.
    if (this.templates.length) {
      return;
    }
    this.loadingTemplates = true;

    this.resumeService.searchTemplates(0, TEMPLATE_PAGE_SIZE, '').subscribe({
      next: (response: ResponseBackend) => {
        this.loadingTemplates = false;
        const data = (response.data ?? {}) as Partial<PagedItems<ResumeTemplate> & SpringPage<ResumeTemplate>>;
        const items = data.items ?? data.content;
        if (!response.success || !Array.isArray(items)) {
          this.templatesFailed = true;
          return;
        }
        this.templates = items;
        this.templatesFailed = !this.templates.length;
      },
      error: () => {
        this.loadingTemplates = false;
        this.templatesFailed = true;
      }
    });
  }

  closeTemplates(): void {
    this.templatesOpen = false;
  }

  /** Nhãn của một mẫu theo ngôn ngữ đang dùng. */
  templateName(item: ResumeTemplate): string {
    return (this.translate.currentLang === 'en' && item.nameEn ? item.nameEn : item.name) || '';
  }

  /**
   * Chọn một mẫu: gửi đúng một lượt mang templateRevisionId.
   *
   * Khoá bằng `choosing` chứ không chỉ bằng `sending`: hai cú bấm trong cùng
   * một nhịp là hai CV, và không có đường nào gỡ lại.
   */
  chooseTemplate(item: ResumeTemplate): void {
    if (this.sending || this.choosing || !item.revisionId) {
      return;
    }
    this.choosing = item.revisionId;
    this.dispatch(
      this.translate.instant('agent.pickedTemplate', {name: this.templateName(item)}),
      item.revisionId);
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

  /**
   * Bắt đầu lại từ đầu. Bỏ mã đoạn chat đi là lượt tới mở một đoạn mới ở
   * backend; đoạn cũ không mất, nó nằm trong danh sách đoạn chat.
   */
  reset(): void {
    this.turns = [];
    this.question = '';
    this.conversationId = null;
    this.save();
  }

  /** Enter gửi, Shift+Enter xuống dòng — thói quen của mọi ô chat. */
  onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  /**
   * Dựng sẵn HTML cho một lượt của trợ lý.
   *
   * Gọi ở chỗ TẠO lượt, không gọi từ template: hàm trong template chạy lại ở
   * mọi vòng change detection.
   */
  private rendered(turn: ChatTurn): ChatTurn {
    return turn.role === 'assistant' && !turn.failed
      ? {...turn, html: this.markdown.render(turn.content)}
      : turn;
  }

  jobsOf(turn: ChatTurn): HomeJob[] {
    return turn.jobs ?? [];
  }

  /**
   * Bấm vào một tin trong dải ngang. Màn hẹp thì khung phủ kín trang, nên để
   * khung nguyên đó là người dùng bấm xong chẳng thấy gì đổi — tin mở ra sau
   * lưng khung. Màn rộng khung nằm cạnh trang, nhìn thấy cả hai, nên để yên.
   *
   * 620px là đúng ngưỡng mà stylesheet bật nền mờ và cho khung chiếm cả màn.
   */
  onJobOpen(): void {
    if (window.matchMedia('(max-width: 620px)').matches) {
      this.close();
    }
  }

  private push(turn: ChatTurn): void {
    this.turns.push(this.rendered(turn));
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
  private errorText(error: HttpErrorResponse, sentConversation: boolean): string {
    const sent = error.error?.message ?? '';
    if (error.status === 401) {
      return this.translate.instant('agent.needLogin');
    }
    if (error.status === 404) {
      // 404 giờ có hai nghĩa: CV không còn, hoặc đoạn chat không còn là của
      // mình. Bỏ mã đoạn chat đi để lượt sau bắt đầu lại từ đầu — nếu thủ phạm
      // thật ra là CV thì lượt sau vẫn 404 và lúc đó lời nhắn mới nói đúng.
      if (sentConversation) {
        this.conversationId = null;
        return this.translate.instant('agent.chatGone');
      }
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

  // ---------- Giữ hội thoại của khách qua lần tải lại trang ----------

  private save(): void {
    // Đã đăng nhập thì backend giữ rồi; lưu thêm ở máy chỉ tạo ra một bản thứ
    // hai để về sau lệch nhau.
    if (!this.isGuest) {
      return;
    }
    try {
      // Bỏ trường html ra: nó chỉ để hiện, dựng lại được bất cứ lúc nào, và
      // giữ nó thì chỗ lưu phình gần gấp đôi mà sessionStorage có hạn.
      const saved = this.turns.slice(-MAX_TURNS_SAVED)
        .map(({html, ...turn}) => turn);
      sessionStorage.setItem(AGENT_CHAT_STORE_KEY, JSON.stringify(saved));
    } catch {
      // Hết chỗ hoặc trình duyệt chặn lưu trữ: hội thoại chỉ sống tới khi tải
      // lại trang, không hỏng gì thêm.
    }
  }

  private restore(): void {
    try {
      const saved = JSON.parse(sessionStorage.getItem(AGENT_CHAT_STORE_KEY) ?? '[]');
      if (Array.isArray(saved)) {
        this.turns = saved
          .filter((turn: ChatTurn) => turn?.role && typeof turn.content === 'string')
          .map((turn: ChatTurn) => this.rendered(turn));
      }
    } catch {
      this.turns = [];
    }
  }
}
