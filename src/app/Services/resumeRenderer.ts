// Đổ dữ liệu CV vào HTML mẫu do backend quản lý, và đọc/ghi dữ liệu theo đường dẫn.
//
// Mẫu là HTML rỗng đánh dấu bằng ba thuộc tính:
//   data-repeat="experiences"        nhân bản phần tử cho từng phần tử của mảng
//   data-repeat="sectionItems.AWARD" nhân bản theo nhóm mục tuỳ biến có mã đó
//   data-field="profile.email"       điền giá trị theo đường dẫn từ gốc dữ liệu
//   data-field="companyName"         điền giá trị của phần tử đang được lặp
// data-section-code chỉ để backend nhận diện mục, dựng hình không cần tới.
//
// Chế độ sửa gắn thêm data-path mang đường dẫn tuyệt đối (experiences.2.position)
// để màn sửa biết mỗi ô trên trang ứng với chỗ nào trong dữ liệu.

import {BLANK_ITEM, ResumeContent} from '../Models/resume';

export interface RenderOptions {
  /** Giữ lại dấu hiệu và bật sửa tại chỗ thay vì dựng HTML sạch để lưu. */
  editable?: boolean;
  /**
   * Địa chỉ ảnh đại diện của CV, do backend dựng từ profile.avatarFileId.
   *
   * Truyền qua đây chứ KHÔNG nhét vào dữ liệu CV: thân của PUT được dựng bằng
   * cách rải dữ liệu ra, nên nhét vào là gửi ngược lên một trường backend
   * không nhận.
   */
  avatarUrl?: string | null;
}

/** Ô ảnh đại diện trong mẫu: <img data-field="avatarUrl"/>. */
const AVATAR_FIELD = 'avatarUrl';

/** Trường số: ô sửa luôn cho ra chuỗi, ghi thẳng vào sẽ gửi "3.4" thay vì 3.4. */
const NUMBER_FIELDS = ['gpa', 'gpaScale'];

/**
 * Backend chỉ nhận ngày theo ISO: yyyy hoặc yyyy-MM cho mốc thời gian, yyyy-MM-dd
 * cho ngày sinh. Người Việt lại gõ 06/2024, nên dữ liệu giữ dạng ISO còn trên tờ
 * CV hiện dạng quen mắt; hai chiều quy đổi nằm ở displayDate và parseDate.
 */
const MONTH_FIELDS = ['startDate', 'endDate', 'issuedDate', 'expiredDate'];
const DAY_FIELDS = ['dateOfBirth'];

export function displayDate(field: string, value: string): string {
  if (DAY_FIELDS.includes(field)) {
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return day ? `${day[3]}/${day[2]}/${day[1]}` : value;
  }
  if (!MONTH_FIELDS.includes(field)) {
    return value;
  }
  const month = /^(\d{4})-(\d{2})$/.exec(value);
  return month ? `${month[2]}/${month[1]}` : value;
}

/** Trả lại chuỗi gõ vào nếu không hiểu được, để màn sửa còn báo đúng ô nào sai. */
export function parseDate(field: string, text: string): string {
  const input = text.trim();
  if (!input) {
    return '';
  }
  if (DAY_FIELDS.includes(field)) {
    const day = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(input);
    return day ? `${day[3]}-${pad(day[2])}-${pad(day[1])}` : input;
  }
  if (!MONTH_FIELDS.includes(field)) {
    return input;
  }
  const month = /^(\d{1,2})[\/\-.](\d{4})$/.exec(input);
  if (month) {
    return `${month[2]}-${pad(month[1])}`;
  }
  const iso = /^(\d{4})[\-\/.](\d{1,2})$/.exec(input);
  if (iso) {
    return `${iso[1]}-${pad(iso[2])}`;
  }
  return input;
}

export function isDateField(field: string): boolean {
  return MONTH_FIELDS.includes(field) || DAY_FIELDS.includes(field);
}

function pad(value: string): string {
  return value.length < 2 ? '0' + value : value;
}

export function renderResume(templateHtml: string, data: ResumeContent, options: RenderOptions = {}): string {
  const root = parse(templateHtml);
  expandRepeats(root, data, options.editable === true);
  fillFields(root, data, options.editable === true, options.avatarUrl ?? '');
  return root.innerHTML;
}

/** Tên các mảng mà mẫu này có chỗ hiển thị, ví dụ ['experiences', 'sectionItems.INTEREST']. */
export function repeatPathsOf(templateHtml: string): string[] {
  const found = parse(templateHtml).querySelectorAll<HTMLElement>('[data-repeat]');
  const paths = Array.from(found).map(node => node.dataset['repeat'] ?? '');
  return Array.from(new Set(paths.filter(Boolean)));
}

/** Các đường dẫn tuyệt đối mà mẫu này có chỗ hiển thị, ví dụ ['profile.email']. */
export function absoluteFieldsOf(templateHtml: string): string[] {
  const found = parse(templateHtml).querySelectorAll<HTMLElement>('[data-field]');
  const paths = Array.from(found)
    .map(node => node.dataset['field'] ?? '')
    .filter(path => path.includes('.'));
  return Array.from(new Set(paths));
}

export function readAt(data: ResumeContent, path: string): unknown {
  return walk(data, path.split('.'));
}

/**
 * Ghi một giá trị vào dữ liệu theo đường dẫn tuyệt đối. Đây là chiều ngược của
 * data-path: người dùng gõ trên tờ CV, giá trị chảy về đúng ô trong dữ liệu, còn
 * HTML chỉ là bề mặt dựng lại được từ dữ liệu.
 */
export function writeAt(data: ResumeContent, path: string, text: string): void {
  const field = path.split('.').pop() ?? '';
  if (isDateField(field)) {
    writeRawAt(data, path, parseDate(field, text));
    return;
  }
  if (!NUMBER_FIELDS.includes(field)) {
    writeRawAt(data, path, text);
    return;
  }
  const value = Number.parseFloat(text.replace(',', '.'));
  writeRawAt(data, path, Number.isFinite(value) ? value : null);
}

/** Ghi giá trị nguyên kiểu, dùng cho ô không phải chữ như cờ "đang làm". */
export function writeRawAt(data: ResumeContent, path: string, value: unknown): void {
  const tokens = path.split('.');
  const last = tokens.pop();
  if (!last) {
    return;
  }
  const holder = walk(data, tokens) as {[key: string]: unknown} | undefined;
  if (holder) {
    holder[last] = value;
  }
}

/** Mảng ứng với một đường dẫn data-repeat, tạo sẵn nhóm mục nếu chưa có. */
export function listAt(data: ResumeContent, repeatPath: string, create: boolean = false): object[] | null {
  if (!repeatPath.startsWith('sectionItems.')) {
    const value = (data as unknown as {[key: string]: unknown})[repeatPath];
    return Array.isArray(value) ? value : null;
  }

  const code = repeatPath.slice('sectionItems.'.length);
  let group = data.sectionItems.find(item => item.sectionCode === code);
  if (!group && create) {
    group = {sectionCode: code, items: []};
    data.sectionItems.push(group);
  }
  return group ? group.items : null;
}

/** Phần tử rỗng đúng kiểu cho một đường dẫn data-repeat. */
export function blankFor(repeatPath: string): object {
  const key = repeatPath.startsWith('sectionItems.') ? 'sectionItems' : repeatPath;
  const factory = BLANK_ITEM[key];
  return factory ? factory() : {};
}

// Có mẫu đặt data-repeat và data-field lên cùng một phần tử (ví dụ ô kỹ năng:
// <span data-repeat="skills" data-field="name">). querySelectorAll chỉ trả về
// phần tử con, nên phải xét cả chính phần tử gốc, không thì những ô đó rỗng.
function slotsIn(scope: HTMLElement, selector: string): HTMLElement[] {
  const found = Array.from(scope.querySelectorAll<HTMLElement>(selector));
  if (scope.matches(selector)) {
    found.unshift(scope);
  }
  return found;
}

function parse(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

function expandRepeats(root: HTMLElement, data: ResumeContent, editable: boolean): void {
  for (const holder of Array.from(root.querySelectorAll<HTMLElement>('[data-repeat]'))) {
    const parent = holder.parentNode;
    const repeatPath = holder.dataset['repeat'] ?? '';
    if (!parent || !repeatPath) {
      continue;
    }

    const items = listAt(data, repeatPath) ?? [];
    items.forEach((item, index) => {
      const clone = holder.cloneNode(true) as HTMLElement;
      clone.removeAttribute('data-repeat');
      // Đường dẫn tương đối của phần tử được lặp nối thành tuyệt đối ngay tại
      // đây. Nếu để lượt điền cuối tự suy ra thì không còn biết phần tử nào là
      // phần tử thứ mấy.
      rebase(clone, `${repeatPath}.${index}`);
      if (editable) {
        clone.setAttribute('data-item', `${repeatPath}.${index}`);
      }
      fillItem(clone, item, editable);
      parent.insertBefore(clone, holder);
    });

    parent.removeChild(holder);
  }
}

// Đổi data-field tương đối thành tuyệt đối, bỏ qua ô đã mang đường dẫn có dấu
// chấm vì đó là đường dẫn tính từ gốc dữ liệu, không thuộc phần tử đang lặp.
function rebase(scope: HTMLElement, prefix: string): void {
  for (const slot of slotsIn(scope, '[data-field]')) {
    const path = slot.dataset['field'] ?? '';
    if (!path.includes('.')) {
      slot.dataset['field'] = `${prefix}.${path}`;
      slot.setAttribute('data-relative', path);
    }
  }
}

// Điền một phần tử được lặp: tra bằng tên trường ngắn vì nguồn chính là phần tử
// đó. Ô mang đường dẫn tuyệt đối nằm lẫn trong đây được để dành cho lượt cuối.
function fillItem(scope: HTMLElement, item: object, editable: boolean): void {
  for (const slot of slotsIn(scope, '[data-relative]')) {
    const field = slot.dataset['relative'] ?? '';
    setText(slot, field, walk(item, [field]));
    mark(slot, editable);
  }
}

// Lượt cuối ở gốc dữ liệu. Ô đã điền ở vòng lặp không còn data-field nên không
// bị điền lại bằng dữ liệu gốc rồi thành rỗng.
function fillFields(root: HTMLElement, data: ResumeContent, editable: boolean,
                    avatarUrl: string): void {
  for (const slot of Array.from(root.querySelectorAll<HTMLElement>('[data-field]'))) {
    const field = slot.dataset['field'] ?? '';
    const path = field.split('.');
    if (slot instanceof HTMLImageElement) {
      fillImage(slot, field, walk(data, path), avatarUrl);
      continue;
    }
    setText(slot, path[path.length - 1] ?? '', walk(data, path));
    mark(slot, editable);
  }
}

/**
 * Đổ ảnh vào một ô <img>.
 *
 * Không có ảnh thì GỠ hẳn thẻ đi, không để lại <img> rỗng: trình duyệt vẽ ô
 * ảnh vỡ, và tờ CV in ra mang một dấu hỏng mà người dùng không tạo ra.
 *
 * Ô ảnh không bao giờ được contenteditable — gõ vào một tấm ảnh thì được gì.
 */
function fillImage(slot: HTMLElement, field: string, value: unknown, avatarUrl: string): void {
  // avatarUrl do backend dựng và truyền qua options, không nằm trong dữ liệu
  // CV; mọi ô ảnh khác thì lấy thẳng giá trị ở đường dẫn của nó.
  const src = field === AVATAR_FIELD ? avatarUrl : String(value ?? '');
  if (!src) {
    slot.remove();
    return;
  }
  slot.setAttribute('src', src);
  slot.removeAttribute('data-field');
  slot.removeAttribute('data-relative');
}

function mark(slot: HTMLElement, editable: boolean): void {
  if (editable) {
    slot.setAttribute('data-path', slot.dataset['field'] ?? '');
    slot.setAttribute('contenteditable', 'true');
    slot.setAttribute('spellcheck', 'false');
  }
  slot.removeAttribute('data-field');
  slot.removeAttribute('data-relative');
}

function setText(slot: HTMLElement, field: string, value: unknown): void {
  // textContent chứ không phải innerHTML: dữ liệu người dùng nhập không được
  // phép trở thành thẻ HTML trong tờ CV. Giá trị backend lưu có thể đã bọc thẻ
  // <p>, bóc ra để người dùng không thấy thẻ hiện nguyên văn trên trang.
  const text = value === null || value === undefined ? '' : stripTags(String(value));
  slot.textContent = isDateField(field) ? displayDate(field, text) : text;
}

function stripTags(text: string): string {
  if (!text.includes('<')) {
    return text;
  }
  const holder = document.createElement('div');
  holder.innerHTML = text;
  return (holder.textContent ?? '').trim();
}

function walk(source: unknown, tokens: string[]): unknown {
  let cursor: unknown = source;
  for (const token of tokens) {
    if (cursor === null || cursor === undefined) {
      return undefined;
    }
    // Mảng sectionItems tra theo mã mục chứ không theo số thứ tự, và tra xong
    // thì phải đi tiếp vào items: đường dẫn sectionItems.AWARD.0.title dùng cả
    // hai kiểu chỉ mục, nếu dừng ở nhóm thì token "0" không tìm thấy gì.
    if (Array.isArray(cursor) && !/^\d+$/.test(token)) {
      const group = cursor.find(entry => (entry as {sectionCode?: string}).sectionCode === token);
      cursor = group ? (group as {items?: unknown}).items : undefined;
    } else {
      cursor = (cursor as {[name: string]: unknown})[token];
    }
  }
  return cursor;
}
