export const passwordError = (password: string): string | null => {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  let bytes = 0;
  for (const character of password) {
    const code = character.codePointAt(0) ?? 0;
    bytes += code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
  }
  return bytes > 72 ? 'Password must be at most 72 UTF-8 bytes.' : null;
};

// A matched link with a null token is still shown so the user can request a new link.
export const parseResetLink = (
  url: string,
  webOrigin?: string,
): { token: string | null } | null => {
  if (!webOrigin || !/^https:\/\/[^/?#@\s]+\/?$/.test(webOrigin)) return null;
  const prefix = `${webOrigin.replace(/\/$/, '')}/password-reset`;
  if (url !== prefix && !url.startsWith(`${prefix}?`)) return null;
  const query = url.slice(prefix.length + 1);
  try {
    const tokens = query.split('&').map((part) => {
      const separator = part.indexOf('=');
      if (separator < 0 || decodeURIComponent(part.slice(0, separator)) !== 'token') return null;
      return decodeURIComponent(part.slice(separator + 1).replace(/\+/g, ' '));
    }).filter((value): value is string => value !== null);
    const token = tokens.length === 1 ? tokens[0] : '';
    return { token: token.length >= 32 && token.length <= 256 ? token : null };
  } catch {
    return { token: null };
  }
};

export const requestError = (error: unknown, kind: 'forgot' | 'reset' | 'change'): string => {
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  if (status === 429) return 'Too many attempts. Please try again later.';
  if (status === 400 && kind === 'reset') return 'This link is invalid or has expired. Please request a new one.';
  if (status === 400 && kind === 'change') return 'Check your current password and use a different new password.';
  return 'Unable to complete your request. Please try again.';
};
