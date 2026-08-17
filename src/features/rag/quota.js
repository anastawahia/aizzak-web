import { SPACE_QUOTA_BYTES } from './api';

// Above this share of the ceiling the meter stops being informational and
// starts being a warning; above the second it is a refusal waiting to happen
// (frontend plan §ف-٤). Two levels rather than a gradient, because the user's
// next action differs at each — "free some space soon" versus "this upload
// will be refused".
const WARNING_RATIO = 0.8;
const CRITICAL_RATIO = 0.95;

const UNITS = ['B', 'KB', 'MB', 'GB'];

/**
 * Bytes as a short human string.
 *
 * Binary steps (1024), matching what the server measures against — a "1 GB"
 * ceiling rendered from decimal units would disagree with the server's 1 GiB
 * by 7%, and the disagreement would surface exactly at the boundary, where the
 * user is already being told no.
 */
export function formatBytes(bytes) {
  const value = Math.max(0, Number(bytes) || 0);
  let index = 0;
  let scaled = value;
  while (scaled >= 1024 && index < UNITS.length - 1) {
    scaled /= 1024;
    index += 1;
  }
  // Whole bytes stay whole; anything scaled keeps one decimal, so a nearly
  // full space reads "0.9 GB" rather than "1 GB" beside a 1 GB ceiling.
  const text = index === 0 ? String(Math.round(scaled)) : scaled.toFixed(1);
  return `${text} ${UNITS[index]}`;
}

export function quotaLevel(bytesUsed) {
  const ratio = (Number(bytesUsed) || 0) / SPACE_QUOTA_BYTES;
  if (ratio >= CRITICAL_RATIO) return 'critical';
  if (ratio >= WARNING_RATIO) return 'warning';
  return 'ok';
}
