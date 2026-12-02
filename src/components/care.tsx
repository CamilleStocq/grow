import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Search } from 'lucide-react';
import type { CareType, EventType, Plant } from '../types';
import { CARE_META, GROUP_COLOR } from '../lib/careMeta';
import { cx, diffDays, relDay } from '../lib/format';
import { deleteEvent, logCare } from '../hooks/data';
import { useToast } from './ui';
import { PlantVisual } from './PlantVisual';
import type { Task } from '../services/care';

/** Records a care action with a toast offering "Undo". */
export function useLogCare() {
  const toast = useToast();
  return useCallback(
    async (plant: Plant, type: EventType, extra?: Parameters<typeof logCare>[2]) => {
      const ev = await logCare(plant.id, type, extra);
      const meta = CARE_META[type];
      toast({
        title: type === 'soilcheck' ? `${plant.name}: check again soon` : `${plant.name} · ${meta.past}`,
        body: type === 'water' ? 'Next soil check recalculated.' : type === 'soilcheck' ? 'Reminder pushed back a little.' : 'Saved to the care history.',
        icon: meta.icon,
        action: { label: 'Undo', run: () => deleteEvent(ev.id) },
      });
      return ev;
    },
    [toast],
  );
}

export function PlantThumb({ plant, size = 54 }: { plant: Plant; size?: number }) {
  return (
    <div className="thumb" style={{ width: size, height: size }}>
      <PlantVisual plant={plant} />
    </div>
  );
}

export function dueLabel(due: Date, now = new Date()) {
  const d = diffDays(due, now);
  if (d < 0) return d === -1 ? 'Since yesterday' : `${-d} days late`;
  return relDay(due, now);
}

export function TaskRow({ task, showPlant = true, now }: { task: Task; showPlant?: boolean; now: Date }) {
  const [done, setDone] = useState<null | 'done' | 'moist'>(null);
  const log = useLogCare();
  const meta = CARE_META[task.type];
  const Icon = meta.icon;
  const finish = (kind: 'done' | 'moist') => {
    setDone(kind);
    setTimeout(() => log(task.plant, kind === 'moist' ? 'soilcheck' : task.type), 380);
  };
  return (
    <div className={cx('task', done && 'done')}>
      {showPlant && (
        <Link to={`/plants/${task.plant.id}`} aria-label={task.plant.name}>
          <PlantThumb plant={task.plant} />
        </Link>
      )}
      <div className="grow">
        {showPlant && <div className="ttl">{task.plant.name}</div>}
        <div className="meta">
          <span className="kind" style={{ color: GROUP_COLOR[meta.group] }}>
            <Icon size={14} strokeWidth={1.8} /> {meta.task}
          </span>
          <span className={cx('due', task.bucket)}>{dueLabel(task.due, now)}</span>
          {task.plan.note && <span className="faint">· {task.plan.note}</span>}
        </div>
      </div>
      {task.type === 'water' && (
        <button className="btn btn-ghost btn-xs hide-mobile" onClick={() => finish('moist')} title="The soil is still moist: remind me again in a few days">
          <Search size={13} /> Still moist
        </button>
      )}
      <button className={cx('check-btn', done === 'done' && 'on')} onClick={() => finish('done')} aria-label={`Mark "${meta.task}" done for ${task.plant.name}`} title={meta.done}>
        <Check size={18} strokeWidth={2} />
      </button>
    </div>
  );
}

export const CARE_BUCKETS: { key: Task['bucket']; label: string }[] = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'later', label: 'Coming up' },
];

export function CareIcon({ type, size = 36 }: { type: EventType | CareType; size?: number }) {
  const meta = CARE_META[type];
  const Icon = meta.icon;
  return (
    <span className="ico" style={{ background: GROUP_COLOR[meta.group], width: size, height: size, borderRadius: '50%', display: 'grid', placeItems: 'center', color: '#fff', flex: 'none' }}>
      <Icon size={size * 0.44} strokeWidth={1.8} />
    </span>
  );
}
