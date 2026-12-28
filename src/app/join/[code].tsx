import { useLocalSearchParams } from 'expo-router';

import { JoinForm } from '@/components/join-form';

/** Открывается по ссылке из QR-кода, если навести обычную камеру телефона. Код уже вписан. */
export default function JoinByLinkScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <JoinForm key={code} initialCode={code} />;
}
