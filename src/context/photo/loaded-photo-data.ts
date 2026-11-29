import { describeError } from '../../analytics/event-fields';
import type { PhotoSource } from '../../app-integration/plm-bridge';
import type { PhotoDimensions } from '../photo-dimensions/photo-dimensions-type';
import { createLoadedPhotoExifData, createLoadedPhotoExifDataFromFields, LoadedPhotoExifData } from './loaded-photo-exif-data';
import { createLoadedPhotoFileData, LoadedPhotoFileData } from './loaded-photo-file-data';

export class LoadedPhotoData {
  public file?: LoadedPhotoFileData | null;
  public exif?: LoadedPhotoExifData | null;
  /** Undefined for ordinary images. CR3 uses its original dimensions, which may be unavailable. */
  public originalDimensions?: PhotoDimensions | null;
  /** Why the EXIF data could not be read, when reading it threw. */
  public exifError?: string;
  public get isFileLoaded(): boolean { return !!this.file; }
  public get isExifAvailable(): boolean { return !!this.exif; }
  public get isLatLngAvailable(): boolean { return !!this.exif?.isLatLngAvailable }
  /** Whether EXIF data was found, the file has none, or reading it failed. */
  public get exifResult(): 'found' | 'none' | 'error' { return this.exif ? 'found' : this.exifError ? 'error' : 'none'; }
  /** The names of the EXIF fields the file has, never their values. */
  public get exifFields(): string[] { return Object.keys(this.exif?.exifrParseOutput ?? {}); }
}

export async function createLoadedPhotoData(source: PhotoSource) {
  const data = new LoadedPhotoData();
  data.file = createLoadedPhotoFileData(source);
  try {
    if ('kind' in source) {
      data.exif = createLoadedPhotoExifDataFromFields(source.exif);
      const width = source.exif?.ExifImageWidth ?? source.exif?.ImageWidth;
      const height = source.exif?.ExifImageHeight ?? source.exif?.ImageHeight;
      data.originalDimensions = typeof width === 'number' && Number.isSafeInteger(width) && width > 0
        && typeof height === 'number' && Number.isSafeInteger(height) && height > 0
        ? { width, height } : null;
    } else {
      data.exif = await createLoadedPhotoExifData(source);
    }
  } catch (error) {
    console.log('Reading the EXIF data threw an error: ', error);
    data.exif = null;
    data.exifError = describeError(error);
  }
  return data;
}
