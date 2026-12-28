import { MEDIA_URL } from './api';

export function resolveMediaUrl(key?: string | null): string | null {
  if (!key) return null;
  return key.startsWith('http') ? key : `${MEDIA_URL}/${key}`;
}