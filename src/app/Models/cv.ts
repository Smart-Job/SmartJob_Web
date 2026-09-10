
export interface CvBasics {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  /**
   * Ảnh đại diện dạng data URL (base64). Chưa có API upload nên ảnh nằm luôn
   * trong dữ liệu CV; màn tạo CV đã thu nhỏ về tối đa 400px trước khi lưu để
   * chuỗi này không phình ra vài MB. Khi nối backend thì đổi sang lưu URL ảnh.
   */
  avatar: string;
  summary: string;
}

export interface CvExperience {
  company: string;
  position: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
}

export interface CvEducation {
  school: string;
  major: string;
  degree: string;
  startDate: string;
  endDate: string;
  gpa: string;
}

export interface CvSkill {
  name: string;
  level: number;
}

export interface CvProject {
  name: string;
  role: string;
  link: string;
  description: string;
}

export interface CvData {
  basics: CvBasics;
  experience: CvExperience[];
  education: CvEducation[];
  skills: CvSkill[];
  projects: CvProject[];
  /** Màu nhấn người dùng chọn ở thanh công cụ. Template nào cũng đọc giá trị này. */
  accentColor: string;
}

export type CvTemplateCode = 'MINIMAL' | 'PROFESSIONAL' | 'CREATIVE';

export interface CvTemplateInfo {
  code: CvTemplateCode;
  nameKey: string;
  noteKey: string;
}

export const CV_TEMPLATES: CvTemplateInfo[] = [
  {code: 'MINIMAL', nameKey: 'cv.templateMinimal', noteKey: 'cv.templateMinimalNote'},
  {code: 'PROFESSIONAL', nameKey: 'cv.templateProfessional', noteKey: 'cv.templateProfessionalNote'},
  {code: 'CREATIVE', nameKey: 'cv.templateCreative', noteKey: 'cv.templateCreativeNote'}
];

export const CV_ACCENT_COLORS = ['#4D7C0F', '#0F766E', '#1D4ED8', '#B45309', '#9333EA', '#BE123C'];

export function createEmptyExperience(): CvExperience {
  return {company: '', position: '', startDate: '', endDate: '', isCurrent: false, description: ''};
}

export function createEmptyEducation(): CvEducation {
  return {school: '', major: '', degree: '', startDate: '', endDate: '', gpa: ''};
}

export function createEmptySkill(): CvSkill {
  return {name: '', level: 3};
}

export function createEmptyProject(): CvProject {
  return {name: '', role: '', link: '', description: ''};
}

/** Dữ liệu mẫu để khung xem trước có nội dung ngay khi mở màn hình. */
export function createSampleCv(): CvData {
  return {
    accentColor: CV_ACCENT_COLORS[0],
    basics: {
      fullName: 'Nguyễn Minh Anh',
      headline: 'Frontend Developer (Angular)',
      email: 'minhanh.nguyen@email.com',
      phone: '0912 345 678',
      address: 'Cầu Giấy, Hà Nội',
      website: 'github.com/minhanh',
      avatar: '',
      summary: 'Lập trình viên frontend 3 năm kinh nghiệm với Angular và TypeScript. '
        + 'Từng tham gia xây dựng hệ thống quản trị nội bộ cho hơn 2.000 người dùng, '
        + 'quen làm việc theo Scrum và chú trọng hiệu năng phía trình duyệt.'
    },
    experience: [
      {
        company: 'Công ty CP Công nghệ Trí Việt',
        position: 'Frontend Developer',
        startDate: '2023-06',
        endDate: '',
        isCurrent: true,
        description: 'Phát triển giao diện hệ thống quản trị bằng Angular 17. '
          + 'Rút thời gian tải trang đầu từ 4,2s xuống 1,6s bằng lazy loading và tối ưu bundle.'
      },
      {
        company: 'Công ty TNHH Giải pháp Sao Mai',
        position: 'Frontend Developer (Junior)',
        startDate: '2021-09',
        endDate: '2023-05',
        isCurrent: false,
        description: 'Dựng giao diện cho 3 dự án web nội bộ. '
          + 'Xây dựng bộ component dùng chung được cả 3 nhóm sử dụng lại.'
      }
    ],
    education: [
      {
        school: 'Đại học Công nghệ - ĐHQGHN',
        major: 'Công nghệ thông tin',
        degree: 'Kỹ sư',
        startDate: '2017-09',
        endDate: '2021-06',
        gpa: '3.4/4.0'
      }
    ],
    skills: [
      {name: 'Angular', level: 5},
      {name: 'TypeScript', level: 5},
      {name: 'RxJS', level: 4},
      {name: 'SCSS', level: 4},
      {name: 'Git', level: 4},
      {name: 'Java / Spring Boot', level: 3}
    ],
    projects: [
      {
        name: 'SmartJob',
        role: 'Frontend Developer',
        link: 'github.com/minhanh/smartjob',
        description: 'Nền tảng tuyển dụng có gợi ý việc làm bằng AI. Phụ trách toàn bộ giao diện ứng viên.'
      },
      {
        name: 'Bộ component nội bộ',
        role: 'Tác giả',
        link: '',
        description: 'Thư viện 24 component Angular dùng chung, có tài liệu và trang demo.'
      }
    ]
  };
}

/** '2023-01' -> '01/2023'. Chuỗi rỗng hoặc sai định dạng thì trả lại nguyên xi. */
export function formatMonth(value: string): string {
  const text = (value ?? '').trim();
  const match = /^(\d{4})-(\d{2})$/.exec(text);
  return match ? `${match[2]}/${match[1]}` : text;
}

/** CV trắng, dùng khi người dùng bấm "Xoá hết" để tự nhập lại từ đầu. */
export function createEmptyCv(): CvData {
  return {
    accentColor: CV_ACCENT_COLORS[0],
    basics: {
      fullName: '', headline: '', email: '', phone: '', address: '', website: '', avatar: '', summary: ''
    },
    experience: [createEmptyExperience()],
    education: [createEmptyEducation()],
    skills: [createEmptySkill()],
    projects: []
  };
}
