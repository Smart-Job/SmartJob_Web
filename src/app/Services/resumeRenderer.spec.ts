// Ảnh trong tờ CV.
//
// Bộ kết xuất trước đây chỉ biết đổ `textContent`, nên một ô <img> sẽ nhận
// được... không gì cả, và tờ CV in ra một ô ảnh trống. Mấy bài dưới đây canh
// hai thứ: ảnh vào đúng `src`, và KHÔNG có ảnh thì thẻ bị gỡ hẳn chứ không để
// lại một ô ảnh vỡ.

import {ResumeContent} from '../Models/resume';
import {blankProfile} from '../Models/resume';
import {renderResume} from './resumeRenderer';

const TEMPLATE = [
  '<div class="cv-page" data-cv-format="1">',
  '  <header data-section-code="PERSONAL">',
  '    <img class="avatar" data-field="avatarUrl" alt=""/>',
  '    <h1 data-field="profile.fullName"></h1>',
  '  </header>',
  '</div>'
].join('\n');

function content(fullName: string): ResumeContent {
  return {
    templateRevisionId: 1,
    profile: {...blankProfile(), fullName},
    links: [], experiences: [], educations: [], skills: [],
    projects: [], certificates: [], languages: [], sectionItems: []
  } as unknown as ResumeContent;
}

function parse(html: string): HTMLDivElement {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  return holder;
}

describe('renderResume — ảnh đại diện', () => {

  it('có ảnh thì đổ vào src, không đổ vào chữ', () => {
    const html = renderResume(TEMPLATE, content('Nguyễn Văn A'),
      {avatarUrl: 'https://api.phhjob.click/api/v1/files/42/download'});
    const image = parse(html).querySelector<HTMLImageElement>('img.avatar')!;

    expect(image).not.toBeNull();
    expect(image.getAttribute('src')).toBe('https://api.phhjob.click/api/v1/files/42/download');
    // Dấu phải được gỡ, nếu không lần kết xuất sau lại đổ lần nữa.
    expect(image.hasAttribute('data-field')).toBeFalse();
  });

  it('KHÔNG có ảnh thì gỡ hẳn thẻ, không để lại ô ảnh vỡ', () => {
    const html = renderResume(TEMPLATE, content('Nguyễn Văn A'));

    expect(parse(html).querySelector('img')).toBeNull();
    expect(html).not.toContain('<img');
  });

  it('ô ảnh không bao giờ sửa tại chỗ được, kể cả ở chế độ sửa', () => {
    const html = renderResume(TEMPLATE, content('Nguyễn Văn A'),
      {editable: true, avatarUrl: 'https://api.phhjob.click/api/v1/files/42/download'});
    const image = parse(html).querySelector<HTMLImageElement>('img.avatar')!;

    // Gõ chữ vào một tấm ảnh thì được gì; và contenteditable ở đây sẽ khiến
    // trình soạn ghi đè src bằng chuỗi rỗng ở lần lưu sau.
    expect(image.hasAttribute('contenteditable')).toBeFalse();
    expect(image.hasAttribute('data-path')).toBeFalse();
  });

  it('các ô chữ vẫn chạy như cũ', () => {
    const html = renderResume(TEMPLATE, content('Nguyễn Văn A'), {avatarUrl: 'x'});

    expect(parse(html).querySelector('h1')!.textContent).toBe('Nguyễn Văn A');
  });

  it('mẫu không có ô ảnh thì truyền avatarUrl vào cũng không thêm gì', () => {
    const plain = '<div class="cv-page"><h1 data-field="profile.fullName"></h1></div>';
    const html = renderResume(plain, content('Nguyễn Văn A'), {avatarUrl: 'https://x/y.png'});

    expect(html).not.toContain('<img');
    expect(html).not.toContain('https://x/y.png');
  });
});
