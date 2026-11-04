// Soát phần xếp lại mục trên tờ CV.
//
// Đây là chỗ dễ sai nhất của màn sửa CV: nó cắt các thẻ ra khỏi HTML mẫu rồi
// cắm lại chỗ khác. Sai một nhịp là mục biến mất khỏi CV mà không có lỗi nào
// báo, nên mỗi luật ở đây có một bài kiểm tra riêng.

import {
  applyArrange,
  arrangeComment,
  mergePlan,
  planOf,
  readArrange,
  zonesOf
} from './resumeArrange';

/** Mẫu một cột, ba mục. */
const ONE_COLUMN = `<div class="cv-page" data-cv-format="1">
  <style>.cv-page{padding:0}</style>
  <header data-section-code="PERSONAL"><h1 data-field="profile.fullName"></h1></header>
  <section data-section-code="EXPERIENCE"><h2>Kinh nghiệm</h2></section>
  <section data-section-code="EDUCATION"><h2>Học vấn</h2></section>
</div>`;

/** Mẫu hai cột: cột phụ bên trái, cột chính bên phải. */
const TWO_COLUMN = `<div class="cv-page" data-cv-format="1">
  <header data-section-code="PERSONAL"><h1 data-field="profile.fullName"></h1></header>
  <div class="cv-cols">
    <aside class="cv-side">
      <section data-section-code="SKILL"><h2>Kỹ năng</h2></section>
      <section data-section-code="LANGUAGE"><h2>Ngoại ngữ</h2></section>
    </aside>
    <div class="cv-main">
      <section data-section-code="EXPERIENCE"><h2>Kinh nghiệm</h2></section>
      <section data-section-code="EDUCATION"><h2>Học vấn</h2></section>
    </div>
  </div>
</div>`;

/** Mã mục theo đúng thứ tự xuất hiện trong một chuỗi HTML. */
function codesIn(html: string): string[] {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  return Array.from(holder.querySelectorAll('[data-section-code]'))
    .map(node => node.getAttribute('data-section-code') ?? '');
}

describe('resumeArrange', () => {

  describe('zonesOf', () => {

    it('mẫu một cột cho một khối, đúng thứ tự mẫu', () => {
      const zones = zonesOf(ONE_COLUMN);
      expect(zones.length).toBe(1);
      expect(zones[0].kind).toBe('page');
      expect(zones[0].codes).toEqual(['PERSONAL', 'EXPERIENCE', 'EDUCATION']);
    });

    it('mẫu hai cột cho ba khối, nhận ra cột chính và cột phụ', () => {
      const zones = zonesOf(TWO_COLUMN);
      expect(zones.map(zone => zone.kind)).toEqual(['page', 'side', 'main']);
      expect(zones[1].codes).toEqual(['SKILL', 'LANGUAGE']);
      expect(zones[2].codes).toEqual(['EXPERIENCE', 'EDUCATION']);
    });
  });

  describe('applyArrange', () => {

    it('không xếp gì thì HTML giữ nguyên thứ tự', () => {
      const html = applyArrange(ONE_COLUMN, planOf(ONE_COLUMN));
      expect(codesIn(html)).toEqual(['PERSONAL', 'EXPERIENCE', 'EDUCATION']);
    });

    it('đổi thứ tự trong một khối', () => {
      const plan = {zones: [['PERSONAL', 'EDUCATION', 'EXPERIENCE']], hidden: []};
      expect(codesIn(applyArrange(ONE_COLUMN, plan)))
        .toEqual(['PERSONAL', 'EDUCATION', 'EXPERIENCE']);
    });

    it('mục bị ẩn thì GỠ HẲN khỏi HTML', () => {
      const plan = {zones: [['PERSONAL', 'EXPERIENCE', 'EDUCATION']], hidden: ['EXPERIENCE']};
      expect(codesIn(applyArrange(ONE_COLUMN, plan))).toEqual(['PERSONAL', 'EDUCATION']);
    });

    it('phần còn lại của mẫu không bị chạm tới', () => {
      const html = applyArrange(ONE_COLUMN, planOf(ONE_COLUMN));
      expect(html).toContain('<style>');
      expect(html).toContain('data-field="profile.fullName"');
    });

    it('kéo một mục từ cột phụ sang cột chính', () => {
      const plan = {
        zones: [['PERSONAL'], ['LANGUAGE'], ['SKILL', 'EXPERIENCE', 'EDUCATION']],
        hidden: []
      };
      const html = applyArrange(TWO_COLUMN, plan);

      const holder = document.createElement('div');
      holder.innerHTML = html;

      const side = holder.querySelector('.cv-side');
      const main = holder.querySelector('.cv-main');
      expect(Array.from(side?.children ?? [])
        .map(node => node.getAttribute('data-section-code'))).toEqual(['LANGUAGE']);
      expect(Array.from(main?.children ?? [])
        .map(node => node.getAttribute('data-section-code')))
        .toEqual(['SKILL', 'EXPERIENCE', 'EDUCATION']);
    });

    it('cột rỗng thì bỏ luôn thẻ bọc, không để lại dải trắng', () => {
      const plan = {
        zones: [['PERSONAL'], [], ['SKILL', 'LANGUAGE', 'EXPERIENCE', 'EDUCATION']],
        hidden: []
      };
      const html = applyArrange(TWO_COLUMN, plan);
      expect(html).not.toContain('cv-side');
      expect(codesIn(html)).toEqual(['PERSONAL', 'SKILL', 'LANGUAGE', 'EXPERIENCE', 'EDUCATION']);
    });

    it('mục mẫu có mà cách xếp chưa biết thì vẫn hiện, ở khối gốc của nó', () => {
      // Quản trị viên vừa thêm mục EDUCATION sau khi CV này được xếp.
      const plan = {zones: [['PERSONAL', 'EXPERIENCE']], hidden: []};
      expect(codesIn(applyArrange(ONE_COLUMN, plan)))
        .toEqual(['PERSONAL', 'EXPERIENCE', 'EDUCATION']);
    });

    it('mã mục lạ trong cách xếp thì bỏ qua, không làm vỡ phần còn lại', () => {
      const plan = {zones: [['AWARD', 'EDUCATION', 'PERSONAL']], hidden: []};
      expect(codesIn(applyArrange(ONE_COLUMN, plan)))
        .toEqual(['EDUCATION', 'PERSONAL', 'EXPERIENCE']);
    });
  });

  describe('mergePlan', () => {

    it('bỏ mục mẫu không còn, giữ thứ tự của những mục còn lại', () => {
      const saved = {zones: [['EDUCATION', 'AWARD', 'PERSONAL']], hidden: ['AWARD', 'EXPERIENCE']};
      const merged = mergePlan(ONE_COLUMN, saved);

      expect(merged.zones).toEqual([['EDUCATION', 'PERSONAL', 'EXPERIENCE']]);
      expect(merged.hidden).toEqual(['EXPERIENCE']);
    });

    it('cách xếp của mẫu một cột không rơi mục nào khi mẫu thành hai cột', () => {
      const saved = {zones: [['PERSONAL', 'EXPERIENCE', 'EDUCATION']], hidden: []};
      const merged = mergePlan(TWO_COLUMN, saved);

      const all = merged.zones.flat();
      expect(all.length).toBe(5);
      expect(new Set(all)).toEqual(new Set(['PERSONAL', 'EXPERIENCE', 'EDUCATION', 'SKILL', 'LANGUAGE']));
    });
  });

  describe('đọc / ghi cách xếp', () => {

    it('ghi vào chuỗi html rồi đọc lại được nguyên vẹn', () => {
      const plan = {zones: [['EDUCATION', 'PERSONAL'], ['EXPERIENCE']], hidden: ['SKILL']};
      const html = arrangeComment(plan) + '<div>CV đã dựng</div>';
      expect(readArrange(html)).toEqual(plan);
    });

    it('chuỗi html chưa từng được xếp thì trả null', () => {
      expect(readArrange('<div>CV đã dựng</div>')).toBeNull();
    });

    it('comment bị sửa tay thì trả null chứ không vỡ', () => {
      expect(readArrange('<!--cv-arrange:KHONGPHAIBASE64HOPLE-->')).toBeNull();
    });
  });
});
