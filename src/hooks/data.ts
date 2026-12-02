import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { DEFAULT_SETTINGS } from '../db/seed';
import type { CareEvent, EventType, Plant, Species, SpeciesPref } from '../types';
import { computeTasks, groupEvents, type CareContext, type Task } from '../services/care';
import { getSpeciesMedia } from '../services/media';
import { uid } from '../lib/format';

export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function useSettings() {
  return useLiveQuery(() => db.settings.get('me'), []) ?? DEFAULT_SETTINGS;
}

/** One hook that loads everything a care-aware screen needs. */
export function useGarden() {
  const now = useNow();
  const plants = useLiveQuery(() => db.plants.orderBy('createdAt').toArray(), []);
  const species = useLiveQuery(() => db.species.toArray(), []);
  const events = useLiveQuery(() => db.events.toArray(), []);
  const locations = useLiveQuery(() => db.locations.orderBy('order').toArray(), []);
  const prefs = useLiveQuery(() => db.speciesPrefs.toArray(), []);
  const settings = useSettings();

  return useMemo(() => {
    const ready = !!(plants && species && events && locations && prefs);
    const speciesById = new Map((species ?? []).map((s) => [s.id, s]));
    const locationsById = new Map((locations ?? []).map((l) => [l.id, l]));
    const prefsById = new Map((prefs ?? []).map((p) => [p.speciesId, p]));
    const eventsByPlant = groupEvents(events ?? []);
    const ctx: CareContext = { speciesById, locationsById, eventsByPlant, settings, now };
    const tasks = computeTasks(plants ?? [], ctx);
    const tasksByPlant = new Map<string, Task[]>();
    for (const t of tasks) {
      const l = tasksByPlant.get(t.plant.id);
      if (l) l.push(t);
      else tasksByPlant.set(t.plant.id, [t]);
    }
    return {
      ready,
      now,
      plants: plants ?? [],
      species: species ?? [],
      events: events ?? [],
      locations: locations ?? [],
      settings,
      speciesById,
      locationsById,
      prefsById,
      eventsByPlant,
      ctx,
      tasks,
      tasksByPlant,
    };
  }, [plants, species, events, locations, prefs, settings, now]);
}
export type Garden = ReturnType<typeof useGarden>;

export function speciesOf(g: { speciesById: Map<string, Species> }, p: Plant) {
  return p.speciesId ? g.speciesById.get(p.speciesId) ?? null : null;
}

/* ---------------- photos ---------------- */

const urlCache = new Map<string, string>();
export function usePhotoUrl(photoId: string | null | undefined) {
  const photo = useLiveQuery(() => (photoId ? db.photos.get(photoId) : undefined), [photoId]);
  return useMemo(() => {
    if (!photoId || !photo) return null;
    let u = urlCache.get(photoId);
    if (!u) {
      u = URL.createObjectURL(photo.blob);
      urlCache.set(photoId, u);
    }
    return u;
  }, [photoId, photo]);
}

export function usePhotoUrls(ids: string[]) {
  const photos = useLiveQuery(() => db.photos.bulkGet(ids), [ids.join(',')]);
  return useMemo(
    () =>
      (photos ?? []).filter(Boolean).map((p) => {
        let u = urlCache.get(p!.id);
        if (!u) {
          u = URL.createObjectURL(p!.blob);
          urlCache.set(p!.id, u);
        }
        return { id: p!.id, url: u };
      }),
    [photos],
  );
}

/* ---------------- remote species photos ---------------- */

export function useSpeciesMedia(sp: Species | null | undefined, enabled: boolean) {
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'done'; images: { url: string; credit: string; page: string }[]; extract: string | null }>({ status: 'idle', images: [], extract: null });
  const id = sp?.id;
  useEffect(() => {
    let alive = true;
    if (!sp || !enabled) {
      setState({ status: 'done', images: [], extract: null });
      return;
    }
    setState((s) => ({ ...s, status: 'loading' }));
    getSpeciesMedia(sp)
      .then((m) => alive && setState({ status: 'done', images: m?.images ?? [], extract: m?.extract ?? null }))
      .catch(() => alive && setState({ status: 'done', images: [], extract: null }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, enabled]);
  return state;
}

/* ---------------- session-persistent UI state ---------------- */

export function useSessionState<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem('vd:' + key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem('vd:' + key, JSON.stringify(v));
    } catch {
      /* ignore */
    }
  }, [key, v]);
  return [v, setV] as const;
}

/* ---------------- actions ---------------- */

export async function logCare(plantId: string, type: EventType, extra: Partial<CareEvent> = {}) {
  const ev: CareEvent = { id: uid(), plantId, type, date: new Date().toISOString(), ...extra };
  await db.events.add(ev);
  return ev;
}

export async function deleteEvent(id: string) {
  await db.events.delete(id);
}

export async function togglePlantFavorite(p: Plant) {
  await db.plants.update(p.id, { favorite: !p.favorite, updatedAt: new Date().toISOString() });
}

export async function deletePlant(p: Plant) {
  await db.transaction('rw', db.plants, db.events, db.photos, db.reminders, async () => {
    await db.events.where('plantId').equals(p.id).delete();
    await db.reminders.where('plantId').equals(p.id).delete();
    await db.photos.bulkDelete(p.photoIds);
    await db.plants.delete(p.id);
  });
}

export async function toggleSpeciesPref(speciesId: string, field: 'favorite' | 'wishlist', value?: boolean) {
  const cur: SpeciesPref = (await db.speciesPrefs.get(speciesId)) ?? { speciesId, favorite: false, wishlist: false, updatedAt: '' };
  const next = { ...cur, [field]: value ?? !cur[field], updatedAt: new Date().toISOString() };
  await db.speciesPrefs.put(next);
  return next[field];
}

/** Tracks a CSS media query. */
export function useMedia(query: string) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}
