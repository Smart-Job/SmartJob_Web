
/** Kết quả POST files/upload, đúng theo FileResponse của backend. */
export interface FileUpload {
  id: number;
  /** Địa chỉ xem tệp, tuyệt đối hoặc tương đối theo máy chủ API. */
  filePath: string;
  type: string;
  fileName: string;
  key: string;
}

/** Loại tệp của ảnh trên CV. Ảnh đại diện tài khoản là loại khác: 'avatar'. */
export const FILE_TYPE_RESUME_AVATAR = 'RESUME_AVATAR';
