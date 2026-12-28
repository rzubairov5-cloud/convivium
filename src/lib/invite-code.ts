export const INVITE_CODE_LENGTH = 6;

/** Убирает пробелы и лишние знаки, делает буквы большими: «k7w x4m» → «K7WX4M». */
export function normalizeInviteCode(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, INVITE_CODE_LENGTH);
}

/** Достаёт код из содержимого QR: из ссылки вида …/join/K7WX4M или из самого кода. */
export function parseInviteCode(data: string): string | null {
  const text = data.trim();
  const match = text.match(/\/join\/([a-z0-9]{6})\/?(?:[?#].*)?$/i) ?? text.match(/^([a-z0-9]{6})$/i);
  return match ? match[1].toUpperCase() : null;
}
