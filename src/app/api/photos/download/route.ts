import { NextRequest, NextResponse } from 'next/server';
import { routeDeps } from '@/lib/route-deps';
import JSZip from 'jszip';
import {
  filenameFromPhotoUrl,
  isAllowedPhotoContentType,
  normalizeArchiveName,
  resolvePhotoUrl,
} from '@/lib/photo-url';

/** Upper bound for a single photo so one huge file cannot exhaust memory. */
const MAX_PHOTO_BYTES = 40 * 1024 * 1024; // 40MB
/** Upper bound for the generated archive. */
const MAX_ARCHIVE_BYTES = 200 * 1024 * 1024; // 200MB
/** Upper bound on how many photos a single request may bundle. */
const MAX_PHOTOS_PER_REQUEST = 100;
/** Per-photo fetch timeout. */
const PHOTO_FETCH_TIMEOUT_MS = 20_000;

function getRequestOrigin(request: NextRequest): string {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host');

  if (forwardedHost) {
    const proto = forwardedProto || new URL(request.url).protocol.replace(':', '');
    return `${proto}://${forwardedHost}`;
  }

  return new URL(request.url).origin;
}

async function fetchPhoto(url: URL): Promise<{ buffer: Buffer; contentType: string | null } | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PHOTO_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      cache: 'no-store',
      headers: {
        // Some auction CDNs reject requests without a browser-ish UA.
        'User-Agent': 'Mozilla/5.0 (compatible; JacxiShipping/1.0; +https://jacxishipping.com)',
        Accept: 'image/*,video/*;q=0.9,*/*;q=0.8',
      },
    });

    if (!response.ok) {
      routeDeps.logger.warn('Photo download upstream returned non-OK status', {
        url: url.toString(),
        status: response.status,
      });
      return null;
    }

    const contentType = response.headers.get('content-type');
    if (!isAllowedPhotoContentType(contentType)) {
      routeDeps.logger.warn('Photo download rejected unexpected content type', {
        url: url.toString(),
        contentType,
      });
      return null;
    }

    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > MAX_PHOTO_BYTES) {
      routeDeps.logger.warn('Photo download rejected oversized file', {
        url: url.toString(),
        declaredLength,
      });
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_PHOTO_BYTES) {
      routeDeps.logger.warn('Photo download rejected oversized payload', {
        url: url.toString(),
        bytes: arrayBuffer.byteLength,
      });
      return null;
    }

    return { buffer: Buffer.from(arrayBuffer), contentType };
  } catch (error) {
    routeDeps.logger.warn('Photo download fetch failed', {
      url: url.toString(),
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// POST: Download multiple photos as zip
export async function POST(request: NextRequest) {
  try {
    const session = await routeDeps.auth();
    if (!session) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const photos = body?.photos;
    const requestedName = body?.filename;

    if (!Array.isArray(photos) || photos.length === 0) {
      return NextResponse.json({ message: 'Photos array is required' }, { status: 400 });
    }

    if (photos.length > MAX_PHOTOS_PER_REQUEST) {
      return NextResponse.json(
        { message: `Too many photos requested (max ${MAX_PHOTOS_PER_REQUEST})` },
        { status: 400 },
      );
    }

    const requestOrigin = getRequestOrigin(request);
    const archiveName = normalizeArchiveName(requestedName, 'photos');

    const zip = new JSZip();
    const folder = zip.folder(archiveName) ?? zip;
    const usedNames = new Set<string>();
    let added = 0;
    let totalBytes = 0;

    for (let i = 0; i < photos.length; i++) {
      const resolved = resolvePhotoUrl(photos[i], { requestOrigin });

      if (!resolved) {
        routeDeps.logger.warn('Skipping invalid photo URL', { index: i });
        continue;
      }

      const fetched = await fetchPhoto(resolved);
      if (!fetched) continue;

      if (totalBytes + fetched.buffer.byteLength > MAX_ARCHIVE_BYTES) {
        routeDeps.logger.warn('Photo archive size limit reached, stopping early', {
          added,
          totalBytes,
        });
        break;
      }

      // Guarantee unique entry names so photos are never silently overwritten.
      const baseName = filenameFromPhotoUrl(resolved, i);
      let entryName = baseName;
      let suffix = 2;
      while (usedNames.has(entryName)) {
        const dot = baseName.lastIndexOf('.');
        entryName = dot > 0
          ? `${baseName.slice(0, dot)}-${suffix}${baseName.slice(dot)}`
          : `${baseName}-${suffix}`;
        suffix += 1;
      }
      usedNames.add(entryName);

      folder.file(entryName, fetched.buffer);
      totalBytes += fetched.buffer.byteLength;
      added += 1;
    }

    if (added === 0) {
      return NextResponse.json(
        { message: 'No photos could be downloaded. The source links may have expired.' },
        { status: 502 },
      );
    }

    const zipContent = await zip.generateAsync({ type: 'arraybuffer' });

    return new NextResponse(new Uint8Array(zipContent), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${archiveName}.zip"`,
        'Content-Length': String(zipContent.byteLength),
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    routeDeps.logger.error('Error creating photo zip:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

// GET: Download single photo
export async function GET(request: NextRequest) {
  try {
    const session = await routeDeps.auth();
    if (!session) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const photoUrl = searchParams.get('url');

    if (!photoUrl) {
      return NextResponse.json({ message: 'Photo URL is required' }, { status: 400 });
    }

    const resolved = resolvePhotoUrl(photoUrl, { requestOrigin: getRequestOrigin(request) });

    if (!resolved) {
      return NextResponse.json({ message: 'Invalid photo URL domain' }, { status: 400 });
    }

    const fetched = await fetchPhoto(resolved);
    if (!fetched) {
      return NextResponse.json({ message: 'Failed to fetch photo' }, { status: 404 });
    }

    const filename = filenameFromPhotoUrl(resolved, 0);

    return new NextResponse(new Uint8Array(fetched.buffer), {
      headers: {
        'Content-Type': fetched.contentType || 'image/jpeg',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(fetched.buffer.byteLength),
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    routeDeps.logger.error('Error downloading photo:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

