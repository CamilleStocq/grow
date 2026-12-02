import { Droplet, Sun } from 'lucide-react';
import { speciesOf, togglePlantFavorite, type Garden } from '../hooks/data';
import { PlantVisual } from './PlantVisual';

import { Heart } from './ui';
import { DAY, cx, diffDays } from '../lib/format';

const shortDue = (d: Date, now: Date) => { const n = diffDays(d, now); return n < 0 ? 'Late' : n === 0 ? 'Today' : `${n}d`; };
import { plantStatus } from '../services/care';
import type { LightLevel, Plant } from '../types';

const LIGHT_SHORT: Record<LightLevel, string> = { low: 'Low', medium: 'Medium', 'bright-indirect': 'Bright', 'bright-direct': 'Sunny' };

export function Card3({ plant, g, onOpen }: { plant: Plant; g: Garden; onOpen: () => void }) {
  const tasks = g.tasksByPlant.get(plant.id) ?? [];
  const status = plantStatus(tasks);
  const water = tasks.find((t) => t.type === 'water');
  const sp = speciesOf(g, plant);
  const loc = plant.locationId ? g.locationsById.get(plant.locationId) : undefined;
  return (
    <article className="card3" onClick={onOpen} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <div className="card3-media">
        <PlantVisual plant={plant} />
        <div className="card3-heart"><Heart on={plant.favorite} onToggle={() => togglePlantFavorite(plant)} size="sm" /></div>
      </div>
      <div className="card3-stats">
        <span><Sun size={13} className="ic-orange" /> {sp?.light.level ? LIGHT_SHORT[sp.light.level] : '—'}</span>
        <span><Droplet size={13} className="ic-blue" /> {water ? shortDue(water.due, g.now) : '—'}</span>
      </div>
      <div className="card3-name">{plant.name}</div>
      <div className="card3-row">
        <span className="card3-loc">{loc?.name ?? sp?.commonName ?? 'My plant'}</span>
        <span className={cx('card3-pill', status.tone)}>{status.label}</span>
      </div>
    </article>
  );
}

/** Smooth area chart in the spirit of the "Growth Analysis" card. */
export function GrowthCard({ g }: { g: Garden }) {
  const growth = g.events.filter((e) => e.type === 'growth');
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(g.now.getFullYear(), g.now.getMonth() - (5 - i), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const n = growth.filter((e) => { const t = new Date(e.date); return t >= d && t < end; }).reduce((a, e) => a + (e.newLeaves ?? 0), 0);
    return { label: d.toLocaleString('en-GB', { month: 'short' }), n };
  });
  const leaves30 = growth.filter((e) => g.now.getTime() - new Date(e.date).getTime() < 30 * DAY).reduce((a, e) => a + (e.newLeaves ?? 0), 0);
  const care7 = g.events.filter((e) => e.type !== 'growth' && e.type !== 'soilcheck' && g.now.getTime() - new Date(e.date).getTime() < 7 * DAY).length;
  const W = 360, H = 120, max = Math.max(1, ...months.map((m) => m.n));
  const pts = months.map((m, i) => [10 + (i * (W - 20)) / 5, H - 14 - (m.n / max) * (H - 40)] as [number, number]);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const c = x0 + (x1 - x0) / 2;
    d += ` C${c} ${y0} ${c} ${y1} ${x1} ${y1}`;
  }
  const peak = months.reduce((b, m, i) => (m.n > months[b].n ? i : b), 0);
  const prev30 = growth.filter((e) => { const age = g.now.getTime() - new Date(e.date).getTime(); return age >= 30 * DAY && age < 60 * DAY; }).reduce((a, e) => a + (e.newLeaves ?? 0), 0);
  const delta = prev30 ? Math.round(((leaves30 - prev30) / prev30) * 100) : null;
  return (
    <section className="growth-card">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h3>Growth Analysis</h3>
          <p>New leaves per month</p>
        </div>
        <span className="chip-white">6 months</span>
      </div>
      <div className="growth-chart">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="growth-svg" role="img" aria-label="New leaves per month">
          <defs>
            <linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#8fd14f" stopOpacity=".55" />
              <stop offset="1" stopColor="#8fd14f" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${d} L${pts[5][0]} ${H} L${pts[0][0]} ${H}Z`} fill="url(#gArea)" />
          <path d={d} fill="none" stroke="#7cc42a" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          <line x1={pts[peak][0]} x2={pts[peak][0]} y1={pts[peak][1]} y2={H} stroke="#1f3a2c" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="growth-dot" style={{ left: `${(pts[peak][0] / W) * 100}%`, top: `${(pts[peak][1] / H) * 100}%` }} />
        <span className="growth-peak" style={{ left: `${(pts[peak][0] / W) * 100}%`, top: `${(pts[peak][1] / H) * 100}%` }}>+{months[peak].n}</span>
      </div>
      <div className="growth-months">{months.map((m, i) => <span key={m.label} className={cx(i === peak && 'on')}>{m.label}</span>)}</div>
      <div className="growth-foot">
        <div><b>{leaves30}</b><span>new leaves · 30 d</span></div>
        <div><b>{care7}</b><span>care actions · 7 d</span></div>
        <div><b>{delta == null ? '—' : `${delta > 0 ? '+' : ''}${delta}%`}</b><span>vs previous 30 d</span></div>
      </div>
    </section>
  );
}
