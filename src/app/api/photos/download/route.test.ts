import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NextRequest } from 'next/server';
import { routeDeps } from '@/lib/route-deps';
import { GET, POST } from './route';

const COPART_PHOTO =
  'https://cs.copart.com/v1/AUTH_svc.pdoc00001/ids-c-prod-lpp/0526/b113115309cf4dcaa5f56944f5bf873c_ful.jpg';
const BLOB_PHOTO =
  'https://udnq7hfdo5bbvtwl.public.blob.vercel-storage.com/shipments/1796250739494-64c6d371-03.webp';

function withAuth<T>(session: unknown, fn: () => Promise<T>): Promise<T> {
  const originalAuth = routeDeps.auth;
  (routeDeps as any).auth = async () => session;
  return fn().finally(() => {
    routeDeps.auth = originalAuth;
  });
}

function withFetch<T>(impl: typeof fetch, fn: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = impl;
  return fn().finally(() => {
    globalThis.fetch = originalFetch;
  });
}

function imageResponse(bytes = 8, contentType = 'image/jpeg'): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { 'content-type': contentType, 'content-length': String(bytes) },
  });
}

describe('Photo Download API Route', () => {
  it('rejects unauthenticated GET requests with 401', async () => {
    await withAuth(null, async () => {
      const req = new NextRequest(`http://localhost:3000/api/photos/download?url=${encodeURIComponent(COPART_PHOTO)}`);
      const res = await GET(req);
      assert.strictEqual(res.status, 401);
    });
  });

  it('rejects unauthenticated POST requests with 401', async () => {
    await withAuth(null, async () => {
      const req = new NextRequest('http://localhost:3000/api/photos/download', {
        method: 'POST',
        body: JSON.stringify({ photos: [COPART_PHOTO] }),
      });
      const res = await POST(req);
      assert.strictEqual(res.status, 401);
    });
  });

  it('downloads a Copart auction photo (regression: was rejected by the host allowlist)', async () => {
    await withAuth({ user: { id: 'usr-1', role: 'admin' } }, async () => {
      await withFetch(async () => imageResponse(16), async () => {
        const req = new NextRequest(`http://localhost:3000/api/photos/download?url=${encodeURIComponent(COPART_PHOTO)}`);
        const res = await GET(req);

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.headers.get('content-type'), 'image/jpeg');
        assert.ok(res.headers.get('content-disposition')?.includes('b113115309cf4dcaa5f56944f5bf873c_ful.jpg'));
        assert.strictEqual((await res.arrayBuffer()).byteLength, 16);
      });
    });
  });

  it('downloads a Vercel Blob photo', async () => {
    await withAuth({ user: { id: 'usr-1', role: 'admin' } }, async () => {
      await withFetch(async () => imageResponse(32, 'image/webp'), async () => {
        const req = new NextRequest(`http://localhost:3000/api/photos/download?url=${encodeURIComponent(BLOB_PHOTO)}`);
        const res = await GET(req);

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.headers.get('content-type'), 'image/webp');
      });
    });
  });

  it('rejects SSRF attempts against cloud metadata', async () => {
    await withAuth({ user: { id: 'usr-1', role: 'admin' } }, async () => {
      const req = new NextRequest(
        `http://localhost:3000/api/photos/download?url=${encodeURIComponent('http://169.254.169.254/latest/meta-data/')}`,
      );
      const res = await GET(req);
      assert.strictEqual(res.status, 400);
    });
  });

  it('returns 404 when the upstream photo is gone', async () => {
    await withAuth({ user: { id: 'usr-1', role: 'admin' } }, async () => {
      await withFetch(async () => new Response('gone', { status: 404 }), async () => {
        const req = new NextRequest(`http://localhost:3000/api/photos/download?url=${encodeURIComponent(COPART_PHOTO)}`);
        const res = await GET(req);
        assert.strictEqual(res.status, 404);
      });
    });
  });

  it('builds a zip archive without duplicating the .zip extension', async () => {
    await withAuth({ user: { id: 'usr-1', role: 'admin' } }, async () => {
      await withFetch(async () => imageResponse(8), async () => {
        const req = new NextRequest('http://localhost:3000/api/photos/download', {
          method: 'POST',
          body: JSON.stringify({
            photos: [COPART_PHOTO, BLOB_PHOTO],
            filename: 'Vehicle-Photos-photos.zip',
          }),
        });
        const res = await POST(req);

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.headers.get('content-type'), 'application/zip');
        assert.strictEqual(
          res.headers.get('content-disposition'),
          'attachment; filename="Vehicle-Photos-photos.zip"',
        );
        assert.ok((await res.arrayBuffer()).byteLength > 0);
      });
    });
  });

  it('returns 502 when no photo in the batch could be fetched', async () => {
    await withAuth({ user: { id: 'usr-1', role: 'admin' } }, async () => {
      await withFetch(async () => new Response('nope', { status: 500 }), async () => {
        const req = new NextRequest('http://localhost:3000/api/photos/download', {
          method: 'POST',
          body: JSON.stringify({ photos: [COPART_PHOTO], filename: 'photos' }),
        });
        const res = await POST(req);
        assert.strictEqual(res.status, 502);
      });
    });
  });

  it('rejects an empty photos array', async () => {
    await withAuth({ user: { id: 'usr-1', role: 'admin' } }, async () => {
      const req = new NextRequest('http://localhost:3000/api/photos/download', {
        method: 'POST',
        body: JSON.stringify({ photos: [] }),
      });
      const res = await POST(req);
      assert.strictEqual(res.status, 400);
    });
  });
});
