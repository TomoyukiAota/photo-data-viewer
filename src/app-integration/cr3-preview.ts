/** A JPEG APP1 tag that describes how Chromium should orient the embedded image. */
function orientationTag(orientation: number): Uint8Array {
  return new Uint8Array([
    0xff, 0xe1, 0x00, 0x22, // APP1 marker and length
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // Exif identifier
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // TIFF header
    0x00, 0x01, // One IFD entry with one SHORT Orientation value
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01,
    0x00, orientation, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, // No next IFD
  ]);
}

const exifIdentifier = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];

/** Keeps the JPEG pixels as stored and uses the host's orientation, with no second CSS rotation. */
export function createCr3Preview(bytes: Uint8Array, orientation: number): Blob | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8)
    return null;

  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  if (Number.isInteger(orientation) && orientation >= 2 && orientation <= 8)
    parts.push(orientationTag(orientation));

  let offset = 2;
  while (bytes[offset] === 0xff) {
    const start = offset;
    while (bytes[offset + 1] === 0xff)
      offset++;
    const marker = bytes[offset + 1];
    if (marker === 0xda) {
      parts.push(bytes.subarray(start)); // As stored, from the first scan onwards.
      return new Blob(parts as BlobPart[], { type: 'image/jpeg' });
    }
    if (marker === undefined || marker === 0 || (marker >= 0xd0 && marker <= 0xd9) || marker === 0x01)
      return null;

    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    const end = offset + 2 + length;
    if (length < 2 || end > bytes.length)
      return null;

    const isExif = marker === 0xe1 && length >= 2 + exifIdentifier.length
      && exifIdentifier.every((byte, index) => bytes[offset + 4 + index] === byte);
    if (!isExif)
      parts.push(bytes.subarray(start, end));
    offset = end;
  }
  return null;
}
