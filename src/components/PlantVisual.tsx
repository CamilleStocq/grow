import { Leaf } from 'lucide-react';
import type { ArtForm, PotColor } from '../types';
import { usePhotoUrl, useSettings, useSpeciesMedia } from '../hooks/data';
import { PLANT_PHOTOS, photoFor } from '../data/plantPhotos';
import { LOCAL_SPECIES } from '../data/species';
import { cx } from '../lib/format';

interface VisualPlant {
  id?: string;
  art?: ArtForm;
  pot?: PotColor;
  cutoutId?: string | null;
  speciesId?: string | null;
  photoIds?: string[];
}

/** Photo used for purely decorative spots (welcome screen, empty states). */
const DECOR = PLANT_PHOTOS['monstera-deliciosa'] ?? Object.values(PLANT_PHOTOS)[0];

/**
 * Always a photograph — never a drawing:
 * 1. the user's own detoured photo,
 * 2. the species' detoured reference photo (public/plants),
 * 3. decorative spots (no species): a detoured photo of a similar plant,
 * 4. the user's own photo of the plant,
 * 5. a Wikimedia photograph of the species,
 * 6. otherwise a neutral placeholder (offline, unknown species, no photo yet).
 */
export function PlantVisual({ plant, className }: { plant: VisualPlant; className?: string; noShadow?: boolean }) {
  const settings = useSettings();
  const own = usePhotoUrl(plant.cutoutId ?? null);
  const species = plant.speciesId ? PLANT_PHOTOS[plant.speciesId] : null;
  const decorative = !plant.speciesId && !plant.cutoutId && !plant.photoIds?.length ? photoFor(null, plant.art) ?? DECOR : null;
  const cut = own ?? species?.src ?? decorative?.src ?? null;
  const userPhoto = usePhotoUrl(cut ? null : plant.photoIds?.[0] ?? null);
  const sp = !cut && !userPhoto && plant.speciesId ? LOCAL_SPECIES.find((s) => s.id === plant.speciesId) ?? null : null;
  const media = useSpeciesMedia(sp, !!sp && settings.onlinePhotos);
  if (cut) return <img src={cut} alt="" className={cx('cutout', className)} draggable={false} loading="lazy" />;
  const framed = userPhoto ?? media.images[0]?.url;
  if (framed) return <img src={framed} alt="" className={cx('cutout framed', className)} draggable={false} loading="lazy" />;
  return <span className={cx('plant-ph', className)} aria-hidden><Leaf size={28} strokeWidth={1.4} /></span>;
}
