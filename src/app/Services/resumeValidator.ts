// Dọn và kiểm tra nội dung CV trước khi gửi lên.
//
// Sửa tại chỗ nghĩa là người dùng gõ gì cũng được, nhưng backend lại chặt: ngày
// phải đúng ISO, đường dẫn phải có giao thức, mục nào đã khai thì không được
// thiếu trường bắt buộc. Thiếu lớp này thì mỗi lần lưu chỉ nhận được một câu
// "Dữ liệu đầu mục CV không hợp lệ" mà không biết sai ở đâu.
//
// Việc nào chỉ có một cách sửa đúng thì tự sửa, việc nào cần người dùng quyết
// thì báo ra kèm đường dẫn của ô để tô sáng.

import {ResumeContent} from '../Models/resume';

export interface ResumeProblem {
  /** Đường dẫn của ô sai, ví dụ experiences.1.companyName. */
  path: string;
  /** Khoá dịch của lý do, dưới cvEdit.err. */
  reason: string;
}

const MONTH_PATTERN = /^\d{4}(-\d{2})?$/;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Backend chỉ nhận chữ số, dấu cách và dấu cộng ở đầu: 091-234-5678 bị từ chối.
const PHONE_PATTERN = /^\+?[\d ]+$/;

const URL_FIELDS = ['url'];
const MONTH_FIELDS = ['startDate', 'endDate', 'issuedDate', 'expiredDate'];

/** Trường mà backend bắt buộc phải có nếu phần tử đó được gửi lên. */
const REQUIRED: {[list: string]: string[]} = {
  links: ['label', 'url'],
  experiences: ['companyName', 'position'],
  educations: ['schoolName'],
  skills: ['name'],
  projects: ['name'],
  certificates: ['name'],
  languages: ['languageName'],
  sectionItems: ['title']
};

const ITEM_LISTS = ['links', 'experiences', 'educations', 'skills', 'projects', 'certificates', 'languages'];

/**
 * Sửa những chỗ chỉ có một cách hiểu đúng. Làm trực tiếp trên dữ liệu đang sửa
 * chứ không trên bản sao, để người dùng thấy ngay kết quả trên tờ CV.
 */
export function normalizeResume(data: ResumeContent): void {
  data.profile.email = data.profile.email.trim();
  data.profile.phone = tidyPhone(data.profile.phone);

  for (const list of ITEM_LISTS) {
    for (const item of (data as unknown as {[key: string]: object[]})[list] ?? []) {
      normalizeItem(item as {[field: string]: unknown});
    }
  }
  for (const group of data.sectionItems) {
    for (const item of group.items) {
      normalizeItem(item as unknown as {[field: string]: unknown});
    }
  }
  for (const link of data.links) {
    // Phần lớn mẫu chỉ in đường dẫn, không in nhãn, nên người dùng không thấy ô
    // nhãn ở đâu mà điền; backend thì bắt buộc có. Lấy tên miền làm nhãn.
    if (!link.label.trim() && link.url.trim()) {
      link.label = hostOf(link.url);
    }
  }
}

function normalizeItem(item: {[field: string]: unknown}): void {
  for (const field of URL_FIELDS) {
    const value = item[field];
    if (typeof value === 'string' && value.trim()) {
      item[field] = withScheme(value.trim());
    }
  }
  // Cờ "đang làm" đi cùng ngày kết thúc là mâu thuẫn, backend từ chối thẳng.
  if (item['current'] === true) {
    item['endDate'] = '';
  }
  // Điểm phải đi kèm thang điểm và ngược lại.
  if (item['gpa'] !== undefined) {
    if (item['gpa'] !== null && (item['gpaScale'] === null || item['gpaScale'] === undefined)) {
      item['gpaScale'] = 4;
    }
    if (item['gpa'] === null && item['gpaScale'] !== null) {
      item['gpaScale'] = null;
    }
  }
}

/**
 * Những lỗi còn lại phải để người dùng tự sửa.
 *
 * Chạy trên chính dữ liệu đang hiển thị, không chạy trên bản đã lược: lược rồi
 * thì chỉ số phần tử xê dịch, tô sáng sẽ trỏ vào ô khác. Bù lại phải tự bỏ qua
 * phần tử trắng, vì màn sửa dựng sẵn phần tử trắng để có chỗ bấm vào.
 */
export function checkResume(data: ResumeContent): ResumeProblem[] {
  const problems: ResumeProblem[] = [];

  if (!data.profile.fullName.trim()) {
    problems.push({path: 'profile.fullName', reason: 'required'});
  }
  if (data.profile.email && !EMAIL_PATTERN.test(data.profile.email)) {
    problems.push({path: 'profile.email', reason: 'email'});
  }
  if (data.profile.phone && !PHONE_PATTERN.test(data.profile.phone)) {
    problems.push({path: 'profile.phone', reason: 'phone'});
  }
  if (data.profile.dateOfBirth && !DAY_PATTERN.test(data.profile.dateOfBirth)) {
    problems.push({path: 'profile.dateOfBirth', reason: 'day'});
  }

  for (const list of ITEM_LISTS) {
    const items = (data as unknown as {[key: string]: object[]})[list] ?? [];
    items.forEach((item, index) => checkItem(item, `${list}.${index}`, REQUIRED[list] ?? [], problems));
  }
  for (const group of data.sectionItems) {
    group.items.forEach((item, index) =>
      checkItem(item, `sectionItems.${group.sectionCode}.${index}`, REQUIRED['sectionItems'], problems));
  }
  return problems;
}

/** Bản sao đã bỏ hết phần tử trắng, dùng làm thân yêu cầu gửi lên. */
export function pruneResume(data: ResumeContent): ResumeContent {
  const copy = JSON.parse(JSON.stringify(data)) as ResumeContent;
  const lists = copy as unknown as {[key: string]: object[]};
  for (const list of ITEM_LISTS) {
    lists[list] = (lists[list] ?? []).filter(isFilled);
  }
  copy.sectionItems = copy.sectionItems
    .map(group => ({sectionCode: group.sectionCode, items: group.items.filter(isFilled)}))
    .filter(group => group.items.length > 0);
  return copy;
}

/**
 * Phần tử có ít nhất một chữ. Cờ true và giá trị số không tính: một dòng chỉ
 * tích "đang làm" mà không có tên công ty thì vẫn là dòng trắng.
 */
export function isFilled(item: object): boolean {
  return Object.entries(item).some(([field, value]) =>
    field !== 'id'
    && typeof value !== 'boolean'
    && typeof value !== 'number'
    && value !== null
    && value !== undefined
    && String(value).trim() !== ''
  );
}

function checkItem(item: object, prefix: string, required: string[], problems: ResumeProblem[]): void {
  if (!isFilled(item)) {
    return;
  }
  const fields = item as {[field: string]: unknown};

  for (const field of required) {
    const value = fields[field];
    if (typeof value !== 'string' || !value.trim()) {
      problems.push({path: `${prefix}.${field}`, reason: 'required'});
    }
  }
  for (const field of MONTH_FIELDS) {
    const value = fields[field];
    if (typeof value === 'string' && value.trim() && !MONTH_PATTERN.test(value)) {
      problems.push({path: `${prefix}.${field}`, reason: 'month'});
    }
  }

  const start = fields['startDate'];
  const end = fields['endDate'];
  if (typeof start === 'string' && typeof end === 'string' && start && end
    && MONTH_PATTERN.test(start) && MONTH_PATTERN.test(end) && end < start) {
    problems.push({path: `${prefix}.endDate`, reason: 'order'});
  }

  const gpa = fields['gpa'];
  const scale = fields['gpaScale'];
  if (typeof gpa === 'number' && typeof scale === 'number' && gpa > scale) {
    problems.push({path: `${prefix}.gpa`, reason: 'gpa'});
  }
}

// Dấu gạch, dấu chấm, ngoặc trong số điện thoại chỉ là cách trình bày nên bỏ
// được; còn chữ cái thì phải để người dùng tự sửa.
function tidyPhone(phone: string): string {
  const tidy = phone.trim().replace(/[().\-\/]/g, '').replace(/\s+/g, ' ').trim();
  return tidy.startsWith('+') ? '+' + tidy.slice(1).replace(/\+/g, '') : tidy.replace(/\+/g, '');
}

function withScheme(url: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : 'https://' + url;
}

function hostOf(url: string): string {
  const match = /^(?:[a-z][a-z0-9+.-]*:\/\/)?([^\/?#]+)/i.exec(url.trim());
  return (match?.[1] ?? url).replace(/^www\./i, '');
}
