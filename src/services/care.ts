import type { CareEvent, CareType, EventType, Location, Plant, Settings, Species } from '../types';
import { CARE_META, CARE_TYPES } from '../lib/careMeta';
import { addDays, diffDays, startOfDay } from '../lib/format';

/* ------------------------------------------------------------------
 * Care engine
 * Intervals are *indicative*. Watering never means "water every N
 * days": the app schedules a soil CHECK, adjusted for season, light,
 * home temperature and humidity, and lets the user postpone it when
 * the substrate is still moist.
 * ------------------------------------------------------------------ */

export interface CareContext {
  speciesById: Map<string, Species>;
  locationsById: Map<string, Location>;
  eventsByPlant: Map<string, Map<EventType, CareEvent[]>>;
  settings: Settings;
  now: Date;
}

export interface Factor {
  label: string;
  factor: number;
}

export interface Plan {
  type: CareType;
  interval: number;
  last: Date | null;
  due: Date;
  paused: boolean;
  note?: string;
  factors?: Factor[];
  generic?: boolean;
}

export type Bucket = 'overdue' | 'today' | 'week' | 'later';

export interface Task {
  id: string;
  plant: Plant;
  type: CareType;
  due: Date;
  bucket: Bucket;
  plan: Plan;
}

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

/** Month (1-12) expressed in northern-hemisphere terms. */
export function northMonth(d: Date, hemi: Settings['hemisphere']) {
  const m = d.getMonth();
  return hemi === 'north' ? m + 1 : ((m + 6) % 12) + 1;
}
export function seasonOf(d: Date, hemi: Settings['hemisphere']): Season {
  const m = northMonth(d, hemi);
  if (m === 12 || m <= 2) return 'winter';
  if (m <= 5) return 'spring';
  if (m <= 8) return 'summer';
  return 'autumn';
}
export const SEASON_LABEL: Record<Season, string> = {
  winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn',
};

export function groupEvents(events: CareEvent[]) {
  const map = new Map<string, Map<EventType, CareEvent[]>>();
  const sorted = [...events].sort((a, b) => b.date.localeCompare(a.date));
  for (const e of sorted) {
    let m = map.get(e.plantId);
    if (!m) map.set(e.plantId, (m = new Map()));
    const list = m.get(e.type);
    if (list) list.push(e);
    else m.set(e.type, [e]);
  }
  return map;
}

export function defaultCareEnabled(sp: Species | null): Partial<Record<CareType, boolean>> {
  return {
    water: true,
    fertilize: true,
    clean: true,
    rotate: true,
    pests: true,
    repot: true,
    mist: sp?.care.misting === true,
    prune: sp?.care.pruneEveryDays != null,
    stake: !!sp?.development.support && !/^no\b/i.test(sp.development.support),
    humidity: sp?.humidity.level === 'high',
    roots: false,
  };
}

function lastOf(ctx: CareContext, plantId: string, type: EventType): Date | null {
  const e = ctx.eventsByPlant.get(plantId)?.get(type)?.[0];
  return e ? new Date(e.date) : null;
}

export function waterPlan(plant: Plant, ctx: CareContext): Plan {
  const sp = plant.speciesId ? ctx.speciesById.get(plant.speciesId) ?? null : null;
  const range = sp?.care.water.intervalDays ?? null;
  const custom = plant.customIntervals.water;
  const factors: Factor[] = [];
  let base: number;
  let generic = false;
  if (custom) {
    base = custom;
    factors.push({ label: 'Your custom interval', factor: 1 });
  } else if (range) {
    base = (range[0] + range[1]) / 2;
  } else {
    base = 7;
    generic = true;
  }
  if (!custom) {
    const season = seasonOf(ctx.now, ctx.settings.hemisphere);
    const sf =
      season === 'winter' ? sp?.care.water.winterFactor ?? 1.5
        : season === 'autumn' ? 1.2
          : season === 'summer' ? 0.85
            : 1;
    if (sf !== 1) factors.push({ label: `${SEASON_LABEL[season]} pace`, factor: sf });
    const loc = plant.locationId ? ctx.locationsById.get(plant.locationId) : undefined;
    if (loc) {
      const lf = { low: 1.25, medium: 1.1, 'bright-indirect': 1, 'bright-direct': 0.9 }[loc.light];
      if (lf !== 1) factors.push({ label: `${loc.name}: ${loc.light === 'bright-direct' ? 'sunny spot' : loc.light === 'low' ? 'low light' : 'medium light'}`, factor: lf });
    }
    const t = ctx.settings.homeTempC;
    if (t < 18) factors.push({ label: `Cool home (${t} °C)`, factor: 1.15 });
    else if (t > 24) factors.push({ label: `Warm home (${t} °C)`, factor: 0.9 });
    if (ctx.settings.humidity === 'low') factors.push({ label: 'Dry indoor air', factor: 0.95 });
    if (ctx.settings.humidity === 'high') factors.push({ label: 'Humid indoor air', factor: 1.08 });
  }
  const interval = Math.max(2, Math.min(60, Math.round(factors.reduce((a, f) => a * f.factor, base))));
  const last = lastOf(ctx, plant.id, 'water');
  const check = lastOf(ctx, plant.id, 'soilcheck');
  let due: Date;
  if (check && (!last || check > last)) due = addDays(startOfDay(check), Math.max(1, Math.round(interval / 4)));
  else if (last) due = addDays(startOfDay(last), interval);
  else due = startOfDay(ctx.now);
  return { type: 'water', interval, last, due, paused: false, factors, generic };
}

export function fertilizerPlan(plant: Plant, ctx: CareContext): Plan {
  const sp = plant.speciesId ? ctx.speciesById.get(plant.speciesId) ?? null : null;
  const f = sp?.care.fertilizer;
  const months = f?.months ?? [3, 4, 5, 6, 7, 8, 9];
  const interval = plant.customIntervals.fertilize ?? f?.everyDays ?? 30;
  const generic = !f?.everyDays;
  const last = lastOf(ctx, plant.id, 'fertilize');
  const today = startOfDay(ctx.now);
  const inSeason = months.includes(northMonth(today, ctx.settings.hemisphere));
  if (!inSeason) {
    // next first day of a feeding month
    let d = new Date(today.getFullYear(), today.getMonth(), 1);
    for (let i = 0; i < 13; i++) {
      d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      if (months.includes(northMonth(d, ctx.settings.hemisphere))) break;
    }
    return { type: 'fertilize', interval, last, due: d, paused: true, note: 'Resting season — no feeding', generic };
  }
  const base = last ?? new Date(plant.createdAt);
  return { type: 'fertilize', interval, last, due: addDays(startOfDay(base), interval), paused: false, generic };
}

export function genericPlan(plant: Plant, type: CareType, ctx: CareContext): Plan {
  const sp = plant.speciesId ? ctx.speciesById.get(plant.speciesId) ?? null : null;
  let speciesEvery: number | null = null;
  if (type === 'repot' && sp?.care.repotEveryMonths) speciesEvery = Math.round(sp.care.repotEveryMonths * 30.4);
  if (type === 'prune' && sp?.care.pruneEveryDays) speciesEvery = sp.care.pruneEveryDays;
  const interval = plant.customIntervals[type] ?? speciesEvery ?? CARE_META[type].defaultEvery ?? 30;
  const last = lastOf(ctx, plant.id, type);
  const base = last ?? new Date(type === 'repot' ? plant.acquiredAt : plant.createdAt);
  let due = addDays(startOfDay(base), interval);
  // Repotting & pruning are best done at the start of the growing season
  let note: string | undefined;
  if (type === 'repot' || type === 'prune') {
    const s = seasonOf(due, ctx.settings.hemisphere);
    if (s === 'winter' || s === 'autumn') note = 'Best done in spring';
  }
  // Never done yet: schedule the first occurrence soon, spread over the coming days
  if (due < startOfDay(ctx.now) && !last && type !== 'repot') due = addDays(startOfDay(ctx.now), stagger(plant.id + type, Math.min(7, interval)));
  return { type, interval, last, due, paused: false, note, generic: speciesEvery == null && !plant.customIntervals[type] };
}

function stagger(key: string, max: number) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(h) % Math.max(1, max);
}

export function planFor(plant: Plant, type: CareType, ctx: CareContext): Plan {
  if (type === 'water') return waterPlan(plant, ctx);
  if (type === 'fertilize') return fertilizerPlan(plant, ctx);
  return genericPlan(plant, type, ctx);
}

export function plansFor(plant: Plant, ctx: CareContext): Plan[] {
  return CARE_TYPES.filter((t) => plant.careEnabled[t]).map((t) => planFor(plant, t, ctx));
}

export function bucketOf(due: Date, now: Date): Bucket {
  const d = diffDays(due, now);
  if (d < 0) return 'overdue';
  if (d === 0) return 'today';
  if (d <= 7) return 'week';
  return 'later';
}

export function computeTasks(plants: Plant[], ctx: CareContext): Task[] {
  const tasks: Task[] = [];
  for (const p of plants) {
    for (const plan of plansFor(p, ctx)) {
      if (plan.paused) continue;
      tasks.push({ id: `${p.id}:${plan.type}`, plant: p, type: plan.type, due: plan.due, bucket: bucketOf(plan.due, ctx.now), plan });
    }
  }
  return tasks.sort((a, b) => a.due.getTime() - b.due.getTime() || (a.type === 'water' ? -1 : 1));
}

/** Projected occurrences between two dates (for the calendar). */
export function project(plan: Plan, from: Date, to: Date, now: Date): Date[] {
  const out: Date[] = [];
  if (plan.paused) {
    if (plan.due >= from && plan.due <= to) out.push(plan.due);
    return out;
  }
  let d = plan.due < startOfDay(now) ? startOfDay(now) : plan.due;
  let guard = 0;
  while (d <= to && guard++ < 400) {
    if (d >= from) out.push(d);
    d = addDays(d, plan.interval);
  }
  return out;
}

export type PlantTone = 'good' | 'check' | 'attention';
export function plantStatus(tasks: Task[]): { tone: PlantTone; label: string } {
  const overdue = tasks.filter((t) => t.bucket === 'overdue');
  if (overdue.some((t) => t.type === 'water' && diffDays(new Date(), t.due) >= 2)) return { tone: 'attention', label: 'Thirsty?' };
  if (overdue.length) return { tone: 'attention', label: 'Needs care' };
  if (tasks.some((t) => t.bucket === 'today')) return { tone: 'check', label: 'Check today' };
  return { tone: 'good', label: 'Thriving' };
}
