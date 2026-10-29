// Danh mục dùng chung lấy từ API lookups/{type}.

export interface Lookup {
  id: number;
  type: string;
  code: string;
  name: string;
  description: string | null;
  displayOrder: number;
}

export type LookupType =
  | 'COMPANY_ACTIVITY'
  | 'COMPANY_TYPE'
  | 'COMPANY_MARKET'
  | 'COMPANY_TARGET_CUSTOMER'
  | 'POST_SKILL'
  | 'POST_BENEFIT'
  | 'POST_JOB_POSITION'
  | 'POST_EXPERIENCE_LEVEL'
  | 'POST_WORK_TYPE'
  | 'POST_JOB_TYPE'
  | 'APPLICATION_REJECTION_REASON';
