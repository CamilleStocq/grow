// Contact sheets of openly-licensed potted-plant photos (Openverse API, no key).
// Usage: node scripts/find-openverse.mjs <outDir> [speciesId...]
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUT = process.argv[2];
const ONLY = process.argv.slice(3);
const UA = 'VerdurePlantApp/0.1 (personal non-commercial project)';
const DEFAULT_Q = {
  'monstera-deliciosa': ['monstera pot', 'monstera deliciosa houseplant'],
  'dracaena-trifasciata': ['snake plant pot', 'sansevieria pot'],
  'epipremnum-aureum': ['pothos pot', 'golden pothos plant'],
  'ficus-lyrata': ['fiddle leaf fig pot', 'ficus lyrata'],
  'ficus-elastica': ['rubber plant pot', 'ficus elastica pot'],
  'zamioculcas-zamiifolia': ['zz plant pot', 'zamioculcas'],
  'spathiphyllum-wallisii': ['peace lily pot', 'spathiphyllum'],
  'chlorophytum-comosum': ['spider plant pot', 'chlorophytum'],
  'goeppertia-orbifolia': ['calathea orbifolia', 'calathea pot'],
  'strelitzia-nicolai': ['bird of paradise plant pot', 'strelitzia pot'],
  'pilea-peperomioides': ['pilea peperomioides', 'chinese money plant'],
  'aloe-vera': ['aloe vera pot', 'aloe plant pot'],
  'nephrolepis-exaltata': ['boston fern pot', 'nephrolepis'],
  'philodendron-hederaceum': ['heartleaf philodendron', 'philodendron pot'],
  'dypsis-lutescens': ['areca palm pot', 'dypsis lutescens'],
  'echeveria-elegans': ['echeveria pot', 'echeveria succulent'],
  'alocasia-amazonica': ['alocasia polly', 'alocasia pot'],
  'peperomia-obtusifolia': ['peperomia obtusifolia', 'peperomia pot'],
  'dracaena-marginata': ['dracaena marginata', 'dragon tree plant pot'],
  'hoya-carnosa': ['hoya carnosa', 'hoya plant pot'],
  'generic': ['potted plant white background', 'houseplant isolated'],
};
// QFILE=queries.json overrides the queries (second pass for missing species)
const Q = process.env.QFILE ? JSON.parse(await fs.readFile(process.env.QFILE, 'utf8')) : DEFAULT_Q;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, tries = 5) {
  for (let t = 0; t < tries; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (r.status === 429) { await sleep(20000 * (t + 1)); continue; }
    return r;
  }
  throw new Error('rate limited');
}
await fs.mkdir(OUT, { recursive: true });
const file = path.join(OUT, 'openverse.json');
let all = {};
try { all = JSON.parse(await fs.readFile(file, 'utf8')); } catch { /* new */ }
for (const [id, qs] of Object.entries(Q)) {
  if (ONLY.length ? !ONLY.includes(id) : all[id]) continue;
  const seen = new Set();
  const cands = [];
  for (const q of qs) {
    const r = await get(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=20&license_type=modification`);
    const j = await r.json();
    for (const x of j.results ?? []) {
      if (seen.has(x.id) || (x.width && x.width < 600)) continue;
      seen.add(x.id);
      cands.push({ id: x.id, url: x.url, thumb: x.thumbnail, title: x.title, creator: x.creator, license: `${x.license} ${x.license_version ?? ''}`.trim(), page: x.foreign_landing_url, source: x.source });
    }
    await sleep(3500);
  }
  const pick = cands.slice(0, 16);
  const tiles = [];
  for (let i = 0; i < pick.length; i++) {
    try {
      const r = await get(pick[i].thumb);
      const buf = Buffer.from(await r.arrayBuffer());
      const img = await sharp(buf).resize(260, 260, { fit: 'cover' }).toBuffer();
      const label = Buffer.from(`<svg width="260" height="260"><rect width="46" height="36" fill="#000" opacity=".75"/><text x="8" y="27" font-size="24" font-family="Arial" fill="#fff">${i + 1}</text></svg>`);
      tiles.push({ input: await sharp(img).composite([{ input: label }]).toBuffer(), left: (i % 4) * 264, top: Math.floor(i / 4) * 264 });
    } catch (e) { console.error(id, i, e.message); }
    await sleep(1200);
  }
  if (tiles.length) await sharp({ create: { width: 4 * 264, height: Math.ceil(tiles.length / 4) * 264, channels: 3, background: '#fff' } }).composite(tiles).jpeg({ quality: 72 }).toFile(path.join(OUT, `ov-${id}.jpg`));
  all[id] = pick;
  await fs.writeFile(file, JSON.stringify(all, null, 1));
  console.log(id, pick.length);
}
