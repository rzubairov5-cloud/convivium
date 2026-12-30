/** На iPhone так называется режим с самым большим размером фото, больше любого «3840x2160». */
const IPHONE_LARGEST = 'Photo';

/** Выбирает из списка телефона самый большой размер снимка. */
export function largestPictureSize(sizes: string[]): string | undefined {
  if (sizes.includes(IPHONE_LARGEST)) return IPHONE_LARGEST;

  let largest: string | undefined;
  let mostPixels = 0;
  for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    const pixels = width * height;
    if (pixels > mostPixels) {
      mostPixels = pixels;
      largest = size;
    }
  }
  return largest;
}
