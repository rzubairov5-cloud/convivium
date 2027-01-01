import { BlurView } from 'expo-blur';
import type { ComponentRef, RefObject } from 'react';
import { StyleSheet, View } from 'react-native';

import { BorderWidth, Colors, Radius, TabBar } from '@/constants/theme';

/** Что размывать под стеклом: этого требует Android. */
export type BlurTarget = RefObject<ComponentRef<typeof View> | null>;

/** Тёмное стекло с размытием и тонкой обводкой. Класть первым внутрь панели или кнопки. */
export function Glass({ blurTarget }: { blurTarget: BlurTarget }) {
  return (
    <>
      <BlurView
        tint="dark"
        intensity={TabBar.blur}
        blurTarget={blurTarget}
        // На старых Android размытие тормозит, там останется просто полупрозрачный фон.
        blurMethod="dimezisBlurViewSdk31Plus"
        style={[StyleSheet.absoluteFill, styles.round]}
      />
      <View style={[StyleSheet.absoluteFill, styles.round, styles.tint]} />
    </>
  );
}

const styles = StyleSheet.create({
  round: {
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  tint: {
    borderWidth: BorderWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Colors.glass,
  },
});
