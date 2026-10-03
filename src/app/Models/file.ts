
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

export const FILE_TYPE_AVATAR = 'avatar';
