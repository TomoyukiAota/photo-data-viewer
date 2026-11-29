import { filesize } from 'filesize';
import isNumber from 'is-number';
import type { PhotoSource } from '../../app-integration/plm-bridge';
import { getExtension } from '../../utils/filename-extension';
import { formatDate } from '../../utils/format-date';

export class LastModified {
  public readonly displayString: string;

  constructor(lastModified: number) {
    this.displayString = formatDate(lastModified);
  }
}

export class FileSize {
  public readonly displayString: string;

  constructor(public byte: number) {
    this.displayString = isNumber(byte) ? filesize(byte) : '';
  }
}

export class LoadedPhotoFileData {
  public file?: File;
  public lastModified?: LastModified;
  public name?: string;
  public size?: FileSize;
  public mimeType?: string; // e.g. "image/jpeg"
  public get filenameExtension(): string { return getExtension(this.name); }
}

export function createLoadedPhotoFileData(source: PhotoSource): LoadedPhotoFileData | null {
  if (!source) { return null; }

  const fileData = new LoadedPhotoFileData();
  const { lastModified, name, size } = source;
  fileData.lastModified = new LastModified(lastModified);
  fileData.name = name;
  fileData.size = new FileSize(size);
  if (!('kind' in source)) {
    fileData.file = source;
    fileData.mimeType = source.type;
  }
  return fileData;
}
