import {
  Bug, CloudDrizzle, Droplet, FlaskConical, Fence, RotateCw, Scissors, Shovel, Sparkles,
  Sprout, Waves, Search, TrendingUp, type LucideIcon,
} from 'lucide-react';
import type { CareType, EventType } from '../types';

export type CareGroup = 'water' | 'fertilize' | 'repot' | 'prune' | 'other';

export interface CareMeta {
  label: string;
  task: string;
  done: string;
  past: string;
  group: CareGroup;
  icon: LucideIcon;
  /** Default interval in days when the species gives nothing specific. */
  defaultEvery: number | null;
}

export const CARE_META: Record<EventType, CareMeta> = {
  water: { label: 'Watering', task: 'Check soil & water', done: 'Watered', past: 'Watered', group: 'water', icon: Droplet, defaultEvery: 7 },
  fertilize: { label: 'Fertiliser', task: 'Feed', done: 'Fertilised', past: 'Fertilised', group: 'fertilize', icon: FlaskConical, defaultEvery: 30 },
  clean: { label: 'Leaf cleaning', task: 'Dust the leaves', done: 'Cleaned', past: 'Leaves cleaned', group: 'other', icon: Sparkles, defaultEvery: 30 },
  mist: { label: 'Misting', task: 'Mist the leaves', done: 'Misted', past: 'Misted', group: 'other', icon: CloudDrizzle, defaultEvery: 3 },
  prune: { label: 'Pruning', task: 'Prune & tidy', done: 'Pruned', past: 'Pruned', group: 'prune', icon: Scissors, defaultEvery: 120 },
  repot: { label: 'Repotting', task: 'Repot', done: 'Repotted', past: 'Repotted', group: 'repot', icon: Shovel, defaultEvery: 730 },
  roots: { label: 'Root check', task: 'Check the roots', done: 'Checked', past: 'Roots checked', group: 'other', icon: Sprout, defaultEvery: 180 },
  rotate: { label: 'Pot rotation', task: 'Rotate the pot', done: 'Rotated', past: 'Pot rotated', group: 'other', icon: RotateCw, defaultEvery: 14 },
  pests: { label: 'Pest check', task: 'Inspect for pests', done: 'Inspected', past: 'Pests checked', group: 'other', icon: Bug, defaultEvery: 14 },
  stake: { label: 'Support care', task: 'Check the stake / pole', done: 'Checked', past: 'Support adjusted', group: 'other', icon: Fence, defaultEvery: 60 },
  humidity: { label: 'Humidity check', task: 'Check the humidity', done: 'Checked', past: 'Humidity checked', group: 'other', icon: Waves, defaultEvery: 7 },
  soilcheck: { label: 'Soil check', task: 'Soil check', done: 'Still moist', past: 'Soil still moist — postponed', group: 'water', icon: Search, defaultEvery: null },
  growth: { label: 'Growth log', task: 'Log growth', done: 'Logged', past: 'Growth logged', group: 'other', icon: TrendingUp, defaultEvery: null },
};

export const CARE_TYPES: CareType[] = [
  'water', 'fertilize', 'clean', 'mist', 'prune', 'repot', 'roots', 'rotate', 'pests', 'stake', 'humidity',
];
export const OTHER_CARE: CareType[] = ['clean', 'mist', 'prune', 'repot', 'roots', 'rotate', 'pests', 'stake', 'humidity'];

export const GROUP_COLOR: Record<CareGroup, string> = {
  water: 'var(--c-water)',
  fertilize: 'var(--c-fert)',
  repot: 'var(--c-repot)',
  prune: 'var(--c-prune)',
  other: 'var(--c-other)',
};
export const GROUP_LABEL: Record<CareGroup, string> = {
  water: 'Watering',
  fertilize: 'Fertiliser',
  repot: 'Repotting',
  prune: 'Pruning',
  other: 'Other care',
};
