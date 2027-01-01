import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

/**
 * Полный снимок весит около 10 МБ: на тусовке он не успел бы загрузиться за минуту, а лента
 * у гостей открывалась бы долго. 3000 px хватает, чтобы приближать фото на экране и печатать.
 */
const MAX_SIDE = 3000;
const QUALITY = 0.9;

/** Уменьшает фото до maxSide по длинной стороне (маленькие не увеличивает) и отдаёт JPEG. */
export async function preparePhoto(uri: string, maxSide = MAX_SIDE): Promise<ArrayBuffer> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const { width, height } = original;

  let result = original;
  if (Math.max(width, height) > maxSide) {
    // Вторая сторона считается сама, чтобы не исказить пропорции.
    const size = width >= height ? { width: maxSide } : { height: maxSide };
    result = await ImageManipulator.manipulate(original).resize(size).renderAsync();
  }

  const saved = await result.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY });
  // Большие картинки занимают много памяти, освобождаем её сразу.
  if (result !== original) result.release();
  original.release();

  if (Platform.OS === 'web') {
    return (await fetch(saved.uri)).arrayBuffer();
  }
  const file = new File(saved.uri);
  const data = await file.arrayBuffer();
  file.delete();
  return data;
}
