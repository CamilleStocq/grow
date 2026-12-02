// Downloads the chosen photos, removes their background, trims them and
// writes transparent WebP cut-outs to public/plants + src/data/photos.ts.
// Usage: node scripts/make-cutouts.mjs <candDir> picks.json
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
// Use the sharp bundled with background-removal-node: loading two libvips versions crashes.
const sharp = createRequire(import.meta.url)('../node_modules/@imgly/background-removal-node/node_modules/sharp');
import { removeBackground } from '@imgly/background-removal-node';

const [candDir, picksFile] = process.argv.slice(2);
const UA = 'VerdurePlantApp/0.1 (personal non-commercial project)';
const cands = JSON.parse(await fs.readFile(path.join(candDir, 'openverse.json'), 'utf8'));
const picks = JSON.parse(await fs.readFile(picksFile, 'utf8'));
const outDir = 'public/plants';
await fs.mkdir(outDir, { recursive: true });
const dataFile = 'src/data/photos.json';
let data = {};
try { data = JSON.parse(await fs.readFile(dataFile, 'utf8')); } catch { /* new */ }

for (const [id, spec] of Object.entries(picks)) {
  // spec: candidate number, or { n, crop: [left, top, width, height] as fractions, from: otherSpeciesKey }
  const pick = typeof spec === 'number' ? spec : spec.n;
  const crop = typeof spec === 'object' ? spec.crop : null;
  const c = cands[(typeof spec === 'object' && spec.from) || id]?.[pick - 1];
  if (!c) { console.error('no candidate', id, pick); continue; }
  try {
    let buf;
    for (const u of [c.url, c.thumb]) {
      const r = await fetch(u, { headers: { 'User-Agent': UA } });
      if (r.ok) { buf = Buffer.from(await r.arrayBuffer()); break; }
    }
    if (!buf) throw new Error('download failed');
    let img = sharp(await sharp(buf).rotate().toBuffer());
    if (crop) {
      const m = await img.metadata();
      img = img.extract({ left: Math.round(crop[0] * m.width), top: Math.round(crop[1] * m.height), width: Math.round(crop[2] * m.width), height: Math.round(crop[3] * m.height) });
    }
    const input = await img.resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
    const blob = await removeBackground(new Blob([input], { type: 'image/png' }), { model: 'medium', output: { format: 'image/png' } });
    const cut = Buffer.from(await blob.arrayBuffer());
    // remove faint, semi-transparent ghosts left by the model
    const { data: px, info } = await sharp(cut).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 3; i < px.length; i += 4) px[i] = px[i] < 90 ? 0 : px[i] > 200 ? 255 : px[i];
    const clean = await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
    const trimmed = await sharp(clean).trim({ threshold: 1 }).toBuffer();
    await sharp(trimmed).resize(900, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 92 }).toFile(path.join(outDir, `${id}.webp`));
    data[id] = { src: `/plants/${id}.webp`, title: c.title ?? '', credit: c.creator ?? 'Unknown author', license: (c.license ?? '').toUpperCase(), page: c.page ?? '' };
    await fs.writeFile(dataFile, JSON.stringify(data, null, 1));
    console.log('ok', id);
  } catch (e) {
    console.error('fail', id, e.message);
  }
}
