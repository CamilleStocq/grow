import { db } from '../db/db';
import type { Photo } from '../types';

/** Full JSON export of the personal data (photos embedded as data URLs). */
export async function exportData(): Promise<Blob> {
  const photos = await db.photos.toArray();
  const photoData = await Promise.all(
    photos.map(async (p) => ({ id: p.id, createdAt: p.createdAt, dataUrl: await blobToDataUrl(p.blob) })),
  );
  const payload = {
    app: 'verdure',
    version: 1,
    exportedAt: new Date().toISOString(),
    plants: await db.plants.toArray(),
    events: await db.events.toArray(),
    reminders: await db.reminders.toArray(),
    speciesPrefs: await db.speciesPrefs.toArray(),
    locations: await db.locations.toArray(),
    settings: await db.settings.toArray(),
    importedSpecies: await db.species.where('source').notEqual('local').toArray(),
    photos: photoData,
  };
  return new Blob([JSON.stringify(payload)], { type: 'application/json' });
}

export async function importData(file: File) {
  const json = JSON.parse(await file.text());
  if (json?.app !== 'verdure') throw new Error('This file is not a Verdure backup.');
  const photos: Photo[] = await Promise.all(
    (json.photos ?? []).map(async (p: { id: string; createdAt: string; dataUrl: string }) => ({
      id: p.id,
      createdAt: p.createdAt,
      blob: await (await fetch(p.dataUrl)).blob(),
    })),
  );
  await db.transaction('rw', [db.plants, db.events, db.reminders, db.speciesPrefs, db.locations, db.settings, db.species, db.photos], async () => {
    await Promise.all([db.plants.clear(), db.events.clear(), db.reminders.clear(), db.speciesPrefs.clear(), db.locations.clear(), db.photos.clear()]);
    await db.plants.bulkPut(json.plants ?? []);
    await db.events.bulkPut(json.events ?? []);
    await db.reminders.bulkPut(json.reminders ?? []);
    await db.speciesPrefs.bulkPut(json.speciesPrefs ?? []);
    await db.locations.bulkPut(json.locations ?? []);
    if (json.settings?.length) await db.settings.bulkPut(json.settings);
    await db.species.bulkPut(json.importedSpecies ?? []);
    await db.photos.bulkPut(photos);
  });
}

export async function resetPersonalData() {
  await db.transaction('rw', [db.plants, db.events, db.reminders, db.speciesPrefs, db.photos], async () => {
    await Promise.all([db.plants.clear(), db.events.clear(), db.reminders.clear(), db.speciesPrefs.clear(), db.photos.clear()]);
  });
}

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(b);
  });
}

/** Downscales a picked image to keep the database light. */
export async function compressImage(file: Blob, max = 1600, quality = 0.85, type = 'image/jpeg'): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), type, quality));
  } catch {
    return file;
  }
}
