/**
 * Validates that a redirect target is a safe same-site relative path (prevents open redirects).
 */
export function getSafeRelativePath(
  candidate: string | null | undefined,
  fallback = '/',
): string {
  if (!candidate || typeof candidate !== 'string') {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/')) {
    return fallback;
  }
  // Reject protocol-relative URLs (//evil.com), backslashes, or ASCII control characters
  if (trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed.charCodeAt(i) < 32) {
      return fallback;
    }
  }

  return trimmed;
}

/**
 * Builds a `/login?next=<encoded>` URL using only a validated same-site relative path.
 */
export function buildLoginRedirectUrl(currentPath: string | null | undefined): string {
  const safePath = getSafeRelativePath(currentPath, '/');
  return `/login?next=${encodeURIComponent(safePath)}`;
}
