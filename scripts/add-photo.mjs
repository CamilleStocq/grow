// Adds or replaces the reference photo of a species from a local image or URL.
// The background is removed, the image trimmed and saved to public/plants/<id>.webp.
// Usage: npm run photos:add -- <speciesId> <file-or-url> ["Author"] ["Licence"] ["Source page"]
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { removeBackground } from '@imgly/background-removal-node';

const sharp = createRequire(import.meta.url)('../node_modules/@imgly/background-removal-node/node_modules/sharp');
const [id, src, credit = 'Own photo', license = 'Private', page = ''] = process.argv.slice(2);
if (!id || !src) {
  console.error('Usage: npm run photos:add -- <speciesId> <file-or-url> ["Author"] ["Licence"] ["Source page"]');
  process.exit(1);
}
const buf = /^https?:/.test(src) ? Buffer.from(await (await fetch(src)).arrayBuffer()) : await fs.readFile(src);
const input = await sharp(buf).rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
const meta = await sharp(input).metadata();
let cut = input;
if (!meta.hasAlpha) {
  const blob = await removeBackground(new Blob([input], { type: 'image/png' }), { model: 'medium', output: { format: 'image/png' } });
  cut = Buffer.from(await blob.arrayBuffer());
}
const { data: px, info } = await sharp(cut).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 3; i < px.length; i += 4) px[i] = px[i] < 90 ? 0 : px[i] > 200 ? 255 : px[i];
const clean = await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
await fs.mkdir('public/plants', { recursive: true });
await sharp(await sharp(clean).trim({ threshold: 1 }).toBuffer()).resize(900, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 92 }).toFile(`public/plants/${id}.webp`);
const file = 'src/data/photos.json';
const data = JSON.parse(await fs.readFile(file, 'utf8'));
data[id] = { src: `/plants/${id}.webp`, title: '', credit, license, page };
await fs.writeFile(file, JSON.stringify(data, null, 1));
console.log(`Saved public/plants/${id}.webp`);
