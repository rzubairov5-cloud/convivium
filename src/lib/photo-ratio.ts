/**
 * Отношение ширины фото к высоте. Сетка узнаёт его, когда показывает миниатюру, а просмотру
 * оно нужно сразу при открытии, чтобы фото правильно выросло из неё.
 */
const ratios = new Map<string, number>();

export function rememberRatio(path: string, size: { width: number; height: number }) {
  if (size.width > 0 && size.height > 0) ratios.set(path, size.width / size.height);
}

export function getRatio(path: string): number | null {
  return ratios.get(path) ?? null;
}
