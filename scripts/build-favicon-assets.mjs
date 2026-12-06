import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const SRC = 'public/higher-logo.png';

// Full brand emblem measured from the 1024px master:
// crown + globe + "A" monogram + ship + car.
// Deliberately EXCLUDES the "AMPRATOR / SHIPPING" wordmark, which is
// illegible at the 16-32px sizes a browser tab actually renders.
const EMBLEM = { left: 71, top: 31, width: 883, height: 757 };
const NAVY = { r: 7, g: 19, b: 33, alpha: 1 };

/** Render the emblem centred on a square navy canvas at the requested size. */
async function render(size, padRatio) {
  const inner = Math.round(size * (1 - padRatio * 2));
  const scaled = await sharp(SRC)
    .extract(EMBLEM)
    .resize(inner, inner, { fit: 'inside', kernel: 'lanczos3' })
    .toBuffer();
  const meta = await sharp(scaled).metadata();
  return sharp({ create: { width: size, height: size, channels: 4, background: NAVY } })
    .composite([
      {
        input: scaled,
        left: Math.round((size - meta.width) / 2),
        top: Math.round((size - meta.height) / 2),
      },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Small sizes get less padding so the mark stays as large as possible. */
const padFor = (size) => (size <= 32 ? 0.03 : size <= 48 ? 0.04 : size <= 128 ? 0.05 : 0.06);

/** Build a PNG-in-ICO container (supported by all modern browsers and Windows Vista+). */
function buildIco(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = icon
  header.writeUInt16LE(frames.length, 4);

  const entries = [];
  let offset = 6 + frames.length * 16;

  for (const { size, data } of frames) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width  (0 encodes 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height (0 encodes 256)
    entry.writeUInt8(0, 2); // palette colour count
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += data.length;
  }

  return Buffer.concat([header, ...entries, ...frames.map((f) => f.data)]);
}

// public/favicon.png — 512x512 master, matches `size` in src/app/icon.tsx
const png512 = await render(512, padFor(512));
await writeFile('public/favicon.png', png512);
console.log('public/favicon.png     512x512', png512.length, 'bytes');

// public/apple-icon.png — 180x180, matches `size` in src/app/apple-icon.tsx
const png180 = await render(180, padFor(180));
await writeFile('public/apple-icon.png', png180);
console.log('public/apple-icon.png  180x180', png180.length, 'bytes');

// public/favicon.ico — multi-resolution so every tab/bookmark size is crisp
const icoSizes = [16, 32, 48, 64, 128, 256];
const frames = [];
for (const size of icoSizes) {
  frames.push({ size, data: await render(size, padFor(size)) });
}
const ico = buildIco(frames);
await writeFile('public/favicon.ico', ico);
console.log('public/favicon.ico     ', icoSizes.join('/'), ico.length, 'bytes');
