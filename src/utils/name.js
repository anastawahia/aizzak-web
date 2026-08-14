/**
 * Return the user's first name only (the token before the first whitespace).
 * Used by the header welcome line so we greet "مرحباً، أحمد" instead of the
 * full name. Falls back to an empty string for missing/blank input.
 */
export function firstName(name) {
  return (name || '').trim().split(/\s+/)[0] || '';
}
