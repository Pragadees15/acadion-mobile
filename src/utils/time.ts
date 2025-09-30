export function toRelativeTime(ts: number | null | undefined): string {
  const n = typeof ts === 'number' ? ts : 0;
  if (!Number.isFinite(n) || n <= 0) return '—';
  const diff = Date.now() - n;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return `${d} d ago`;
}

/**
 * Formats a time duration in milliseconds to a compact format (e.g., "5m", "2h", "3d")
 * @param ms - Duration in milliseconds
 * @returns Formatted string
 */
export function formatAge(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}


