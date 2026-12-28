import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { QrScanner } from '@/components/qr-scanner';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { INVITE_CODE_LENGTH, normalizeInviteCode, parseInviteCode } from '@/lib/invite-code';
import { joinAlbum } from '@/lib/join-album';

export function JoinForm({ initialCode = '' }: { initialCode?: string }) {
  const theme = useTheme();
  const [code, setCode] = useState(() => normalizeInviteCode(initialCode));
  const [isJoining, setIsJoining] = useState(false);
  const [scanPaused, setScanPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Камера сообщает об одном и том же QR много раз в секунду: пропускаем только первый.
  const isBusy = useRef(false);

  async function join(inviteCode: string) {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsJoining(true);
    setError(null);
    try {
      const albumId = await joinAlbum(inviteCode);
      router.replace({ pathname: '/album/[id]', params: { id: albumId } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    }
    setIsJoining(false);
    isBusy.current = false;
  }

  function handleScan(data: string) {
    if (isBusy.current) return;
    setScanPaused(true);
    const scannedCode = parseInviteCode(data);
    if (!scannedCode) {
      setError("This QR code isn't an album invite.");
      return;
    }
    setCode(scannedCode);
    join(scannedCode);
  }

  function scanAgain() {
    setError(null);
    setScanPaused(false);
  }

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}>
        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.content}>
          <QrScanner paused={scanPaused || isJoining} onScan={handleScan} />

          {scanPaused && !isJoining && (
            <Button variant="secondary" title="Scan again" onPress={scanAgain} />
          )}

          <ThemedText themeColor="textSecondary" style={styles.centered}>
            Scan the album QR code or enter the code
          </ThemedText>

          <TextInput
            accessibilityLabel="Album code"
            value={code}
            onChangeText={(text) => setCode(parseInviteCode(text) ?? normalizeInviteCode(text))}
            placeholder="Code"
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            editable={!isJoining}
            returnKeyType="join"
            onSubmitEditing={() => {
              if (code.length === INVITE_CODE_LENGTH) join(code);
            }}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />

          {error && (
            <ThemedText accessibilityRole="alert" style={styles.error}>
              {error}
            </ThemedText>
          )}

          <Button
            title="Join"
            onPress={() => join(code)}
            loading={isJoining}
            disabled={code.length !== INVITE_CODE_LENGTH}
          />
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 480,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  centered: {
    textAlign: 'center',
  },
  input: {
    minHeight: 64,
    borderRadius: Spacing.three,
    fontFamily: Fonts.mono,
    fontSize: 28,
    letterSpacing: 6,
    textAlign: 'center',
  },
  error: {
    color: '#D93025',
    textAlign: 'center',
  },
});
