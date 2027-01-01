import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AvatarSize, BorderWidth, Colors, Radius } from '@/constants/theme';

type AvatarProps = {
  size?: keyof typeof AvatarSize;
  name: string | null;
  /** Без cacheKey картинка держится только в памяти. */
  photo: { uri: string; cacheKey?: string } | null;
};

/** Круг с фото, а если его нет — с первой буквой имени. */
export function Avatar({ size = 'large', name, photo }: AvatarProps) {
  // Array.from не режет пополам эмодзи, если имя начинается с него.
  const letter = Array.from(name?.trim() ?? '')[0]?.toUpperCase() ?? '?';
  const isLarge = size === 'large';
  const side = AvatarSize[size];
  return (
    <View style={[styles.circle, { width: side, height: side }]}>
      {photo ? (
        <Image
          source={photo}
          cachePolicy={photo.cacheKey ? 'disk' : 'memory'}
          contentFit="cover"
          // Маленькая стоит рядом с именем, отдельно её читать незачем.
          accessible={isLarge}
          accessibilityLabel={isLarge ? 'Your profile photo' : undefined}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <ThemedText type={isLarge ? 'hero' : 'tiny'} themeColor={isLarge ? 'accent' : 'text'}>
          {letter}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: Radius.full,
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
});
