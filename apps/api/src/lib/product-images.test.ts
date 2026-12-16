import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { processImage } from './product-images';

const photo = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#a33' } });

describe('processImage', () => {
  it('shrinks, turns upright and strips the metadata of a phone photo', async () => {
    const file = await photo(3000, 1500)
      .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '33/1 53/1 0/1' } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect((await sharp(file).metadata()).exif).toBeDefined();

    const result = await sharp(await processImage(file)).metadata();
    expect(result).toMatchObject({ format: 'webp', width: 1000, height: 2000 });
    expect(result.exif).toBeUndefined();
  });

  it("doesn't enlarge small photos", async () => {
    const result = await sharp(
      await processImage(await photo(300, 200).png().toBuffer()),
    ).metadata();
    expect(result).toMatchObject({ width: 300, height: 200 });
  });

  it.each([
    ['text', Buffer.from('hello')],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')],
  ])('rejects %s', async (_name, file) => {
    await expect(processImage(file)).rejects.toMatchObject({ status: 400, code: 'INVALID_IMAGE' });
  });
});
