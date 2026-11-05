// Mô hình CV theo API resumes của backend, kèm dữ liệu mẫu dùng để xem trước mẫu CV.

export interface ResumeTemplate {
  id: number;
  code: string;
  name: string;
  nameEn: string;
  description: string | null;
  descriptionEn: string | null;
  active: boolean;
  revisionId: number;
  revisionNo: number;
  templateHtml: string;
  thumbnailFileId: number | null;
  /**
   * Ảnh xem trước. Tài liệu bàn giao của backend có nhắc trường này; nếu bản
   * đang chạy chưa trả thì nó vắng mặt và chỗ dùng chỉ việc bỏ qua.
   */
  thumbnailUrl?: string | null;
  createdAt: string;
}

export interface ResumeProfile {
  fullName: string;
  headline: string;
  avatarFileId: number | null;
  email: string;
  phone: string;
  dateOfBirth: string;
  genderText: string;
  locationText: string;
  addressDetail: string;
  summary: string;
}

export interface ResumeLink {
  label: string;
  url: string;
}

export interface ResumeExperience {
  companyName: string;
  position: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface ResumeEducation {
  schoolName: string;
  major: string;
  degreeName: string;
  gpa: number | null;
  gpaScale: number | null;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface ResumeSkill {
  name: string;
}

export interface ResumeProject {
  name: string;
  role: string;
  url: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface ResumeCertificate {
  name: string;
  issuer: string;
  issuedDate: string;
  expiredDate: string;
  url: string;
}

export interface ResumeLanguage {
  languageName: string;
  proficiencyText: string;
  certificateName: string;
  score: string;
}

export interface ResumeSectionItem {
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  url: string;
  description: string;
}

export interface ResumeSectionGroup {
  sectionCode: string;
  items: ResumeSectionItem[];
}

export interface ResumeContent {
  profile: ResumeProfile;
  links: ResumeLink[];
  experiences: ResumeExperience[];
  educations: ResumeEducation[];
  skills: ResumeSkill[];
  projects: ResumeProject[];
  certificates: ResumeCertificate[];
  languages: ResumeLanguage[];
  sectionItems: ResumeSectionGroup[];
}

/**
 * Dữ liệu mẫu để vẽ bản xem trước. Mẫu CV của backend chỉ là khung rỗng — mọi
 * phần tử đều không có nội dung — nên không đổ dữ liệu vào thì thẻ xem trước
 * chỉ là một tờ giấy trắng, không phân biệt được mẫu nào với mẫu nào.
 *
 * Phải phủ đủ mọi mục mà 8 mẫu hiện có dùng tới, nếu không mẫu nào có mục lạ
 * sẽ hiện ra một khoảng trống.
 */
export function createSampleResume(): ResumeContent {
  return {
    profile: {
      fullName: 'Nguyễn Minh Anh',
      headline: 'Frontend Developer',
      avatarFileId: null,
      email: 'minhanh.nguyen@email.com',
      phone: '0912 345 678',
      dateOfBirth: '12/08/1999',
      genderText: 'Nữ',
      locationText: 'Hà Nội',
      addressDetail: 'Cầu Giấy, Hà Nội',
      summary: 'Lập trình viên frontend 3 năm kinh nghiệm với Angular và TypeScript, '
        + 'quen làm việc theo Scrum và chú trọng hiệu năng phía trình duyệt.'
    },
    links: [
      {label: 'GitHub', url: 'github.com/minhanh'},
      {label: 'LinkedIn', url: 'linkedin.com/in/minhanh'}
    ],
    experiences: [
      {
        companyName: 'Công ty CP Công nghệ Trí Việt',
        position: 'Frontend Developer',
        startDate: '06/2023',
        endDate: '',
        current: true,
        description: 'Phát triển giao diện hệ thống quản trị bằng Angular 17.'
      },
      {
        companyName: 'Công ty TNHH Giải pháp Sao Mai',
        position: 'Frontend Developer (Junior)',
        startDate: '09/2021',
        endDate: '05/2023',
        current: false,
        description: 'Dựng giao diện cho 3 dự án web nội bộ.'
      }
    ],
    educations: [
      {
        schoolName: 'Đại học Công nghệ - ĐHQGHN',
        major: 'Công nghệ thông tin',
        degreeName: 'Kỹ sư',
        gpa: 3.4,
        gpaScale: 4,
        startDate: '09/2017',
        endDate: '06/2021',
        current: false,
        description: 'Tốt nghiệp loại Giỏi.'
      }
    ],
    skills: [
      {name: 'Angular'}, {name: 'TypeScript'}, {name: 'RxJS'},
      {name: 'SCSS'}, {name: 'Git'}
    ],
    projects: [
      {
        name: 'SmartJob',
        role: 'Frontend Developer',
        url: 'github.com/minhanh/smartjob',
        startDate: '01/2026',
        endDate: '',
        current: true,
        description: 'Nền tảng tuyển dụng có gợi ý việc làm bằng AI.'
      }
    ],
    certificates: [
      {
        name: 'TOEIC 850',
        issuer: 'IIG Việt Nam',
        issuedDate: '03/2024',
        expiredDate: '03/2026',
        url: ''
      }
    ],
    languages: [
      {languageName: 'Tiếng Anh', proficiencyText: 'Khá', certificateName: 'TOEIC', score: '850'},
      {languageName: 'Tiếng Nhật', proficiencyText: 'Cơ bản', certificateName: 'JLPT', score: 'N4'}
    ],
    sectionItems: [
      {
        sectionCode: 'ACTIVITY',
        items: [{
          title: 'CLB Lập trình UET',
          subtitle: 'Trưởng ban kỹ thuật',
          startDate: '2019',
          endDate: '2021',
          url: '',
          description: 'Tổ chức 4 khoá đào tạo lập trình cho sinh viên năm nhất.'
        }]
      },
      {
        sectionCode: 'AWARD',
        items: [{
          title: 'Giải Nhì Olympic Tin học',
          subtitle: 'Cấp trường',
          startDate: '2020',
          endDate: '',
          url: '',
          description: ''
        }]
      },
      {
        sectionCode: 'INTEREST',
        items: [{
          title: 'Nhiếp ảnh',
          subtitle: '',
          startDate: '',
          endDate: '',
          url: '',
          description: 'Chụp ảnh phong cảnh và chân dung.'
        }]
      },
      {
        sectionCode: 'REFERENCE',
        items: [{
          title: 'Trần Quốc Bảo',
          subtitle: 'Trưởng nhóm kỹ thuật, Trí Việt',
          startDate: '',
          endDate: '',
          url: '',
          description: 'bao.tran@triviet.vn'
        }]
      }
    ]
  };
}

/** Một mục trong danh sách mục mà mẫu CV cho phép, backend trả kèm khi lấy CV. */
export interface ResumeSectionDefinition {
  code: string;
  name: string;
  nameEn: string;
  kind: string;
  required: boolean;
  maxItems: number;
}

/**
 * Nội dung CV kèm khung mẫu, backend trả về dưới khoá `version`.
 *
 * Trước đây CV lưu theo từng bản và khối này mang theo versionNo; backend đã bỏ
 * versioning nên nó chỉ còn là nội dung hiện tại, không có số bản nào.
 */
export interface ResumeVersion extends ResumeContent {
  /**
   * Địa chỉ ảnh đại diện của CV, do backend dựng từ `profile.avatarFileId`.
   *
   * Khai ở ĐÂY chứ không ở ResumeContent, và đó là chủ ý: thân của PUT được
   * dựng bằng cách rải nguyên ResumeContent ra, nên trường nào nằm trong đó là
   * trường ấy bị gửi lên. `avatarUrl` là thứ backend TRẢ VỀ, không phải thứ
   * backend nhận.
   */
  avatarUrl?: string | null;
  templateRevisionId: number;
  html: string;
  templateHtml: string;
  sectionDefinitions: ResumeSectionDefinition[];
}

/** Tệp gốc của một CV được dựng bằng lệnh import; null với CV tạo từ mẫu. */
/**
 * CV này từ đâu ra.
 *
 * `UPLOADED` — người dùng tải tệp lên rồi backend bóc ra dữ liệu có cấu trúc;
 * còn giữ `sourceFile`.
 * `BUILDER` — dựng trên web, kể cả CV do trợ lý tạo; không có `sourceFile`.
 *
 * Để tuỳ chọn: CV lưu từ trước khi backend thêm trường này sẽ không có nó, và
 * lúc đó không được đoán bừa là một trong hai.
 */
export type ResumeSource = 'BUILDER' | 'UPLOADED';

export interface ResumeSourceFile {
  id: number;
  filePath: string;
  type: string;
  fileName: string;
  key: string;
}

export interface ResumeDetail {
  id: number;
  title: string;
  primary: boolean;
  resumeSource?: ResumeSource;
  createdAt: string;
  lastSavedAt: string;
  version: ResumeVersion;
  sourceFile: ResumeSourceFile | null;
}

export function blankProfile(): ResumeProfile {
  return {
    fullName: '', headline: '', avatarFileId: null, email: '', phone: '',
    dateOfBirth: '', genderText: '', locationText: '', addressDetail: '', summary: ''
  };
}

/**
 * Phần tử rỗng cho từng danh sách. Mẫu CV nào có mục nào thì màn sửa phải dựng
 * sẵn một phần tử rỗng cho mục đó, nếu không mục ấy không có chỗ nào để bấm vào.
 */
export const BLANK_ITEM: {[list: string]: () => object} = {
  links: () => ({label: '', url: ''}),
  experiences: () => ({companyName: '', position: '', startDate: '', endDate: '', current: false, description: ''}),
  educations: () => ({
    schoolName: '', major: '', degreeName: '', gpa: null, gpaScale: null,
    startDate: '', endDate: '', current: false, description: ''
  }),
  skills: () => ({name: ''}),
  projects: () => ({name: '', role: '', url: '', startDate: '', endDate: '', current: false, description: ''}),
  certificates: () => ({name: '', issuer: '', issuedDate: '', expiredDate: '', url: ''}),
  languages: () => ({languageName: '', proficiencyText: '', certificateName: '', score: ''}),
  sectionItems: () => ({title: '', subtitle: '', startDate: '', endDate: '', url: '', description: ''})
};

/** Gom phần nội dung từ bản CV lấy về, bù mảng rỗng cho những mục backend trả null. */
export function toResumeContent(version: ResumeVersion): ResumeContent {
  return {
    profile: {...blankProfile(), ...cleanNulls(version.profile)},
    links: version.links ?? [],
    experiences: version.experiences ?? [],
    educations: version.educations ?? [],
    skills: version.skills ?? [],
    projects: version.projects ?? [],
    certificates: version.certificates ?? [],
    languages: version.languages ?? [],
    sectionItems: version.sectionItems ?? []
  };
}

// Backend trả null cho trường chưa nhập, nhưng ô sửa tại chỗ cần chuỗi rỗng:
// gán null vào textContent sẽ hiện ra đúng bốn chữ "null" trong tờ CV.
function cleanNulls<T extends object>(source: T | null): Partial<T> {
  const out: {[key: string]: unknown} = {};
  for (const [key, value] of Object.entries(source ?? {})) {
    if (value !== null && value !== undefined) {
      out[key] = value;
    }
  }
  return out as Partial<T>;
}

/** Một dòng trong danh sách CV của người dùng. */
export interface ResumeSummary {
  id: number;
  title: string;
  primary: boolean;
  templateCode: string;
  resumeSource?: ResumeSource;
  lastSavedAt: string;
}
