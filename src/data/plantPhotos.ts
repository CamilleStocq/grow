import raw from './photos.json';
import { LOCAL_SPECIES } from './species';
import type { ArtForm } from '../types';
import { asset } from '../lib/asset';

/** Real photographs of potted plants with transparent background (public/plants). */
export interface PlantPhoto {
  src: string;
  title: string;
  credit: string;
  license: string;
  page: string;
}

export const PLANT_PHOTOS: Record<string, PlantPhoto> = Object.fromEntries(
  Object.entries(raw as Record<string, PlantPhoto>).map(([k, p]) => [k, { ...p, src: asset(p.src) }]),
);

/** Photo for a species, else for the species drawn with that form, else the generic plant. */
export function photoFor(speciesId?: string | null, art?: ArtForm): PlantPhoto | null {
  if (speciesId && PLANT_PHOTOS[speciesId]) return PLANT_PHOTOS[speciesId];
  if (art) {
    const sp = LOCAL_SPECIES.find((s) => s.art === art && PLANT_PHOTOS[s.id]);
    if (sp) return PLANT_PHOTOS[sp.id];
  }
  return PLANT_PHOTOS.generic ?? null;
}
