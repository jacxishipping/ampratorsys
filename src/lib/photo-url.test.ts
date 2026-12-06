import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  filenameFromPhotoUrl,
  isAllowedPhotoContentType,
  normalizeArchiveName,
  resolvePhotoUrl,
  sanitizeFilename,
} from './photo-url';

const ORIGIN = 'https://jacxishipping.com';

describe('resolvePhotoUrl', () => {
  it('accepts Vercel Blob shipment photos', () => {
    const url = 'https://udnq7hfdo5bbvtwl.public.blob.vercel-storage.com/shipments/1796250739494-64c6d371-03.webp';
    const resolved = resolvePhotoUrl(url, { requestOrigin: ORIGIN });
    assert.ok(resolved);
    assert.equal(resolved?.hostname, 'udnq7hfdo5bbvtwl.public.blob.vercel-storage.com');
  });

  it('accepts Copart auction CDN photos', () => {
    const url = 'https://cs.copart.com/v1/AUTH_svc.pdoc00001/ids-c-prod-lpp/0526/b113115309cf4dcaa5f56944f5bf873c_ful.jpg';
    const resolved = resolvePhotoUrl(url, { requestOrigin: ORIGIN });
    assert.ok(resolved, 'Copart CDN photos must be downloadable');
    assert.equal(resolved?.hostname, 'cs.copart.com');
  });

  it('accepts IAAI auction CDN photos', () => {
    const resolved = resolvePhotoUrl('https://vis.iaai.com/resizer?imageKeys=123~SID~I1&width=845', {
      requestOrigin: ORIGIN,
    });
    assert.ok(resolved);
    assert.equal(resolved?.hostname, 'vis.iaai.com');
  });

  it('resolves same-origin relative upload paths', () => {
    const resolved = resolvePhotoUrl('/uploads/shipments/123-abc-photo.jpg', { requestOrigin: ORIGIN });
    assert.ok(resolved);
    assert.equal(resolved?.toString(), 'https://jacxishipping.com/uploads/shipments/123-abc-photo.jpg');
  });

  it('rejects relative paths when no request origin is known', () => {
    assert.equal(resolvePhotoUrl('/uploads/shipments/123-abc-photo.jpg'), null);
  });

  it('rejects unknown third-party hosts', () => {
    assert.equal(resolvePhotoUrl('https://evil.example.com/a.jpg', { requestOrigin: ORIGIN }), null);
  });

  it('rejects cloud metadata and private network hosts', () => {
    const blocked = [
      'http://169.254.169.254/latest/meta-data/',
      'http://127.0.0.1:3000/api/secret',
      'http://localhost:3000/uploads/x.jpg',
      'http://10.0.0.5/internal.jpg',
      'http://192.168.1.10/router.jpg',
      'http://172.16.0.9/internal.jpg',
      'http://[::1]/loopback.jpg',
    ];

    for (const url of blocked) {
      assert.equal(resolvePhotoUrl(url, { requestOrigin: ORIGIN }), null, `${url} must be blocked`);
    }
  });

  it('rejects non-http protocols', () => {
    assert.equal(resolvePhotoUrl('file:///etc/passwd', { requestOrigin: ORIGIN }), null);
    assert.equal(resolvePhotoUrl('javascript:alert(1)', { requestOrigin: ORIGIN }), null);
    assert.equal(resolvePhotoUrl('data:image/png;base64,AAAA', { requestOrigin: ORIGIN }), null);
  });

  it('rejects empty and malformed values', () => {
    assert.equal(resolvePhotoUrl('', { requestOrigin: ORIGIN }), null);
    assert.equal(resolvePhotoUrl('   ', { requestOrigin: ORIGIN }), null);
    assert.equal(resolvePhotoUrl(null, { requestOrigin: ORIGIN }), null);
    assert.equal(resolvePhotoUrl(undefined, { requestOrigin: ORIGIN }), null);
    assert.equal(resolvePhotoUrl('not a url', { requestOrigin: ORIGIN }), null);
  });

  it('rejects plain http for remote hosts', () => {
    assert.equal(resolvePhotoUrl('http://cs.copart.com/a.jpg', { requestOrigin: ORIGIN }), null);
  });
});

describe('filenameFromPhotoUrl', () => {
  it('keeps the original filename and extension', () => {
    const url = new URL('https://cs.copart.com/v1/AUTH_x/0526/b113115309cf4dcaa5f56944f5bf873c_ful.jpg');
    assert.equal(filenameFromPhotoUrl(url, 0), 'b113115309cf4dcaa5f56944f5bf873c_ful.jpg');
  });

  it('falls back to an indexed name when the path has no extension', () => {
    const url = new URL('https://vis.iaai.com/resizer');
    assert.equal(filenameFromPhotoUrl(url, 4), 'photo-5.jpg');
  });

  it('decodes percent-encoded filenames', () => {
    const url = new URL('https://cs.copart.com/a/my%20photo.jpg');
    assert.equal(filenameFromPhotoUrl(url, 0), 'my-photo.jpg');
  });
});

describe('sanitizeFilename', () => {
  it('strips unsafe characters', () => {
    assert.equal(sanitizeFilename('../../etc/passwd'), 'etc-passwd');
    assert.equal(sanitizeFilename('a"b<c>.jpg'), 'a-b-c-.jpg');
  });

  it('uses the fallback for empty results', () => {
    assert.equal(sanitizeFilename('///', 'photo'), 'photo');
  });
});

describe('normalizeArchiveName', () => {
  it('does not duplicate the .zip extension', () => {
    assert.equal(normalizeArchiveName('Vehicle-Photos-photos.zip'), 'Vehicle-Photos-photos');
    assert.equal(normalizeArchiveName('Vehicle Photos'), 'Vehicle-Photos');
  });

  it('falls back when the name is empty', () => {
    assert.equal(normalizeArchiveName('', 'photos'), 'photos');
    assert.equal(normalizeArchiveName(null, 'photos'), 'photos');
  });
});

describe('isAllowedPhotoContentType', () => {
  it('allows images and videos', () => {
    assert.equal(isAllowedPhotoContentType('image/jpeg'), true);
    assert.equal(isAllowedPhotoContentType('image/webp; charset=binary'), true);
    assert.equal(isAllowedPhotoContentType('video/mp4'), true);
  });

  it('allows a missing content type', () => {
    assert.equal(isAllowedPhotoContentType(null), true);
  });

  it('rejects html and json payloads', () => {
    assert.equal(isAllowedPhotoContentType('text/html'), false);
    assert.equal(isAllowedPhotoContentType('application/json'), false);
  });
});
