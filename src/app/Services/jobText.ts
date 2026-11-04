// Đổi dữ liệu một tin tuyển dụng thành chữ đọc được: tên công ty, nơi làm,
// mức lương, kinh nghiệm, hạn nộp.
//
// Màn tìm việc và trang chủ cùng hiện một tin, nên cách đọc phải giống hệt
// nhau — gom về đây để sửa một chỗ là cả hai đổi theo. Lớp này chỉ định dạng
// và không gọi lệnh nào.
//
// Nó giữ đúng MỘT thứ trạng thái: danh sách URL logo đã tải hỏng. Thứ đó phải
// nằm cạnh logoUrl() mới có nghĩa, và nó chỉ sống trong một màn vì mỗi màn tự
// dựng một bản JobText.

import {TranslateService} from '@ngx-translate/core';
import {Job} from '../Models/job';

const MS_PER_DAY = 86400000;

export class JobText {
  constructor(private translate: TranslateService) {
  }

  /** URL ảnh đã tải hỏng. Chỉ sống trong một màn, đúng tầm nó cần. */
  private broken: Set<string> = new Set<string>();

  companyName(job: Job): string {
    return job.company?.tradeName || job.company?.name || '';
  }

  isVerified(job: Job): boolean {
    return job.company?.verificationStatus === 'VERIFIED';
  }

  /**
   * Địa chỉ logo công ty, hoặc chuỗi rỗng nếu không có gì để hiện.
   *
   * Backend trả địa chỉ tuyệt đối trỏ vào /files/{id}/download, và lệnh đó
   * CÔNG KHAI — không cần token, nên thẻ <img> dùng thẳng được.
   *
   * Nhưng có mã tệp đã chết: /files/9/download trả 404. Nên URL nào tải hỏng
   * thì nhớ lại và thôi trả về, để chỗ gọi rơi về hai chữ cái đầu thay vì hiện
   * một ô ảnh vỡ — biểu tượng ảnh vỡ của trình duyệt trông như lỗi của ứng
   * dụng, còn hai chữ cái thì trông như một quyết định.
   */
  logoUrl(job: Job): string {
    const url = job.company?.logoUrl ?? '';
    return url && !this.broken.has(url) ? url : '';
  }

  /** Gọi từ (error) của thẻ <img>. Nhớ một lần, không thử lại. */
  logoFailed(url: string | null | undefined): void {
    if (url) {
      this.broken.add(url);
    }
  }

  /** Hai chữ cái đầu của tên công ty, dùng khi không có logo. */
  initials(job: Job): string {
    const parts = this.companyName(job).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '?';
    }
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }

  placeText(job: Job): string {
    return job.location?.province?.name ?? '';
  }

  addressText(job: Job): string {
    const parts = [
      job.location?.detailAddress,
      job.location?.ward?.name,
      job.location?.province?.name
    ].filter(Boolean);
    return parts.join(', ');
  }

  /**
   * Mức lương. Quy ra triệu đồng vì tin tuyển dụng Việt Nam đọc theo triệu;
   * tiền tệ khác VND thì để nguyên con số và ký hiệu của nó.
   */
  salaryText(job: Job): string {
    const salary = job.salary;
    if (!salary) {
      return this.translate.instant('jobs.salaryDeal');
    }
    const currency = salary.currency ?? 'VND';
    const unit = this.periodText(salary.period);

    if (currency !== 'VND') {
      const money = (value: number) => new Intl.NumberFormat('vi-VN', {
        style: 'currency', currency: currency, maximumFractionDigits: 0
      }).format(value);
      if (salary.min != null && salary.max != null) {
        return money(salary.min) + ' – ' + money(salary.max) + unit;
      }
      return salary.amount != null ? money(salary.amount) + unit : this.translate.instant('jobs.salaryDeal');
    }

    const million = this.translate.instant('jobs.million');
    if (salary.min != null && salary.max != null) {
      return this.toMillion(salary.min) + ' – ' + this.toMillion(salary.max) + ' ' + million + unit;
    }
    if (salary.min != null) {
      return this.translate.instant('jobs.salaryFrom', {value: this.toMillion(salary.min) + ' ' + million}) + unit;
    }
    if (salary.max != null) {
      return this.translate.instant('jobs.salaryUpTo', {value: this.toMillion(salary.max) + ' ' + million}) + unit;
    }
    if (salary.amount != null) {
      return this.toMillion(salary.amount) + ' ' + million + unit;
    }
    return this.translate.instant('jobs.salaryDeal');
  }

  private toMillion(value: number): string {
    const million = value / 1000000;
    return Number.isInteger(million) ? String(million) : million.toFixed(1).replace('.', ',');
  }

  private periodText(period: string | null): string {
    if (period === 'MONTH') {
      return this.translate.instant('jobs.perMonth');
    }
    if (period === 'YEAR') {
      return this.translate.instant('jobs.perYear');
    }
    if (period === 'HOUR') {
      return this.translate.instant('jobs.perHour');
    }
    return '';
  }

  /**
   * Đổi mã hình thức làm việc và loại hình thành chữ đọc được. Đây chỉ là việc
   * hiển thị giá trị mà backend đã trả về, không phải khai ra bộ giá trị cho bộ
   * lọc — mã lạ thì hiện nguyên mã chứ không giấu đi.
   */
  typeText(code: string): string {
    const key = 'jobs.type.' + code;
    const text = this.translate.instant(key);
    return text === key ? code : text;
  }

  experienceText(job: Job): string {
    const min = job.minExperience ?? 0;
    const max = job.maxExperience ?? 0;
    const year = this.translate.instant('jobs.year');
    if (!min && !max) {
      return this.translate.instant('jobs.noExperience');
    }
    if (min && max && min !== max) {
      return min + ' – ' + max + ' ' + year;
    }
    return (max || min) + ' ' + year;
  }

  /** Còn bao nhiêu ngày thì hết hạn nộp, tính tròn ngày. */
  deadlineText(job: Job): string {
    const days = this.daysLeft(job);
    if (days === null) {
      return '';
    }
    if (days < 0) {
      return this.translate.instant('jobs.expired');
    }
    if (days === 0) {
      return this.translate.instant('jobs.expiresToday');
    }
    return this.translate.instant('jobs.daysLeft', {days: days});
  }

  isExpired(job: Job): boolean {
    const days = this.daysLeft(job);
    return days !== null && days < 0;
  }

  /**
   * Tin đang nổi bật THẬT: cờ bật và hạn nổi bật chưa qua.
   *
   * Backend có thể trả `featured: true` kèm `featuredUntil` đã ở quá khứ (cờ
   * chỉ được dọn khi tin được chạm tới lần sau), nên đọc mỗi cái cờ là gắn
   * nhãn cho một tin đã hết nổi bật. Cùng cách app doanh nghiệp đang làm.
   */
  isFeatured(job: Job): boolean {
    if (!job.featured) {
      return false;
    }
    if (!job.featuredUntil) {
      return true;
    }
    const until = Date.parse(job.featuredUntil);
    return isNaN(until) || until > Date.now();
  }

  isUrgent(job: Job): boolean {
    const days = this.daysLeft(job);
    return days !== null && days >= 0 && days <= 3;
  }

  private daysLeft(job: Job): number | null {
    if (!job.expireDate) {
      return null;
    }
    const end = new Date(job.expireDate);
    if (Number.isNaN(end.getTime())) {
      return null;
    }
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return Math.floor((end.getTime() - startOfToday.getTime()) / MS_PER_DAY);
  }

  dateText(value: string | null): string {
    if (!value) {
      return '';
    }
    const time = new Date(value);
    if (Number.isNaN(time.getTime())) {
      return '';
    }
    return time.toLocaleDateString(this.locale(), {day: '2-digit', month: '2-digit', year: 'numeric'});
  }

  /** Số đếm viết theo cách của ngôn ngữ đang chọn. */
  countText(value: number): string {
    return value.toLocaleString(this.locale());
  }

  private locale(): string {
    return (this.translate.currentLang ?? '').startsWith('en') ? 'en-GB' : 'vi-VN';
  }
}
