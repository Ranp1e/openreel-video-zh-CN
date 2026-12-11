import { i18n } from '@openreel/i18n';

export function formatDistanceToNow(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;

  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 5) return i18n.t('just now');
  if (seconds < 60) return i18n.t('{{count}}s ago', { count: seconds });
  if (minutes < 60) return i18n.t('{{count}}m ago', { count: minutes });
  if (hours < 24) return i18n.t('{{count}}h ago', { count: hours });
  if (days === 1) return i18n.t('yesterday');
  return i18n.t('{{count}}d ago', { count: days });
}

export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}:${String(minutes % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}
