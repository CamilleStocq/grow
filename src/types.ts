/* ------------------------------------------------------------------
 * Domain model
 * Botanical reference data (Species) is kept strictly separate from
 * personal data (Plant, CareEvent, Reminder, SpeciesPref, Location).
 * Any botanical field may be `null` = "unknown" — never invented.
 * ------------------------------------------------------------------ */

export type LightLevel = 'low' | 'medium' | 'bright-indirect' | 'bright-direct';
export type Difficulty = 'easy' | 'moderate' | 'demanding';
export type GrowthRate = 'slow' | 'moderate' | 'fast';
export type SizeClass = 'small' | 'medium' | 'large';

export type ArtForm =
  | 'monstera' | 'snake' | 'pothos' | 'philodendron' | 'hoya' | 'fiddle' | 'rubber'
  | 'zz' | 'peace-lily' | 'spider' | 'calathea' | 'bird' | 'pilea' | 'aloe' | 'fern'
  | 'palm' | 'echeveria' | 'alocasia' | 'peperomia' | 'dracaena' | 'generic';

export type PotColor = 'terracotta' | 'cream' | 'sage' | 'stone' | 'charcoal';

export type CareType =
  | 'water' | 'fertilize' | 'clean' | 'mist' | 'prune' | 'repot'
  | 'roots' | 'rotate' | 'pests' | 'stake' | 'humidity';

/** Events that can appear in history (care types + logs). */
export type EventType = CareType | 'soilcheck' | 'growth';

export interface SpeciesCare {
  water: {
    /** Indicative interval in the growing season, in days. null = unknown. */
    intervalDays: [number, number] | null;
    checkHint: string | null;
    method: string | null;
    amount: string | null;
    /** Multiplier applied to the interval in winter (dormancy). */
    winterFactor: number | null;
  };
  fertilizer: {
    type: string | null;
    dosage: string | null;
    everyDays: number | null;
    /** Months of the feeding period, northern hemisphere (1-12). */
    months: number[] | null;
  };
  misting: boolean | null;
  repotEveryMonths: number | null;
  pruneEveryDays: number | null;
}

export interface Species {
  id: string;
  source: 'local' | 'perenual';
  externalId?: string;
  commonName: string;
  otherNames: string[];
  scientificName: string;
  family: string | null;
  origin: string | null;
  plantType: string | null;
  categories: string[];
  sizeClass: SizeClass | null;
  adultSize: string | null;
  maxSize: string | null;
  growthRate: GrowthRate | null;
  lifespan: string | null;
  light: {
    ideal: string | null;
    level: LightLevel | null;
    minLevel: LightLevel | null;
    directSun: string | null;
  };
  temperature: { minC: number | null; idealMinC: number | null; idealMaxC: number | null };
  humidity: { level: 'low' | 'medium' | 'high' | null; text: string | null };
  draughts: string | null;
  development: {
    roots: string | null;
    support: string | null;
    growthPeriod: string | null;
    biggerLeaves: string | null;
    denser: string | null;
  };
  toxicity: { pets: 'toxic' | 'mildly toxic' | 'non-toxic' | null; text: string | null };
  difficulty: Difficulty | null;
  pests: string[] | null;
  signs: { underwater: string | null; overwater: string | null };
  problems: { problem: string; solution: string }[] | null;
  proTips: string[] | null;
  description: string | null;
  care: SpeciesCare;
  art: ArtForm;
  /** Wikipedia page titles tried in order for photographs. */
  wikiTitles?: string[];
  /** Remote image (e.g. from Perenual). */
  imageUrl?: string | null;
}

export interface Plant {
  id: string;
  name: string;
  speciesId: string | null;
  /** Free text used when the species is not in the database. */
  customSpecies: string;
  photoIds: string[];
  acquiredAt: string; // YYYY-MM-DD
  locationId: string | null;
  heightCm: number | null;
  potCm: number | null;
  notes: string;
  favorite: boolean;
  art: ArtForm;
  pot: PotColor;
  /** Optional photo with a transparent background, shown on the shelves. */
  cutoutId?: string | null;
  careEnabled: Partial<Record<CareType, boolean>>;
  /** Optional user overrides of intervals, in days. */
  customIntervals: Partial<Record<CareType, number>>;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface CareEvent {
  id: string;
  plantId: string;
  type: EventType;
  date: string; // ISO datetime
  note?: string;
  newLeaves?: number;
  heightCm?: number;
}

export interface Reminder {
  id: string;
  plantId: string | null; // null = all plants
  type: CareType;
  everyDays: number;
  time: string; // HH:mm
  startDate: string; // YYYY-MM-DD
  enabled: boolean;
  lastFiredAt?: string;
  createdAt: string;
}

export interface SpeciesPref {
  speciesId: string;
  favorite: boolean;
  wishlist: boolean;
  updatedAt: string;
}

export interface Location {
  id: string;
  name: string;
  light: LightLevel;
  order: number;
}

export interface Settings {
  id: 'me';
  name: string;
  hemisphere: 'north' | 'south';
  homeTempC: number;
  humidity: 'low' | 'medium' | 'high';
  experience: 'beginner' | 'intermediate' | 'expert';
  space: SizeClass;
  hasPets: boolean;
  units: { temp: 'C' | 'F'; length: 'cm' | 'in' };
  notifications: { enabled: boolean; digest: boolean; digestTime: string; lastDigest?: string };
  onlinePhotos: boolean;
  onboarded: boolean;
  /** Remove the background of a plant's first photo automatically. */
  autoCutout: boolean;
  perenualKey: string;
}

export interface Photo {
  id: string;
  blob: Blob;
  createdAt: string;
}

export interface MediaCache {
  key: string;
  images: { url: string; credit: string; page: string }[];
  extract: string | null;
  fetchedAt: string;
}
