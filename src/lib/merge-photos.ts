type Sortable = { id: string; created_at: string };

/** Объединяет два списка без повторов, новые фото сверху. */
export function mergePhotos<T extends Sortable>(current: T[], incoming: T[]): T[] {
  const byId = new Map(current.map((photo) => [photo.id, photo]));
  for (const photo of incoming) byId.set(photo.id, photo);
  return [...byId.values()].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || (a.id < b.id ? 1 : -1)
  );
}
