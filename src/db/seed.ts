import { db } from './db';
import { LOCAL_SPECIES } from '../data/species';
import type { CareEvent, Location, Plant, PotColor, Settings } from '../types';
import { addDays, isoDate, uid } from '../lib/format';
import { defaultCareEnabled, groupEvents, waterPlan } from '../services/care';

export const DEFAULT_SETTINGS: Settings = {
  id: 'me',
  name: '',
  hemisphere: 'north',
  homeTempC: 20,
  humidity: 'medium',
  experience: 'intermediate',
  space: 'medium',
  hasPets: false,
  units: { temp: 'C', length: 'cm' },
  notifications: { enabled: false, digest: true, digestTime: '09:00' },
  onlinePhotos: true,
  onboarded: false,
  autoCutout: true,
  perenualKey: '',
};

const DEFAULT_LOCATIONS: Omit<Location, 'id'>[] = [
  { name: 'Living room', light: 'bright-indirect', order: 0 },
  { name: 'Bedroom', light: 'medium', order: 1 },
  { name: 'Kitchen', light: 'bright-direct', order: 2 },
  { name: 'Bathroom', light: 'medium', order: 3 },
  { name: 'Office', light: 'bright-indirect', order: 4 },
];

/** Runs at start-up: refreshes the bundled reference and creates defaults. */
export async function ensureSeed() {
  await db.transaction('rw', db.species, db.settings, db.locations, async () => {
    await db.species.bulkPut(LOCAL_SPECIES);
    const s = await db.settings.get('me');
    if (!s) await db.settings.put(DEFAULT_SETTINGS);
    else await db.settings.put({ ...DEFAULT_SETTINGS, ...s, units: { ...DEFAULT_SETTINGS.units, ...s.units }, notifications: { ...DEFAULT_SETTINGS.notifications, ...s.notifications } });
    if ((await db.locations.count()) === 0) {
      await db.locations.bulkAdd(DEFAULT_LOCATIONS.map((l) => ({ ...l, id: uid() })));
    }
  });
}

/** Optional starter collection, offered from the empty state. */
export async function addSampleCollection() {
  const settings = (await db.settings.get('me')) ?? DEFAULT_SETTINGS;
  const locations = await db.locations.orderBy('order').toArray();
  const loc = (name: string) => locations.find((l) => l.name === name)?.id ?? locations[0]?.id ?? null;
  const now = new Date();
  const samples: [string, string, string, PotColor, number, number, number][] = [
    // speciesId, name, location, pot, months owned, height cm, water offset (days overdue)
    ['monstera-deliciosa', 'Monstera', 'Living room', 'cream', 14, 95, 1],
    ['dracaena-trifasciata', 'Snake plant', 'Bedroom', 'charcoal', 26, 70, -9],
    ['epipremnum-aureum', 'Golden pothos', 'Kitchen', 'sage', 8, 60, 0],
    ['ficus-lyrata', 'Fiddle-leaf fig', 'Living room', 'stone', 20, 140, -3],
    ['alocasia-amazonica', 'Alocasia', 'Bathroom', 'terracotta', 5, 45, 0],
    ['pilea-peperomioides', 'Pilea', 'Office', 'terracotta', 3, 22, -2],
    ['spathiphyllum-wallisii', 'Peace lily', 'Bedroom', 'cream', 11, 50, 2],
  ];
  const speciesById = new Map(LOCAL_SPECIES.map((s) => [s.id, s]));
  const locationsById = new Map(locations.map((l) => [l.id, l]));
  const plants: Plant[] = [];
  const events: CareEvent[] = [];
  for (const [speciesId, name, where, pot, months, height, offset] of samples) {
    const sp = speciesById.get(speciesId)!;
    const acquired = addDays(now, -Math.round(months * 30.4));
    const plant: Plant = {
      id: uid(),
      name,
      speciesId,
      customSpecies: '',
      photoIds: [],
      acquiredAt: isoDate(acquired),
      locationId: loc(where),
      heightCm: height,
      potCm: null,
      notes: '',
      favorite: name === 'Monstera' || name === 'Alocasia',
      art: sp.art,
      pot,
      careEnabled: defaultCareEnabled(sp),
      customIntervals: {},
      createdAt: addDays(now, -40).toISOString(),
      updatedAt: now.toISOString(),
    };
    plants.push(plant);
    const ctx = { speciesById, locationsById, eventsByPlant: groupEvents([]), settings, now };
    const interval = waterPlan(plant, ctx).interval;
    const at = (d: Date, h = 9) => {
      const x = new Date(d);
      x.setHours(h, 15, 0, 0);
      return x.toISOString();
    };
    const lastWater = addDays(now, -(interval + offset));
    events.push({ id: uid(), plantId: plant.id, type: 'water', date: at(lastWater) });
    events.push({ id: uid(), plantId: plant.id, type: 'water', date: at(addDays(lastWater, -interval)) });
    events.push({ id: uid(), plantId: plant.id, type: 'fertilize', date: at(addDays(now, -75)) });
    events.push({ id: uid(), plantId: plant.id, type: 'clean', date: at(addDays(now, -(6 + Math.abs(offset) * 2)), 18) });
    events.push({ id: uid(), plantId: plant.id, type: 'rotate', date: at(addDays(now, -(4 + ((offset + 9) % 6))), 18) });
    events.push({ id: uid(), plantId: plant.id, type: 'pests', date: at(addDays(now, -(3 + (name.length % 9))), 18) });
    // growth journal: one entry a month for 4 months
    for (let m = 4; m >= 1; m--) {
      events.push({
        id: uid(),
        plantId: plant.id,
        type: 'growth',
        date: at(addDays(now, -m * 30 + 3), 19),
        heightCm: Math.max(5, height - m * Math.ceil(height / 40)),
        newLeaves: (m + name.length) % 3,
      });
    }
  }
  await db.transaction('rw', db.plants, db.events, async () => {
    await db.plants.bulkAdd(plants);
    await db.events.bulkAdd(events);
  });
  return plants.length;
}
