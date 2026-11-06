
export interface FileUpload {
  id: number;
  fileName: string;
  filePath: string;
  viewUrl: string;
  downloadUrl: string;
  type: string;
  contentType: string;
  sizeBytes: number;
  extension: string;
  image: boolean;
  video: boolean;
}

/** Loại tệp của ảnh trên CV. Ảnh đại diện tài khoản là loại khác: 'avatar'. */
export const FILE_TYPE_RESUME_AVATAR = 'RESUME_AVATAR';
