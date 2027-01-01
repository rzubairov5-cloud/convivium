import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Unbounded_600SemiBold } from '@expo-google-fonts/unbounded/600SemiBold';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Colors, FontSizes, Fonts } from '@/constants/theme';
import { cleanUpTempPhotos } from '@/lib/pending-uploads';
import '@/lib/supabase';

// Один раз при старте, пока ни один экран ещё не открылся.
cleanUpTempPhotos();

// Держим заставку, пока не загрузятся шрифты, чтобы текст не менялся на глазах.
SplashScreen.preventAutoHideAsync().catch(() => {});

// Если приложение открыли по ссылке, стрелка «Назад» ведёт на главный экран.
export const unstable_settings = {
  anchor: '(tabs)',
};

const theme: typeof DarkTheme = {
  ...DarkTheme,
  colors: {
    primary: Colors.accent,
    background: Colors.background,
    card: Colors.background,
    text: Colors.text,
    border: Colors.border,
    notification: Colors.accent,
  },
};

export default function RootLayout() {
  const [isLoaded, error] = useFonts({
    [Fonts.heading]: Unbounded_600SemiBold,
    [Fonts.body]: Inter_400Regular,
    [Fonts.bodyStrong]: Inter_600SemiBold,
  });
  // Если шрифты не загрузились, показываем приложение с системными.
  const isReady = isLoaded || error !== null;

  useEffect(() => {
    if (isReady) SplashScreen.hide();
  }, [isReady]);

  if (!isReady) return null;
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerBackButtonDisplayMode: 'minimal',
          // На новых iPhone шапка по умолчанию прозрачная и лежит поверх экрана.
          // Делаем её непрозрачной, тогда содержимое начинается под ней.
          headerTransparent: false,
          headerTitleStyle: { fontFamily: Fonts.heading, fontSize: FontSizes.body },
          contentStyle: { backgroundColor: Colors.background },
        }}>
        {/* Вкладки с нижней панелью. Остальные экраны открываются поверх неё. */}
        <Stack.Screen name="(tabs)" options={{ title: 'Vivi', headerShown: false }} />
        <Stack.Screen name="new-album" options={{ title: 'New album' }} />
        <Stack.Screen name="join/index" options={{ title: 'Join' }} />
        <Stack.Screen name="join/[code]" options={{ title: 'Join' }} />
        <Stack.Screen name="edit-profile" options={{ title: 'Edit profile' }} />
        <Stack.Screen name="album/[id]" options={{ title: 'Album' }} />
      </Stack>
    </ThemeProvider>
  );
}
