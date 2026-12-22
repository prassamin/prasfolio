/**
 * Whether a short-link destination points at this site itself.
 *
 * Internal means either a root-relative path (`/blogs/hello`) or an absolute
 * URL with the same origin as the site (from `siteOrigin`, e.g. the request
 * origin via `getOrigin()`).
 *
 * Only internal destinations can use "rewrite" (proxy) mode — external URLs
 * always redirect.
 */
export function isInternalUrl(raw: string, siteOrigin?: string): boolean {
  const value = raw.trim();
  if (!value) return false;

  // Root-relative path, e.g. `/resume`. Treat `//host/path` as external.
  if (value.startsWith("/") && !value.startsWith("//")) return true;

  if (!siteOrigin) return false;

  try {
    const parsed = new URL(value);
    return parsed.origin === new URL(siteOrigin).origin;
  } catch {
    return false;
  }
}
