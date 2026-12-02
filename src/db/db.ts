import Dexie, { type Table } from 'dexie';
import type {
  CareEvent, Location, MediaCache, Photo, Plant, Reminder, Settings, Species, SpeciesPref,
} from '../types';

/**
 * Local-first persistent database (IndexedDB through Dexie).
 * - species        : botanical reference (bundled + imported from external APIs)
 * - plants         : the user's own plants
 * - events         : care history (watering, feeding, growth logs…)
 * - reminders      : user-defined reminders
 * - speciesPrefs   : favourites & wishlist for species (Discover)
 * - locations      : places in the home with their light level
 * - settings       : single row "me"
 * - photos         : user photos as Blobs
 * - media          : cache of remote photographs (Wikipedia / Wikimedia)
 */
export class PlantDB extends Dexie {
  plants!: Table<Plant, string>;
  species!: Table<Species, string>;
  events!: Table<CareEvent, string>;
  reminders!: Table<Reminder, string>;
  speciesPrefs!: Table<SpeciesPref, string>;
  locations!: Table<Location, string>;
  settings!: Table<Settings, string>;
  photos!: Table<Photo, string>;
  media!: Table<MediaCache, string>;

  constructor() {
    super('verdure');
    this.version(1).stores({
      plants: '&id, speciesId, locationId, createdAt',
      species: '&id, commonName, source',
      events: '&id, plantId, type, date, [plantId+type]',
      reminders: '&id, plantId',
      speciesPrefs: '&speciesId',
      locations: '&id, order',
      settings: '&id',
      photos: '&id',
      media: '&key',
    });
  }
}

export const db = new PlantDB();
