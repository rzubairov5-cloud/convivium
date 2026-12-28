import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Spacing } from '@/constants/theme';

/** QR-код и короткий код, по которым друзья входят в альбом. */
export function AlbumInvite({ code }: { code: string }) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (copyState === 'idle') return;
    const timer = setTimeout(() => setCopyState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [copyState]);

  async function copyCode() {
    try {
      await Clipboard.setStringAsync(code);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  }

  return (
    <View style={styles.container}>
      {/* Фон всегда белый: на тёмном камеры плохо читают QR-код. */}
      <View style={styles.qr} accessible accessibilityLabel="QR code to join the album">
        <QRCode value={Linking.createURL(`/join/${code}`)} size={200} />
      </View>
      <ThemedText selectable style={styles.code}>
        {code}
      </ThemedText>
      <Button
        variant="secondary"
        title={
          copyState === 'copied'
            ? 'Copied'
            : copyState === 'failed'
              ? "Couldn't copy"
              : 'Copy'
        }
        onPress={copyCode}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: Spacing.three,
  },
  qr: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    backgroundColor: '#ffffff',
  },
  code: {
    fontFamily: Fonts.mono,
    fontSize: 44,
    lineHeight: 56,
    fontWeight: 700,
    letterSpacing: 6,
  },
});
