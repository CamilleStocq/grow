import { db } from '../db/db';
import type { LightLevel, Species } from '../types';

/* ------------------------------------------------------------------
 * Botanical data providers
 *
 * The app always works with the bundled, curated reference (local).
 * When a Perenual API key is configured (Profile → Botanical data, or
 * VITE_PERENUAL_KEY in .env.local), species search is extended with
 * the Perenual database (https://perenual.com/docs/api). Imported
 * species are stored in the local `species` table, so they keep
 * working offline. Fields the API does not provide stay `null` and
 * are displayed as "Unknown".
 * ------------------------------------------------------------------ */

export interface SpeciesHit {
  id: string; // local id or "perenual:<id>"
  commonName: string;
  scientificName: string;
  source: 'local' | 'perenual';
  imageUrl?: string | null;
  species?: Species;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export async function searchLocal(q: string, limit = 8): Promise<SpeciesHit[]> {
  const all = await db.species.toArray();
  const n = norm(q.trim());
  const scored = all
    .map((s) => {
      const hay = [s.commonName, s.scientificName, ...s.otherNames].map(norm);
      let score = 0;
      for (const h of hay) {
        if (h === n) score = Math.max(score, 100);
        else if (h.startsWith(n)) score = Math.max(score, 60);
        else if (h.includes(n)) score = Math.max(score, 30);
      }
      return { s, score: n ? score : 1 };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.s.commonName.localeCompare(b.s.commonName))
    .slice(0, limit);
  return scored.map(({ s }) => ({ id: s.id, commonName: s.commonName, scientificName: s.scientificName, source: s.source, species: s }));
}

export function perenualKey(settingsKey?: string) {
  return (settingsKey || (import.meta.env.VITE_PERENUAL_KEY as string | undefined) || '').trim();
}

interface PerenualListItem {
  id: number;
  common_name?: string;
  scientific_name?: string[] | string;
  default_image?: { regular_url?: string; medium_url?: string; original_url?: string } | null;
}

export async function searchPerenual(q: string, key: string): Promise<SpeciesHit[]> {
  if (!key || q.trim().length < 3) return [];
  const url = `https://perenual.com/api/v2/species-list?key=${encodeURIComponent(key)}&q=${encodeURIComponent(q.trim())}&indoor=1`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Perenual error ${res.status}`);
  const json = (await res.json()) as { data?: PerenualListItem[] };
  return (json.data ?? []).slice(0, 8).map((d) => ({
    id: `perenual:${d.id}`,
    commonName: d.common_name ? capitalise(d.common_name) : 'Unnamed species',
    scientificName: Array.isArray(d.scientific_name) ? d.scientific_name[0] ?? '' : d.scientific_name ?? '',
    source: 'perenual' as const,
    imageUrl: d.default_image?.regular_url ?? d.default_image?.medium_url ?? null,
  }));
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Fetches full details, maps them onto our schema and stores them locally. */
export async function importPerenual(externalId: string, key: string): Promise<Species> {
  const id = `perenual-${externalId}`;
  const existing = await db.species.get(id);
  if (existing) return existing;
  const res = await fetch(`https://perenual.com/api/v2/species/details/${externalId}?key=${encodeURIComponent(key)}`);
  if (!res.ok) throw new Error(`Perenual error ${res.status}`);
  // The API shape is loosely typed: read defensively.
  const d = (await res.json()) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') as string[] : []);
  const sunlight = arr(d.sunlight).map((s) => s.toLowerCase());
  const light: LightLevel | null = sunlight.some((s) => s.includes('full sun'))
    ? 'bright-direct'
    : sunlight.some((s) => s.includes('part'))
      ? 'bright-indirect'
      : sunlight.some((s) => s.includes('shade'))
        ? 'medium'
        : null;
  const watering = str(d.watering)?.toLowerCase();
  const interval: [number, number] | null =
    watering === 'frequent' ? [3, 6] : watering === 'average' ? [7, 10] : watering === 'minimum' ? [14, 21] : null;
  const care = str(d.care_level)?.toLowerCase();
  const poison = d.poisonous_to_pets;
  const img = d.default_image as { regular_url?: string; original_url?: string } | null | undefined;
  const sci = arr(d.scientific_name)[0] ?? str(d.scientific_name) ?? '';
  const sp: Species = {
    id,
    source: 'perenual',
    externalId,
    commonName: capitalise(str(d.common_name) ?? sci ?? 'Unnamed species'),
    otherNames: arr(d.other_name),
    scientificName: sci,
    family: str(d.family),
    origin: arr(d.origin).join(', ') || null,
    plantType: str(d.type),
    categories: [d.indoor ? 'foliage' : '', d.flowers ? 'flowering' : ''].filter(Boolean),
    sizeClass: null,
    adultSize: null,
    maxSize: null,
    growthRate: (['slow', 'moderate', 'fast'] as const).find((g) => str(d.growth_rate)?.toLowerCase().includes(g)) ?? null,
    lifespan: str(d.cycle),
    light: { ideal: sunlight.length ? arr(d.sunlight).join(', ') : null, level: light, minLevel: null, directSun: null },
    temperature: { minC: null, idealMinC: null, idealMaxC: null },
    humidity: { level: null, text: null },
    draughts: null,
    development: { roots: null, support: null, growthPeriod: null, biggerLeaves: null, denser: null },
    toxicity: {
      pets: poison === 1 || poison === true ? 'toxic' : poison === 0 || poison === false ? 'non-toxic' : null,
      text: null,
    },
    difficulty: care === 'low' ? 'easy' : care === 'medium' || care === 'moderate' ? 'moderate' : care === 'high' ? 'demanding' : null,
    pests: arr(d.pest_susceptibility).length ? arr(d.pest_susceptibility) : null,
    signs: { underwater: null, overwater: null },
    problems: null,
    proTips: null,
    description: str(d.description),
    care: {
      water: { intervalDays: interval, checkHint: null, method: null, amount: null, winterFactor: null },
      fertilizer: { type: null, dosage: null, everyDays: null, months: null },
      misting: null,
      repotEveryMonths: null,
      pruneEveryDays: null,
    },
    art: 'generic',
    imageUrl: img?.regular_url ?? img?.original_url ?? null,
  };
  await db.species.put(sp);
  return sp;
}
