import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { siteBrandAssetFiles } from './site-branding';

/**
 * Regression guard for the landing-page favicon.
 *
 * The original bug was not in the icon plumbing (the <link> tags and routes
 * were all correct) but in the assets themselves: a full logo lockup including
 * the "AMPRATOR / SHIPPING" wordmark had been squeezed into 256px, which
 * degraded into an illegible smudge at the 16-32px a browser tab renders.
 *
 * These tests pin the contract the icon routes depend on:
 *  - every declared asset exists on disk
 *  - the PNG dimensions match what `icon.tsx` / `apple-icon.tsx` declare
 *  - the .ico really is a multi-resolution icon, not a renamed PNG
 */

const ROOT = process.cwd();

/** Read width/height from a PNG IHDR chunk. */
function pngSize(buffer: Buffer): { width: number; height: number } {
  assert.strictEqual(buffer.subarray(1, 4).toString('ascii'), 'PNG', 'not a PNG file');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

/** Parse the frame sizes out of an ICO directory. */
function icoFrameSizes(buffer: Buffer): number[] {
  assert.strictEqual(buffer.readUInt16LE(0), 0, 'ICO reserved field must be 0');
  assert.strictEqual(buffer.readUInt16LE(2), 1, 'ICO type must be 1 (icon)');
  const count = buffer.readUInt16LE(4);
  const sizes: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const entry = 6 + i * 16;
    // 0 encodes 256 in the ICO directory.
    sizes.push(buffer.readUInt8(entry) || 256);
  }
  return sizes;
}

describe('Favicon assets', () => {
  it('ships a 512x512 master favicon matching the declared icon size', async () => {
    const buffer = await readFile(join(ROOT, siteBrandAssetFiles.favicon));
    assert.deepStrictEqual(pngSize(buffer), { width: 512, height: 512 });
  });

  it('ships a 180x180 apple touch icon matching the declared apple-icon size', async () => {
    const buffer = await readFile(join(ROOT, siteBrandAssetFiles.appleIcon));
    assert.deepStrictEqual(pngSize(buffer), { width: 180, height: 180 });
  });

  it('ships a multi-resolution .ico covering the sizes browsers request', async () => {
    const buffer = await readFile(join(ROOT, 'public/favicon.ico'));
    const sizes = icoFrameSizes(buffer);

    for (const required of [16, 32, 48]) {
      assert.ok(sizes.includes(required), `favicon.ico is missing a ${required}x${required} frame`);
    }
    assert.ok(sizes.length >= 3, 'favicon.ico should contain multiple frames');
  });

  it('keeps every .ico frame a real PNG payload', async () => {
    const buffer = await readFile(join(ROOT, 'public/favicon.ico'));
    const count = buffer.readUInt16LE(4);

    for (let i = 0; i < count; i += 1) {
      const entry = 6 + i * 16;
      const size = buffer.readUInt32LE(entry + 8);
      const offset = buffer.readUInt32LE(entry + 12);
      const payload = buffer.subarray(offset, offset + size);
      assert.strictEqual(payload.subarray(1, 4).toString('ascii'), 'PNG', `frame ${i} is not a PNG`);
    }
  });
});
