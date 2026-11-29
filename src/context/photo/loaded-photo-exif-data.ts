import exifr from 'exifr';
import sortKeys from 'sort-keys';
import type { PlmCr3Exif } from '../../app-integration/plm-bridge';
import { formatDate } from '../../utils/format-date';
import { isValidLatLng } from '../../utils/lat-lng';
import { ExifrParseOutput } from './exifr-parse-output';

export class DateTimeOriginal {
  public readonly displayString: string;

  constructor(date: Date) {
    this.displayString = formatDate(date);
  }
}

export class LoadedPhotoExifData {
  public exifrParseOutput?: ExifrParseOutput | PlmCr3Exif;
  public latitude?: number;
  public longitude?: number;
  public dateTimeOriginal?: DateTimeOriginal;
  public get isLatLngAvailable(): boolean { return isValidLatLng(this.latitude, this.longitude); }
}

/**
 * Reads a file's EXIF data, keeping coordinates only when a map can show them.
 * Throws what exifr.parse throws, so that createLoadedPhotoData records why the
 * EXIF data could not be read.
 */
export async function createLoadedPhotoExifData(file: File): Promise<LoadedPhotoExifData | null> {
  if (!file) { return null; }

  const exifrParseOutput: ExifrParseOutput | null = await exifr.parse(file, true);
  console.log(`exifr.parse returned exifrParseOutput: `, exifrParseOutput);
  return createLoadedPhotoExifDataFromFields(exifrParseOutput);
}

/** The same formatted display for locally read EXIF and EXIF read by the host. */
export function createLoadedPhotoExifDataFromFields(
  exifrParseOutput: ExifrParseOutput | PlmCr3Exif | null
): LoadedPhotoExifData | null {
  if (!exifrParseOutput) { return null; }

  const exifData = new LoadedPhotoExifData();
  exifData.exifrParseOutput = sortKeys(exifrParseOutput);
  // Only coordinates a map can show. The Raw Data tab still shows what exifr gave.
  const { latitude, longitude, DateTimeOriginal: date } = exifrParseOutput;
  if (typeof latitude === 'number' && typeof longitude === 'number' && isValidLatLng(latitude, longitude)) {
    exifData.latitude = latitude;
    exifData.longitude = longitude;
  }
  if (date instanceof Date) {
    exifData.dateTimeOriginal = new DateTimeOriginal(date);
  }
  return exifData;
}
