/**
 * Shared validation + resolution for shipment photo URLs.
 *
 * Shipment photos come from three places:
 *   1. Vercel Blob storage  -> https://<store>.public.blob.vercel-storage.com/shipments/...
 *   2. Local upload fallback -> /uploads/shipments/... (relative, same origin)
 *   3. Auction scrapers      -> https://cs.copart.com/... , https://*.iaai.com/...
 *
 * The download route must accept all three while still blocking SSRF attempts
 * (internal hosts, cloud metadata endpoints, private IP ranges).
 */

/** Exact hostnames that are always allowed. */
const ALLOWED_HOSTS = new Set([
  'public.blob.vercel-storage.com',
  'images.pexels.com',
  'images.unsplash.com',
]);

/** Hostname suffixes that are always allowed (public auction image CDNs). */
const ALLOWED_HOST_SUFFIXES = [
  '.public.blob.vercel-storage.com',
  '.copart.com',
  '.iaai.com',
];

/** Content types we are willing to stream back to the browser. */
const ALLOWED_CONTENT_TYPE_PREFIXES = ['image/', 'video/'];

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length !== 4) return false;
  const octets = parts.map((part) => Number(part));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;

  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast + reserved
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.endsWith('.internal') || host.endsWith('.local')) return true;

  // IPv6 loopback / link-local / unique-local
  if (host === '::1' || host === '::') return true;
  if (host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) return true;

  return isPrivateIpv4(host);
}

function isAllowedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (ALLOWED_HOSTS.has(host)) return true;
  return ALLOWED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export interface ResolvePhotoUrlOptions {
  /** Origin of the incoming request, used to resolve relative `/uploads/...` paths. */
  requestOrigin?: string;
}

/**
 * Validates a stored photo URL and returns an absolute, fetchable URL.
 * Returns `null` when the URL is missing, malformed, or not permitted.
 */
export function resolvePhotoUrl(
  rawUrl: string | null | undefined,
  options: ResolvePhotoUrlOptions = {},
): URL | null {
  if (typeof rawUrl !== 'string') return null;

  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const { requestOrigin } = options;

  let parsed: URL;
  try {
    if (trimmed.startsWith('/')) {
      if (!requestOrigin) return null;
      parsed = new URL(trimmed, requestOrigin);
    } else {
      parsed = new URL(trimmed);
    }
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (isBlockedHostname(parsed.hostname)) return null;

  // Same-origin uploads (local filesystem fallback). The host is our own server,
  // so plain http is acceptable here for self-hosted / reverse-proxy deployments.
  if (requestOrigin) {
    try {
      const origin = new URL(requestOrigin);
      if (parsed.origin === origin.origin) return parsed;
    } catch {
      // Ignore malformed request origin and fall through to the allowlist check.
    }
  }

  if (parsed.protocol !== 'https:') return null;
  if (!isAllowedHostname(parsed.hostname)) return null;

  return parsed;
}

/** True when the response content type is something we are willing to stream. */
export function isAllowedPhotoContentType(contentType: string | null): boolean {
  if (!contentType) return true; // Some CDNs omit it; let the bytes through.
  const normalized = contentType.split(';')[0].trim().toLowerCase();
  return ALLOWED_CONTENT_TYPE_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

/** Strips characters that are unsafe in filenames / Content-Disposition headers. */
export function sanitizeFilename(name: string, fallback = 'photo'): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+/, '')
    .replace(/[-.]+$/, '');

  return cleaned || fallback;
}

/** Derives a safe filename (with extension) from a photo URL. */
export function filenameFromPhotoUrl(url: URL, index: number): string {
  const segments = url.pathname.split('/').filter(Boolean);
  const last = segments[segments.length - 1] || '';

  let decoded = last;
  try {
    decoded = decodeURIComponent(last);
  } catch {
    // Keep the raw segment when it is not valid percent-encoding.
  }

  const safe = sanitizeFilename(decoded, '');
  if (safe && /\.[a-zA-Z0-9]{2,5}$/.test(safe)) return safe;

  return `photo-${index + 1}.jpg`;
}

/** Normalizes a user-supplied archive name so it never ends up as `foo.zip.zip`. */
export function normalizeArchiveName(name: string | null | undefined, fallback = 'photos'): string {
  const base = sanitizeFilename(String(name ?? '').replace(/\.zip$/i, ''), fallback);
  return base || fallback;
}
