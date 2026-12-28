import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

const MAX_SIDE = 1500;

/** Уменьшает фото до 1500 px по длинной стороне (маленькие не увеличивает) и отдаёт JPEG. */
export async function preparePhoto(uri: string): Promise<ArrayBuffer> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const { width, height } = original;

  let result = original;
  if (Math.max(width, height) > MAX_SIDE) {
    // Вторая сторона считается сама, чтобы не исказить пропорции.
    const size = width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE };
    result = await ImageManipulator.manipulate(original).resize(size).renderAsync();
  }

  const saved = await result.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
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
