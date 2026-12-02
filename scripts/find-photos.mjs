// Searches Wikimedia Commons for potted-plant photos of each species and
// builds numbered contact sheets so the best candidate can be chosen.
// Usage: node scripts/find-photos.mjs <outDir>
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUT = process.argv[2];
const UA = 'VerdurePlantApp/0.1 (personal non-commercial project)';
const SPECIES = {
  'monstera-deliciosa': ['Monstera deliciosa pot', 'Monstera deliciosa houseplant'],
  'dracaena-trifasciata': ['Sansevieria trifasciata pot', 'Dracaena trifasciata pot'],
  'epipremnum-aureum': ['Epipremnum aureum pot', 'Golden pothos houseplant'],
  'ficus-lyrata': ['Ficus lyrata pot', 'Ficus lyrata houseplant'],
  'ficus-elastica': ['Ficus elastica pot', 'Ficus elastica houseplant'],
  'zamioculcas-zamiifolia': ['Zamioculcas zamiifolia pot', 'Zamioculcas houseplant'],
  'spathiphyllum-wallisii': ['Spathiphyllum pot', 'Spathiphyllum houseplant'],
  'chlorophytum-comosum': ['Chlorophytum comosum pot', 'Chlorophytum comosum houseplant'],
  'goeppertia-orbifolia': ['Calathea orbifolia', 'Goeppertia orbifolia'],
  'strelitzia-nicolai': ['Strelitzia nicolai pot', 'Strelitzia pot houseplant'],
  'pilea-peperomioides': ['Pilea peperomioides pot', 'Pilea peperomioides'],
  'aloe-vera': ['Aloe vera pot', 'Aloe vera potted'],
  'nephrolepis-exaltata': ['Nephrolepis exaltata pot', 'Boston fern pot'],
  'philodendron-hederaceum': ['Philodendron hederaceum pot', 'Philodendron scandens pot'],
  'dypsis-lutescens': ['Dypsis lutescens pot', 'Areca palm pot'],
  'echeveria-elegans': ['Echeveria elegans pot', 'Echeveria pot'],
  'alocasia-amazonica': ['Alocasia amazonica pot', 'Alocasia Polly'],
  'peperomia-obtusifolia': ['Peperomia obtusifolia pot', 'Peperomia obtusifolia'],
  'dracaena-marginata': ['Dracaena marginata pot', 'Dracaena marginata houseplant'],
  'hoya-carnosa': ['Hoya carnosa pot', 'Hoya carnosa houseplant'],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function search(q) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrsearch: `${q} filetype:bitmap`, gsrlimit: '10', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '500' }).forEach(([k, v]) => u.searchParams.set(k, v));
  let r;
  for (let t = 0; t < 6; t++) {
    r = await fetch(u, { headers: { 'User-Agent': UA } });
    if (r.status !== 429) break;
    await sleep(15000 * (t + 1));
  }
  if (!r.ok) throw new Error(`search ${r.status}`);
  const j = await r.json();
  return Object.values(j.query?.pages ?? {}).sort((a, b) => a.index - b.index);
}

await fs.mkdir(OUT, { recursive: true });
let all = {};
try { all = JSON.parse(await fs.readFile(path.join(OUT, 'candidates.json'), 'utf8')); } catch {}
for (const [id, queries] of Object.entries(SPECIES)) {
  if (all[id]?.length >= 3 && !process.env.FORCE) continue;
  const seen = new Set();
  const cands = [];
  for (const q of queries) {
    for (const p of await search(q)) {
      const ii = p.imageinfo?.[0];
      if (!ii || seen.has(p.title) || !/jpeg|png/.test(ii.mime) || ii.width < 700 || ii.height < 700) continue;
      seen.add(p.title);
      const m = ii.extmetadata ?? {};
      cands.push({ title: p.title, thumb: ii.thumburl, page: ii.descriptionurl, w: ii.width, h: ii.height,
        license: m.LicenseShortName?.value ?? '', artist: (m.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim() });
    }
    await sleep(2500);
  }
  const pick = cands.slice(0, 12);
  const tiles = [];
  for (let i = 0; i < pick.length; i++) {
    try {
      const r = await fetch(pick[i].thumb, { headers: { 'User-Agent': UA } });
      const buf = Buffer.from(await r.arrayBuffer());
      const img = await sharp(buf).resize(300, 300, { fit: 'cover' }).toBuffer();
      const label = Buffer.from(`<svg width="300" height="300"><rect x="0" y="0" width="52" height="40" fill="#000" opacity=".7"/><text x="10" y="30" font-size="28" font-family="Arial" fill="#fff">${i + 1}</text></svg>`);
      tiles.push({ input: await sharp(img).composite([{ input: label }]).toBuffer(), left: (i % 4) * 305, top: Math.floor(i / 4) * 305 });
    } catch (e) { console.error(id, i, e.message); }
    await sleep(900);
  }
  if (tiles.length) {
    await sharp({ create: { width: 4 * 305, height: Math.ceil(tiles.length / 4) * 305, channels: 3, background: '#ffffff' } })
      .composite(tiles).jpeg({ quality: 70 }).toFile(path.join(OUT, `${id}.jpg`));
  }
  all[id] = pick;
  console.log(id, pick.length);
  await fs.writeFile(path.join(OUT, 'candidates.json'), JSON.stringify(all, null, 1));
}
await fs.writeFile(path.join(OUT, 'candidates.json'), JSON.stringify(all, null, 1));
