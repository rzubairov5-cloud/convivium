import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Radius, Spacing } from '@/constants/theme';

type QrScannerProps = {
  /** Пока true, камера показывает картинку, но коды не читает. */
  paused: boolean;
  onScan: (data: string) => void;
};

export function QrScanner({ paused, onScan }: QrScannerProps) {
  const isFocused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();

  if (permission?.granted) {
    return (
      <View style={[styles.frame, styles.camera]}>
        {/* Камера может работать только на одном экране, поэтому на скрытом её выключаем. */}
        {isFocused && (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={paused ? undefined : ({ data }) => onScan(data)}
          />
        )}
      </View>
    );
  }

  const isBlocked = permission != null && !permission.canAskAgain;

  return (
    <ThemedView type="card" style={[styles.frame, styles.permission]}>
      {permission && (
        <>
          <ThemedText style={styles.centered}>
            {isBlocked
              ? 'Camera access is off. Turn it on in settings, or enter the code below.'
              : 'Allow camera access to scan the QR code.'}
          </ThemedText>
          {!isBlocked && <Button title="Allow camera" onPress={requestPermission} />}
          {isBlocked && Platform.OS !== 'web' && (
            <Button title="Open settings" onPress={() => Linking.openSettings()} />
          )}
        </>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 1,
    overflow: 'hidden',
    borderRadius: Radius.large,
  },
  camera: {
    backgroundColor: Colors.background,
  },
  permission: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  centered: {
    textAlign: 'center',
  },
});
