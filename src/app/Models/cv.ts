// Mô hình dữ liệu của một CV, dùng chung cho màn tạo CV và cả ba mẫu hiển thị.

export interface CvBasics {
  fullName: string;
  headline: string;
  experienceLevel: string;
  email: string;
  phone: string;
  address: string;
  website: string;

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

/* ---------- Cách xếp mục ---------- */

/**
 * Các mục xếp lại được trên tờ CV.
 *
 * 'basics' KHÔNG có trong đây: họ tên và liên hệ là đầu trang của mẫu, không
 * phải một mục để đổi chỗ.
 */
export type CvSectionKey = 'summary' | 'experience' | 'education' | 'skills' | 'projects';

/** Khoá dịch tên mục, dùng cho bảng sắp xếp. */
export const CV_SECTION_LABEL: {[key in CvSectionKey]: string} = {
  summary: 'cv.sectionSummary',
  experience: 'cv.sectionExperience',
  education: 'cv.sectionEducation',
  skills: 'cv.sectionSkills',
  projects: 'cv.sectionProjects'
};

export interface CvZone {
  labelKey: string;
  keys: CvSectionKey[];
}

export interface CvArrange {
  /** Thứ tự mục của từng khối, theo chỉ số khối của mẫu. */
  zones: CvSectionKey[][];
  /** Mục người dùng đã ẩn. */
  hidden: CvSectionKey[];
}

/**
 * Khối của từng mẫu.
 *
 * Mỗi mẫu có hình dáng riêng và mục được VẼ KHÁC NHAU theo khối: mục kỹ năng
 * trong dải màu của mẫu "Chuyên nghiệp" là chữ trắng, còn ở cột chính là chữ
 * đen. Nên mục chỉ xếp lại được TRONG khối của nó, không kéo sang khối khác —
 * kéo sang là mang theo cách vẽ của chỗ cũ và tờ CV ra chữ trắng trên nền
 * trắng. Trong một khối thì đổi chỗ thoải mái, và mục nào cũng ẩn được.
 */
export const CV_LAYOUTS: {[code in CvTemplateCode]: CvZone[]} = {
  MINIMAL: [
    {labelKey: 'cv.zoneAll', keys: ['summary', 'experience', 'education', 'skills', 'projects']}
  ],
  PROFESSIONAL: [
    {labelKey: 'cv.zoneSide', keys: ['skills', 'education']},
    {labelKey: 'cv.zoneMain', keys: ['summary', 'experience', 'projects']}
  ],
  CREATIVE: [
    {labelKey: 'cv.zoneTop', keys: ['summary']},
    {labelKey: 'cv.zoneMain', keys: ['experience', 'projects']},
    {labelKey: 'cv.zoneSide', keys: ['skills', 'education']}
  ]
};

/** Cách xếp mặc định của một mẫu: đúng thứ tự mẫu vẽ ra, không ẩn gì. */
export function createArrange(code: CvTemplateCode): CvArrange {
  return {zones: CV_LAYOUTS[code].map(zone => [...zone.keys]), hidden: []};
}

/** Khối gốc của một mục trong một mẫu, dùng khi hiện lại mục đã ẩn. */
export function homeZoneOf(code: CvTemplateCode, key: CvSectionKey): number {
  const index = CV_LAYOUTS[code].findIndex(zone => zone.keys.includes(key));
  return index < 0 ? 0 : index;
}

/** Thứ tự các mục của một khối khi mẫu vẽ ra lần đầu, dùng làm giá trị mặc định. */
export function zonesOfTemplate(code: CvTemplateCode): CvSectionKey[][] {
  return CV_LAYOUTS[code].map(zone => [...zone.keys]);
}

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

export function createSampleCv(): CvData {
  return {
    accentColor: CV_ACCENT_COLORS[0],
    basics: {
      fullName: 'Nguyễn Minh Anh',
      headline: 'Frontend Developer (Angular)',
      experienceLevel: 'Có kinh nghiệm',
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

export function formatMonth(value: string): string {
  const text = (value ?? '').trim();
  const match = /^(\d{4})-(\d{2})$/.exec(text);
  return match ? `${match[2]}/${match[1]}` : text;
}

export function createEmptyCv(): CvData {
  return {
    accentColor: CV_ACCENT_COLORS[0],
    basics: {
      fullName: '', headline: '', experienceLevel: '', email: '', phone: '',
      address: '', website: '', avatar: '', summary: ''
    },
    experience: [createEmptyExperience()],
    education: [createEmptyEducation()],
    skills: [createEmptySkill()],
    projects: []
  };
}
