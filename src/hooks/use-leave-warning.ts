import { usePreventRemove } from 'expo-router';
import { Alert, Platform } from 'react-native';

const TITLE = 'Photos are still uploading';
const MESSAGE = "If you leave now, the remaining photos won't be added to the album.";

/** Пока идёт загрузка, не даёт закрыть экран без подтверждения. */
export function useLeaveWarning(isUploading: boolean, onLeave: () => void) {
  usePreventRemove(isUploading, ({ repeat }) => {
    const leave = () => {
      onLeave();
      repeat();
    };

    // В браузере Alert не работает, там своё окно с вопросом.
    if (Platform.OS === 'web') {
      if (window.confirm(`${TITLE}. ${MESSAGE} Leave anyway?`)) leave();
      return;
    }
    Alert.alert(TITLE, MESSAGE, [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: leave },
    ]);
  });
}
