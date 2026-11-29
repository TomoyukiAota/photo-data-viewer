import { createCr3Preview } from './cr3-preview';

const scan = [0xff, 0xda, 0x00, 0x02, 42, 0xff, 0xd9];
const oldExif = [0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
const colorProfile = [0xff, 0xe2, 0x00, 0x04, 0x01, 0x02];

function read(blob: Blob): Promise<number[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve([...new Uint8Array(reader.result as ArrayBuffer)]);
    reader.readAsArrayBuffer(blob);
  });
}

describe('A CR3 JPEG supplied by Photo Location Map', () => {
  const input = new Uint8Array([0xff, 0xd8, ...oldExif, ...colorProfile, ...scan]);

  it('supersedes the preview EXIF orientation without touching other metadata or the scan', async () => {
    const blob = createCr3Preview(input, 6)!;
    const bytes = await read(blob);
    expect(blob.type).toBe('image/jpeg');
    expect(bytes.slice(0, 6)).toEqual([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x22]);
    expect(bytes.slice(22, 34)).toEqual([0x01, 0x12, 0x00, 0x03, 0, 0, 0, 1, 0, 6, 0, 0]);
    expect(bytes.slice(38)).toEqual([...colorProfile, ...scan]);
  });

  it('removes the preview metadata orientation when the host says the JPEG is already upright', async () => {
    await expect(read(createCr3Preview(input, 1)!))
      .resolves.toEqual([0xff, 0xd8, ...colorProfile, ...scan]);
  });

  it('rejects an invalid JPEG segment', () => {
    expect(createCr3Preview(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0xff]), 6)).toBeNull();
  });
});
