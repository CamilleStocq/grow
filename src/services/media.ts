import { db } from '../db/db';
import type { MediaCache, Species } from '../types';

/* ------------------------------------------------------------------
 * Species photographs from Wikipedia / Wikimedia Commons (no key).
 * Results are cached in IndexedDB for 30 days and requests are
 * serialised to stay well within Wikimedia's rate limits.
 * If anything fails, the UI falls back to the plant illustration.
 * ------------------------------------------------------------------ */

const TTL = 30 * 86_400_000;
const inflight = new Map<string, Promise<MediaCache | null>>();
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.then(
    () => new Promise((r) => setTimeout(r, 120)),
    () => new Promise((r) => setTimeout(r, 120)),
  );
  return run;
}

interface MediaItem {
  title?: string;
  type?: string;
  srcset?: { src: string; scale: string }[];
  original?: { source: string };
}

const BAD = /(map|distribution|range|logo|icon|\.svg|diagram|chart|illustration|drawing|herbarium|stamp)/i;

async function fetchWiki(title: string): Promise<MediaCache | null> {
  const base = 'https://en.wikipedia.org/api/rest_v1/page';
  const [sumRes, listRes] = await Promise.all([
    fetch(`${base}/summary/${encodeURIComponent(title)}`),
    fetch(`${base}/media-list/${encodeURIComponent(title)}`),
  ]);
  if (!sumRes.ok) return null;
  const sum = (await sumRes.json()) as {
    type?: string;
    extract?: string;
    originalimage?: { source: string; width?: number };
    thumbnail?: { source: string };
    content_urls?: { desktop?: { page?: string } };
  };
  if (sum.type === 'disambiguation') return null;
  const images: MediaCache['images'] = [];
  const seen = new Set<string>();
  const push = (url: string, page: string) => {
    const k = url.replace(/\/\d+px-/, '/');
    if (seen.has(k)) return;
    seen.add(k);
    images.push({ url, credit: 'Wikimedia Commons', page });
  };
  // Wikimedia only serves standard thumbnail widths (…, 500, 960, 1280…)
  const lead = sum.originalimage && (sum.originalimage.width ?? 0) <= 1280
    ? sum.originalimage.source
    : sum.thumbnail?.source?.replace(/\/\d+px-/, '/960px-') ?? sum.originalimage?.source;
  if (lead) push(lead, sum.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${title}`);
  if (listRes.ok) {
    const list = (await listRes.json()) as { items?: MediaItem[] };
    for (const it of list.items ?? []) {
      if (it.type !== 'image' || !it.title || BAD.test(it.title)) continue;
      const best = it.srcset?.[it.srcset.length - 1]?.src;
      if (!best) continue;
      const url = best.startsWith('//') ? 'https:' + best : best;
      push(url, `https://commons.wikimedia.org/wiki/${encodeURIComponent(it.title)}`);
      if (images.length >= 6) break;
    }
  }
  if (!images.length) return null;
  return { key: '', images, extract: sum.extract ?? null, fetchedAt: new Date().toISOString() };
}

export async function getSpeciesMedia(sp: Species): Promise<MediaCache | null> {
  if (sp.imageUrl) {
    return { key: sp.id, images: [{ url: sp.imageUrl, credit: 'Perenual', page: 'https://perenual.com' }], extract: null, fetchedAt: '' };
  }
  const titles = sp.wikiTitles ?? [];
  if (!titles.length) return null;
  const key = `wiki2:${sp.id}`;
  const cached = await db.media.get(key);
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < TTL) return cached.images.length ? cached : null;
  if (inflight.has(key)) return inflight.get(key)!;
  const p = enqueue(async () => {
    for (const t of titles) {
      try {
        const r = await fetchWiki(t);
        if (r) {
          const entry = { ...r, key };
          await db.media.put(entry);
          return entry;
        }
      } catch {
        return cached ?? null; // offline: keep stale cache if any
      }
    }
    await db.media.put({ key, images: [], extract: null, fetchedAt: new Date().toISOString() });
    return null;
  }).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
