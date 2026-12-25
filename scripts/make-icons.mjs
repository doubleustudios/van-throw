// Turns public/icons/icon.svg into the sizes a browser and an iPad ask for.
// Run it after changing the drawing: npm run icons
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const folder = new URL('../public/icons/', import.meta.url);
const drawing = readFileSync(new URL('icon.svg', folder));
for (const [name, size] of [
  ['apple-touch-icon', 180],
  ['icon-192', 192],
  ['icon-512', 512],
]) {
  await sharp(drawing, { density: 300 })
    .resize(size, size)
    .flatten()
    .png({ compressionLevel: 9 })
    .toFile(fileURLToPath(new URL(`${name}.png`, folder)));
}
