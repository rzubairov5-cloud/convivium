import { supabase } from '@/lib/supabase';

/** id вошедшего человека или null, если он ещё не входил. */
export async function getUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Если человек ещё не вошёл, создаёт ему гостевой аккаунт без почты и пароля. */
export async function ensureSignedIn() {
  if (await getUserId()) return;

  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.warn('signInAnonymously:', error.code, error.message);
    if (error.code === 'over_request_rate_limit') {
      throw new Error('Too many attempts. Please try again later.');
    }
    throw new Error("Couldn't sign you in as a guest. Check your connection and try again.");
  }
}
