import { supabase, supabaseKey, supabaseUrl } from '@/lib/supabase';

/** Ответ сервера с отказом. У обрыва связи status равен 0. */
export class UploadError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'UploadError';
  }
}

type UploadOptions = {
  bucket: string;
  path: string;
  file: ArrayBuffer;
  contentType: string;
  /** Получает долю отправленных байтов: от 0 до 1. */
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
};

/**
 * Кладёт файл в Supabase Storage и сообщает, сколько уже отправлено.
 * Обычный upload() из supabase-js этого не умеет, поэтому шлём такой же запрос сами
 * через XMLHttpRequest. Права проверяются те же: запрос идёт от имени вошедшего человека.
 */
export async function uploadFile({
  bucket,
  path,
  file,
  contentType,
  onProgress,
  signal,
}: UploadOptions): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new UploadError('Not signed in', 0);
  if (signal.aborted) throw new UploadError('Upload aborted', 0);

  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    const fail = (message: string, status = 0) => reject(new UploadError(message, status));

    request.open('POST', `${supabaseUrl}/storage/v1/object/${bucket}/${path}`);
    request.setRequestHeader('Authorization', `Bearer ${token}`);
    request.setRequestHeader('apikey', supabaseKey);
    request.setRequestHeader('Content-Type', contentType);
    request.setRequestHeader('Cache-Control', 'max-age=3600');
    // Уже загруженный файл не перезаписываем.
    request.setRequestHeader('x-upsert', 'false');

    request.upload.onprogress = ({ loaded, total }) => {
      if (total > 0) onProgress(Math.min(loaded / total, 1));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else fail(...readError(request));
    };
    request.onerror = () => fail('Network request failed');
    request.onabort = () => fail('Upload aborted');
    request.onloadend = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort);

    request.send(file);
  });
}

/** Настоящий код ошибки Supabase кладёт внутрь ответа: например, 409 приходит как 400. */
function readError(request: XMLHttpRequest): [message: string, status: number] {
  try {
    const body = JSON.parse(request.responseText);
    return [body.message ?? 'Upload failed', Number(body.statusCode) || request.status];
  } catch {
    return ['Upload failed', request.status];
  }
}
