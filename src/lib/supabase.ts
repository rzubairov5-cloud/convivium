import './local-storage';

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

if (!url || !key) {
  throw new Error(
    'Supabase settings not found. Check the .env file and restart npm start.'
  );
}

export const supabaseUrl: string = url;
export const supabaseKey: string = key;

// Веб-страница сначала собирается на сервере, а там нет памяти браузера и входа в аккаунт.
const isServer = Platform.OS === 'web' && typeof window === 'undefined';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    // Здесь хранится вход, чтобы не вводить пароль при каждом запуске.
    storage: isServer ? undefined : localStorage,
    persistSession: !isServer,
    autoRefreshToken: !isServer,
    detectSessionInUrl: false,
  },
});

// На телефоне продлеваем вход, только пока приложение открыто на экране.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
