import { useCallback, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';

/** Место миниатюры на экране. */
export type ThumbnailRect = { x: number; y: number; width: number; height: number };

/** Что просмотр может попросить у сетки, из которой открыли фото. */
export type Thumbnails = {
  /** Узнаёт, где сейчас миниатюра. null, если её нет на экране. */
  measure: (photoId: string, onResult: (rect: ThumbnailRect | null) => void) => void;
  /** Прокручивает сетку так, чтобы миниатюра была видна. */
  reveal: (photoId: string) => void;
};

/** Помнит миниатюры сетки, чтобы измерять их место на экране. */
export function useThumbnailRefs() {
  const views = useRef(new Map<string, ComponentRef<typeof View>>());

  const setView = useCallback((photoId: string, view: ComponentRef<typeof View> | null) => {
    if (view) views.current.set(photoId, view);
    else views.current.delete(photoId);
  }, []);

  const measure = useCallback<Thumbnails['measure']>((photoId, onResult) => {
    const view = views.current.get(photoId);
    if (!view) {
      onResult(null);
      return;
    }
    view.measureInWindow((x, y, width, height) =>
      onResult(width > 0 && height > 0 ? { x, y, width, height } : null)
    );
  }, []);

  return { setView, measure };
}
