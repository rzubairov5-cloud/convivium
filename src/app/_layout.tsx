import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { useColorScheme } from '@/hooks/use-color-scheme';
import '@/lib/supabase';

SplashScreen.preventAutoHideAsync();

// Если приложение открыли по ссылке, стрелка «Назад» ведёт на главный экран.
export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack
        screenOptions={{
          headerBackButtonDisplayMode: 'minimal',
          // На новых iPhone шапка по умолчанию прозрачная и лежит поверх экрана.
          // Делаем её непрозрачной, тогда содержимое начинается под ней.
          headerTransparent: false,
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="new-album" options={{ title: 'New album' }} />
        <Stack.Screen name="join/index" options={{ title: 'Join' }} />
        <Stack.Screen name="join/[code]" options={{ title: 'Join' }} />
        <Stack.Screen name="album/[id]" options={{ title: 'Album' }} />
      </Stack>
    </ThemeProvider>
  );
}
