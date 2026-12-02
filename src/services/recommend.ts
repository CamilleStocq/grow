import type { Location, Plant, Settings, Species, SpeciesPref } from '../types';
import { LIGHT_LABEL, lightRank } from '../lib/format';

export interface Recommendation {
  species: Species;
  score: number;
  reasons: string[];
  warnings: string[];
}

/**
 * Transparent, rule-based scoring. Each rule only uses data that is
 * actually known for the species; unknown values neither add nor remove.
 */
export function recommend(
  species: Species[], plants: Plant[], locations: Location[], settings: Settings, prefs: Map<string, SpeciesPref>,
): Recommendation[] {
  const owned = new Set(plants.map((p) => p.speciesId).filter(Boolean) as string[]);
  const ownedSpecies = species.filter((s) => owned.has(s.id));
  const ownedCats = new Set(ownedSpecies.flatMap((s) => s.categories));
  const favCats = new Set(species.filter((s) => prefs.get(s.id)?.favorite).flatMap((s) => s.categories));
  const bestLight = locations.reduce((m, l) => Math.max(m, lightRank(l.light)), -1);
  const bestLoc = locations.find((l) => lightRank(l.light) === bestLight);

  return species
    .filter((s) => !owned.has(s.id))
    .map((s) => {
      let score = 0;
      const reasons: string[] = [];
      const warnings: string[] = [];
      const need = lightRank(s.light.minLevel);
      if (need >= 0 && bestLight >= 0) {
        if (need <= bestLight) {
          score += 2;
          // the place whose light is closest to the species' ideal
          const ideal = lightRank(s.light.level ?? s.light.minLevel);
          const spot = locations
            .filter((l) => lightRank(l.light) >= need)
            .sort((a, b) => Math.abs(lightRank(a.light) - ideal) - Math.abs(lightRank(b.light) - ideal))[0] ?? bestLoc;
          if (spot) reasons.push(`Fits your ${spot.name.toLowerCase()} (${LIGHT_LABEL[spot.light].toLowerCase()})`);
        } else {
          score -= 3;
          warnings.push('Needs more light than your rooms offer');
        }
      }
      if (s.temperature.minC != null) {
        if (settings.homeTempC >= (s.temperature.idealMinC ?? s.temperature.minC)) score += 1;
        else { score -= 1; warnings.push('Prefers a warmer home'); }
      }
      if (s.sizeClass) {
        if (settings.space === 'small' && s.sizeClass === 'large') { score -= 2; warnings.push('Grows large'); }
        else if (settings.space === s.sizeClass || (settings.space === 'large' && s.sizeClass !== 'small')) { score += 1; reasons.push(`Suits your ${settings.space} space`); }
      }
      if (s.difficulty) {
        if (settings.experience === 'beginner') {
          if (s.difficulty === 'easy') { score += 2; reasons.push('Beginner-friendly'); }
          if (s.difficulty === 'demanding') { score -= 2; warnings.push('Demanding'); }
        } else if (settings.experience === 'expert' && s.difficulty === 'demanding') { score += 1; reasons.push('A rewarding challenge'); }
        else if (s.difficulty === 'easy') score += 0.5;
      }
      if (settings.hasPets) {
        if (s.toxicity.pets === 'non-toxic') { score += 2; reasons.push('Safe with pets'); }
        else if (s.toxicity.pets === 'toxic' || s.toxicity.pets === 'mildly toxic') { score -= 3; warnings.push('Toxic to pets'); }
      }
      if (s.humidity.level === 'high' && settings.humidity === 'low') { score -= 1; warnings.push('Likes humid air'); }
      const newCat = s.categories.find((c) => !ownedCats.has(c) && ['trailing', 'succulent', 'flowering', 'palm', 'fern', 'tree', 'statement'].includes(c));
      if (ownedSpecies.length && newCat) { score += 1; reasons.push('Adds variety to your collection'); }
      if (s.categories.some((c) => favCats.has(c) && !['easy', 'foliage'].includes(c))) { score += 1; reasons.push('Similar to your favourites'); }
      if (prefs.get(s.id)?.wishlist) score += 0.5;
      return { species: s, score, reasons, warnings };
    })
    .sort((a, b) => b.score - a.score);
}
