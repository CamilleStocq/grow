import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Bell, BellOff, CalendarDays, Check, ChevronDown, CloudSun, Leaf, ChevronLeft, ChevronRight, Droplet, FlaskConical, Info, ListChecks, Plus, Search, Sprout, Trash2,
} from 'lucide-react';
import { db } from '../db/db';
import { useGarden, speciesOf, useSessionState, type Garden } from '../hooks/data';
import { CARE_BUCKETS, CareIcon, PlantThumb, TaskRow, useLogCare } from '../components/care';
import { PlantVisual } from '../components/PlantVisual';
import { fmtTemp } from '../lib/format';
import { asset } from '../lib/asset';

const CARE_HEADER = asset('images/care-header.jpg');
import { EmptyState, Modal, Segmented, Switch, Val, useToast } from '../components/ui';
import { CARE_META, CARE_TYPES, GROUP_COLOR, GROUP_LABEL, OTHER_CARE, type CareGroup } from '../lib/careMeta';
import { addDays, ago, cx, diffDays, isoDate, longDate, relDay, sameDay, shortDate, startOfDay, uid, weekdayDate } from '../lib/format';
import { plantStatus, fertilizerPlan, northMonth, planFor, project, seasonOf, SEASON_LABEL, waterPlan, type Bucket } from '../services/care';
import { nextOccurrence, notificationsSupported, requestNotificationPermission } from '../services/reminders';
import type { CareType, Plant, Reminder } from '../types';

type Tab = 'tasks' | 'calendar' | 'plants' | 'reminders';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function CarePage() {
  const g = useGarden();
  const [params, setParams] = useSearchParams();
  const plantParam = params.get('plant');
  const [tab, setTab] = useSessionState<Tab>('care.tab', 'tasks');
  const [bucket, setBucket] = useState<Bucket | 'all'>('all');
  const [plantId, setPlantIdState] = useState<string | 'all'>(plantParam ?? 'all');
  const effectiveTab: Tab = tab;
  useEffect(() => {
    if (plantParam) setTab('plants');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const setPlantId = (id: string | 'all') => {
    setPlantIdState(id);
    setParams(id === 'all' ? {} : { plant: id }, { replace: true });
  };
  const season = seasonOf(g.now, g.settings.hemisphere);
  const [q, setQ] = useState('');
  const tasks = g.tasks.filter((t) => (plantId === 'all' || t.plant.id === plantId) && (!q.trim() || t.plant.name.toLowerCase().includes(q.trim().toLowerCase())));
  const counts = Object.fromEntries(CARE_BUCKETS.map((b) => [b.key, tasks.filter((t) => t.bucket === b.key).length])) as Record<Bucket, number>;

  if (g.ready && g.plants.length === 0) {
    return (
      <div className="page care4">
        <Header g={g} counts={null} bucket="all" onBucket={() => {}} q="" setQ={() => {}} />
        <div className="card" style={{ marginTop: 20 }}><EmptyState art="peace-lily" title="No care to plan yet" body="Add plants to your collection: their watering checks, feeding and other care will be organised here." action={<Link className="btn btn-primary" to="/plants">Go to My Plants</Link>} /></div>
      </div>
    );
  }

  return (
    <div className="page care4">
      <Header g={g} counts={counts} bucket={bucket} onBucket={(b) => { setBucket(bucket === b ? 'all' : b); setTab('tasks'); }} q={q} setQ={setQ} />
      <TipBanner season={season} />
      <MyPlants4 g={g} selected={plantId} onPick={setPlantId} />
      <Diagnostics g={g} onPick={(id) => { setPlantId(id); setTab('plants'); }} />

      <div className="row wrap" style={{ justifyContent: 'space-between', margin: '22px 0 18px', gap: 12 }}>
        <Segmented<Tab> value={effectiveTab} onChange={setTab} options={[
          { value: 'tasks', label: <><ListChecks size={15} /> Tasks</> },
          { value: 'calendar', label: <><CalendarDays size={15} /> Calendar</> },
          { value: 'plants', label: <><Sprout size={15} /> <span className="hide-mobile">Plant </span>care</> },
          { value: 'reminders', label: <><Bell size={15} /> <span className="hide-mobile">Reminders</span></> },
        ]} />
      </div>

      {effectiveTab === 'tasks' && (
        <div className="stack" style={{ gap: 18 }}>
          {CARE_BUCKETS.filter((b) => bucket === 'all' || b.key === bucket).map((b) => {
            const list = tasks.filter((t) => t.bucket === b.key);
            if (!list.length && bucket === 'all') return null;
            return (
              <section key={b.key} className="card task-group" style={{ padding: '18px 12px 8px' }}>
                <div className="row" style={{ padding: '0 12px 8px', gap: 10 }}>
                  <h3 className="h3">{b.label}</h3>
                  <span className="tag">{list.length}</span>
                </div>
                {list.length ? list.slice(0, b.key === 'later' ? 12 : 50).map((t) => <TaskRow key={t.id} task={t} now={g.now} showPlant={plantId === 'all'} />)
                  : <p className="faint" style={{ padding: '0 12px' }}>Nothing here.</p>}
              </section>
            );
          })}
          {tasks.length === 0 && <div className="card"><EmptyState art="pilea" title="Nothing scheduled" body="No care routine is enabled for this selection." /></div>}
        </div>
      )}
      {effectiveTab === 'calendar' && <CalendarView g={g} plantId={plantId} />}
      {effectiveTab === 'plants' && <PlantCare g={g} plant={g.plants.find((p) => p.id === plantId) ?? g.plants[0]} onPick={setPlantId} />}
      {effectiveTab === 'reminders' && <Reminders g={g} />}
    </div>
  );
}

/* ----- Image 4 components: photo header, assistant banner, plant cards, diagnostics ----- */

function Header({ g, counts, bucket, onBucket, q, setQ }: { g: Garden; counts: Record<Bucket, number> | null; bucket: Bucket | 'all'; onBucket: (b: Bucket) => void; q: string; setQ: (v: string) => void }) {
  const season = SEASON_LABEL[seasonOf(g.now, g.settings.hemisphere)];
  const name = g.settings.name.trim();
  return (
    <header className="care-banner">
      <div className="care-photo" style={{ backgroundImage: `url(${CARE_HEADER})` }} />
      <div className="care-banner-in">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1>Hello, {name || 'there'}!</h1>
            <div className="care-sub"><CloudSun size={16} /> {season} · {fmtTemp(g.settings.homeTempC, g.settings)} <ChevronDown size={14} /></div>
          </div>
          <Link to="/profile" className="care-avatar">{name ? name[0].toUpperCase() : <Sprout size={18} />}</Link>
        </div>
        <label className="glass-search">
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a plant" aria-label="Filter care by plant" />
        </label>
        {counts && (
          <div className="glass-buckets">
            {CARE_BUCKETS.map((b) => (
              <button key={b.key} className={cx('glass-bucket', b.key, bucket === b.key && 'active')} onClick={() => onBucket(b.key)}>
                <b>{counts[b.key]}</b><span>{b.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}

const TIPS: Record<string, string> = {
  winter: 'Most plants rest now: water less, stop feeding and keep them away from cold windows and radiators.',
  spring: 'Growth restarts: the best time to repot, prune leggy stems and resume feeding.',
  summer: 'Plants drink faster: check the soil more often and protect leaves from harsh midday sun.',
  autumn: 'Days get shorter: space out watering, reduce feeding and move plants closer to the light.',
};

function TipBanner({ season }: { season: string }) {
  return (
    <section className="tip4">
      <div className="grow">
        <h3>Ask <span>Your Plant</span><br />Care Assistant!</h3>
        <p>{TIPS[season]}</p>
      </div>
      <svg className="tip4-face" viewBox="0 0 100 100" aria-hidden>
        <defs>
          <radialGradient id="face" cx=".35" cy=".3" r=".85"><stop offset="0" stopColor="#ffffff" /><stop offset=".7" stopColor="#eef6e8" /><stop offset="1" stopColor="#cfe3c3" /></radialGradient>
        </defs>
        <circle cx="50" cy="54" r="36" fill="url(#face)" />
        <ellipse cx="38" cy="50" rx="3.6" ry="5.6" fill="#2c3a30" />
        <ellipse cx="62" cy="50" rx="3.6" ry="5.6" fill="#2c3a30" />
        <path d="M43 65 Q50 69 57 65" stroke="#2c3a30" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M82 8 l3.5 9 9 3.5-9 3.5-3.5 9-3.5-9-9-3.5 9-3.5z" fill="#fff" />
      </svg>
    </section>
  );
}

/** "My Plants" row of green cards (image 4). */
function MyPlants4({ g, selected, onPick }: { g: Garden; selected: string; onPick: (id: string) => void }) {
  return (
    <section className="mp4">
      <div className="sec-head4"><h2>My Plants</h2><Link to="/plants">View all</Link></div>
      <div className="mp4-row">
        {g.plants.map((p) => {
          const wp = waterPlan(p, g.ctx);
          const ratio = wp.last ? Math.min(1, diffDays(g.now, wp.last) / wp.interval) : 1;
          const drops = ratio >= 1 ? 1 : ratio >= 0.6 ? 2 : 3; // water left in the soil (indicative)
          return (
            <button key={p.id} className={cx('mp4-card', selected === p.id && 'on')} onClick={() => onPick(selected === p.id ? 'all' : p.id)}>
              <div className="mp4-text">
                <b>{p.name}</b>
                <small>Care Plan</small>
                <span className="mp4-drops">{[0, 1, 2].map((i) => <Droplet key={i} size={11} fill={i < drops ? 'currentColor' : 'none'} />)}</span>
              </div>
              <PlantVisual plant={p} className="mp4-plant" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** "Diagnostics Result" card + diagnoses bars (image 4). */
function Diagnostics({ g, onPick }: { g: Garden; onPick: (id: string) => void }) {
  const rows = g.plants.filter((p) => p.careEnabled.water).map((p) => {
    const wp = waterPlan(p, g.ctx);
    const ratio = wp.last ? Math.min(1.2, diffDays(g.now, wp.last) / wp.interval) : null;
    return { p, ratio, wp };
  }).sort((a, b) => (b.ratio ?? 2) - (a.ratio ?? 2)).slice(0, 4);
  const overdue = g.tasks.filter((t) => t.bucket === 'overdue').length;
  const happy = g.plants.filter((p) => plantStatus(g.tasksByPlant.get(p.id) ?? []).tone === 'good').length;
  const score = g.plants.length ? happy / g.plants.length : 1;
  const angle = -90 + score * 180;
  if (!rows.length) return null;
  return (
    <section className="diag4">
      <h2 className="diag-title">Diagnostics <span>Result</span></h2>
      <div className="diag-card">
        <ul>
          <li><Sprout size={14} /> Plants: <b>{g.plants.length}</b></li>
          <li><Droplet size={14} /> Overdue care: <b>{overdue}</b></li>
          <li><Leaf size={14} /> Current condition: <b>{score >= 0.7 ? 'Healthy' : score >= 0.4 ? 'Needs care' : 'Needs attention'}</b></li>
        </ul>
        <div className="gauge">
          <svg viewBox="0 0 120 70" aria-hidden>
            <path d="M10 62 A50 50 0 0 1 35 18" stroke="#e5484d" strokeWidth="10" fill="none" strokeLinecap="round" />
            <path d="M40 15 A50 50 0 0 1 80 15" stroke="#f2b632" strokeWidth="10" fill="none" />
            <path d="M85 18 A50 50 0 0 1 110 62" stroke="#7cc520" strokeWidth="10" fill="none" strokeLinecap="round" />
            <g transform={`rotate(${angle} 60 62)`}><path d="M60 62 L60 24" stroke="#1f2b22" strokeWidth="3" strokeLinecap="round" /></g>
            <circle cx="60" cy="62" r="5" fill="#1f2b22" />
          </svg>
          <span className={score >= 0.7 ? 'ok' : 'warn'}>{score >= 0.7 ? 'HEALTHY' : 'NEEDS CARE'}</span>
        </div>
      </div>
      <h3 className="diag-sub">Watering diagnoses:</h3>
      {rows.map(({ p, ratio, wp }) => {
        const pct = ratio == null ? null : Math.round(ratio * 100);
        const tone = ratio == null ? 'yellow' : ratio >= 1 ? 'red' : ratio >= 0.7 ? 'yellow' : 'green';
        return (
          <button key={p.id} className="diag-row" onClick={() => onPick(p.id)}>
            <div className="diag-head"><span>{p.name}</span><span className="faint">{!wp.last ? 'never watered here' : diffDays(wp.due, g.now) < 0 ? 'soil check overdue' : `soil check ${relDay(wp.due, g.now).toLowerCase()}`}</span></div>
            <b className={`diag-pct ${tone}`}>{pct == null ? 'Check' : `${Math.min(pct, 120)}%`}</b>
            <div className="diag-bar">
              {Array.from({ length: 30 }, (_, i) => <i key={i} className={i < Math.min(30, Math.round((ratio ?? 0.8) * 25)) ? tone : ''} />)}
            </div>
          </button>
        );
      })}
    </section>
  );
}

/* ---------------------------- Calendar ---------------------------- */

interface CalItem { plant: Plant; type: CareType | 'growth' | 'soilcheck'; projected: boolean; date: Date }

function CalendarView({ g, plantId }: { g: Garden; plantId: string }) {
  const [month, setMonth] = useState(() => new Date(g.now.getFullYear(), g.now.getMonth(), 1));
  const [sel, setSel] = useState<Date>(startOfDay(g.now));
  const gridStart = addDays(month, -((month.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const gridEnd = days[41];
  const items = useMemo(() => {
    const map = new Map<string, CalItem[]>();
    const add = (it: CalItem) => {
      const k = isoDate(it.date);
      const l = map.get(k);
      if (l) l.push(it); else map.set(k, [it]);
    };
    const plants = g.plants.filter((p) => plantId === 'all' || p.id === plantId);
    const byId = new Map(plants.map((p) => [p.id, p]));
    for (const e of g.events) {
      const p = byId.get(e.plantId);
      if (!p || e.type === 'soilcheck') continue;
      const d = new Date(e.date);
      if (d >= gridStart && d <= addDays(gridEnd, 1)) add({ plant: p, type: e.type, projected: false, date: d });
    }
    for (const p of plants) {
      for (const t of CARE_TYPES) {
        if (!p.careEnabled[t]) continue;
        const plan = planFor(p, t, g.ctx);
        for (const d of project(plan, startOfDay(g.now) > gridStart ? startOfDay(g.now) : gridStart, gridEnd, g.now)) add({ plant: p, type: t, projected: true, date: d });
      }
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, plantId, month]);
  const selItems = items.get(isoDate(sel)) ?? [];
  const groups: CareGroup[] = ['water', 'fertilize', 'repot', 'prune', 'other'];
  return (
    <div className="cal-layout">
      <div className="card cal">
        <div className="cal-head">
          <h3 className="h2">{month.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</h3>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => { const m = new Date(g.now.getFullYear(), g.now.getMonth(), 1); setMonth(m); setSel(startOfDay(g.now)); }}>Today</button>
            <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft size={18} /></button>
            <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight size={18} /></button>
          </div>
        </div>
        <div className="cal-grid">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="cal-dow">{d}</div>)}
          {days.map((d) => {
            const list = items.get(isoDate(d)) ?? [];
            const gs = groups.filter((gr) => list.some((it) => CARE_META[it.type].group === gr));
            const projOnly = (gr: CareGroup) => list.filter((it) => CARE_META[it.type].group === gr).every((it) => it.projected);
            return (
              <button key={d.toISOString()} className={cx('cal-day', d.getMonth() !== month.getMonth() && 'out', sameDay(d, g.now) && 'today', sameDay(d, sel) && 'sel')} onClick={() => setSel(d)} aria-label={`${weekdayDate(d)}: ${list.length} care items`}>
                <span className="n">{d.getDate()}</span>
                <span className="cal-dots">
                  {gs.map((gr) => <span key={gr} className={cx('dot', projOnly(gr) && 'proj')} style={{ background: GROUP_COLOR[gr], borderColor: GROUP_COLOR[gr] }} />)}
                </span>
              </button>
            );
          })}
        </div>
        <div className="legend" style={{ marginTop: 18 }}>
          {groups.map((gr) => <span key={gr}><span className="dot" style={{ background: GROUP_COLOR[gr] }} />{GROUP_LABEL[gr]}</span>)}
          <span><span className="dot" style={{ border: '1.5px solid var(--ink-3)' }} /> Planned</span>
        </div>
      </div>
      <div className="card card-pad">
        <div className="eyebrow">{relDay(sel, g.now)}</div>
        <h3 className="h2" style={{ marginTop: 6, marginBottom: 14 }}>{weekdayDate(sel)}</h3>
        {selItems.length ? (
          <ul className="timeline">
            {selItems.sort((a, b) => Number(a.projected) - Number(b.projected)).map((it, i) => (
              <li key={i}>
                <CareIcon type={it.type} />
                <div>
                  <div style={{ fontWeight: 650, fontSize: 14 }}>{it.projected ? CARE_META[it.type].task : CARE_META[it.type].past}</div>
                  <div className="when"><Link to={`/plants/${it.plant.id}`}>{it.plant.name}</Link> · {it.projected ? 'planned (indicative)' : 'done'}</div>
                </div>
                <span />
              </li>
            ))}
          </ul>
        ) : <p className="faint">No care on this day.</p>}
      </div>
    </div>
  );
}

/* ---------------------------- Per-plant care ---------------------------- */

function monthsLabel(months: number[] | null | undefined, hemi: 'north' | 'south') {
  if (!months?.length) return null;
  const shift = (m: number) => (hemi === 'north' ? m : ((m + 5) % 12) + 1);
  const ms = months.map(shift);
  return `${MONTHS[ms[0] - 1]} – ${MONTHS[ms[ms.length - 1] - 1]}`;
}

function PlantCare({ g, plant, onPick }: { g: Garden; plant: Plant | undefined; onPick: (id: string) => void }) {
  const log = useLogCare();
  if (!plant) return null;
  const sp = speciesOf(g, plant);
  const wp = waterPlan(plant, g.ctx);
  const fp = fertilizerPlan(plant, g.ctx);
  const evs = g.eventsByPlant.get(plant.id);
  const lastOf = (t: CareType) => evs?.get(t)?.[0];
  const enable = (t: CareType, v: boolean) => db.plants.update(plant.id, { careEnabled: { ...plant.careEnabled, [t]: v } });
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="card row" style={{ padding: 16, gap: 16 }}>
        <PlantThumb plant={plant} size={64} />
        <div className="grow">
          <h2 className="h2">{plant.name}</h2>
          <div className="sci">{sp?.scientificName ?? (plant.customSpecies || 'Species not set')}</div>
        </div>
        <Link className="btn btn-ghost btn-sm" to={`/plants/${plant.id}`}>Plant sheet</Link>
        <select className="select hide-mobile" style={{ width: 200, height: 40 }} value={plant.id} onChange={(e) => onPick(e.target.value)} aria-label="Choose a plant">
          {g.plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      <div className="grid-2">
        <section className="card card-pad care-card water">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="row" style={{ gap: 12 }}><CareIcon type="water" size={42} /><div><div className="eyebrow">Watering</div><h3 className="h3">Soil check {relDay(wp.due, g.now).toLowerCase()}</h3></div></div>
          </div>
          <div className="info-grid" style={{ marginTop: 20 }}>
            <div className="info-item"><div className="k">Last watered</div><div className="v">{wp.last ? `${shortDate(wp.last)} · ${ago(wp.last, g.now)}` : <Val v={null} />}</div></div>
            <div className="info-item"><div className="k">Next check</div><div className="v">{longDate(wp.due)}</div></div>
            <div className="info-item"><div className="k">Indicative rhythm now</div><div className="v">About every {wp.interval} days</div></div>
            <div className="info-item"><div className="k">Species range (growing season)</div><div className="v"><Val v={sp?.care.water.intervalDays ? `${sp.care.water.intervalDays[0]}–${sp.care.water.intervalDays[1]} days` : null} /></div></div>
            <div className="info-item full"><div className="k">When to water</div><div className="v"><Val v={sp?.care.water.checkHint} /></div></div>
            <div className="info-item full"><div className="k">Recommended method</div><div className="v"><Val v={sp?.care.water.method} /></div></div>
            <div className="info-item full"><div className="k">Indicative quantity</div><div className="v"><Val v={sp?.care.water.amount ?? null} />{!sp?.care.water.amount && <span className="faint" style={{ fontSize: 12.5 }}> — not documented for this species; depends on pot size.</span>}</div></div>
          </div>
          {wp.factors && wp.factors.length > 0 && (
            <div className="chips" style={{ marginTop: 16 }}>
              {wp.factors.map((f) => <span key={f.label} className="tag line">{f.label} {f.factor > 1 ? '· slower' : f.factor < 1 ? '· faster' : ''}</span>)}
            </div>
          )}
          {wp.generic && <div className="notice warm" style={{ marginTop: 14 }}><Info size={15} /> No species data: the rhythm is a neutral default. Rely on the soil check.</div>}
          <div className="notice" style={{ marginTop: 14 }}><Info size={15} /> Push a finger into the soil before watering. If it is still moist, choose "Still moist": the check is postponed.</div>
          <div className="row wrap" style={{ gap: 10, marginTop: 18 }}>
            <button className="btn btn-primary" onClick={() => log(plant, 'water')}><Droplet size={16} /> Watered</button>
            <button className="btn btn-ghost" onClick={() => log(plant, 'soilcheck')}><Search size={15} /> Still moist</button>
          </div>
        </section>

        <section className="card card-pad care-card">
          <div className="row" style={{ gap: 12 }}><CareIcon type="fertilize" size={42} /><div><div className="eyebrow">Fertiliser</div><h3 className="h3">{fp.paused ? `Paused until ${shortDate(fp.due)}` : `Next feed ${relDay(fp.due, g.now).toLowerCase()}`}</h3></div></div>
          <div className="info-grid" style={{ marginTop: 20 }}>
            <div className="info-item"><div className="k">Last feed</div><div className="v">{fp.last ? `${shortDate(fp.last)} · ${ago(fp.last, g.now)}` : <Val v={null} />}</div></div>
            <div className="info-item"><div className="k">Next</div><div className="v">{fp.paused ? 'Resting season' : longDate(fp.due)}</div></div>
            <div className="info-item full"><div className="k">Recommended type</div><div className="v"><Val v={sp?.care.fertilizer.type} /></div></div>
            <div className="info-item"><div className="k">Indicative dosage</div><div className="v"><Val v={sp?.care.fertilizer.dosage} /></div></div>
            <div className="info-item"><div className="k">Frequency</div><div className="v"><Val v={sp?.care.fertilizer.everyDays ? `Every ${sp.care.fertilizer.everyDays} days` : null} /></div></div>
            <div className="info-item full"><div className="k">Feeding period</div><div className="v"><Val v={monthsLabel(sp?.care.fertilizer.months, g.settings.hemisphere)} /> {sp?.care.fertilizer.months && <span className="faint" style={{ fontSize: 12.5 }}>· now: {MONTHS[g.now.getMonth()]}{sp.care.fertilizer.months.includes(northMonth(g.now, g.settings.hemisphere)) ? ' (in season)' : ' (rest)'}</span>}</div></div>
          </div>
          {fp.paused && <div className="notice" style={{ marginTop: 14 }}><Info size={15} /> Growth slows down outside the feeding period: fertiliser would accumulate as salts in the soil.</div>}
          <div className="row" style={{ marginTop: 18 }}>
            <button className="btn btn-primary" onClick={() => log(plant, 'fertilize')}><FlaskConical size={16} /> Fertilised</button>
          </div>
        </section>
      </div>

      <section className="care1">
        <PlantVisual plant={plant} className="care1-plant" />
        <div className="care1-sheet">
          <h3>Plant Care</h3>
          {OTHER_CARE.map((t) => {
            const on = !!plant.careEnabled[t];
            const plan = planFor(plant, t, g.ctx);
            const last = lastOf(t);
            const Icon = CARE_META[t].icon;
            const notRelevant = t === 'mist' && sp?.care.misting === false;
            return (
              <div key={t} className={cx('care1-row', !on && 'off')}>
                <span className="care1-ico"><Icon size={20} strokeWidth={1.5} /></span>
                <div className="grow">
                  <b>{CARE_META[t].label}</b>
                  <small>{on ? `${relDay(plan.due, g.now)}${plan.note ? ` · ${plan.note}` : ''}` : notRelevant ? 'Not useful for this species' : 'Not followed'}{last ? ` · last ${shortDate(last.date)}` : ''}</small>
                </div>
                <button className="care1-log" onClick={() => log(plant, t)} title={CARE_META[t].done} aria-label={`${CARE_META[t].done} — ${plant.name}`}><Check size={15} /></button>
                <Switch checked={on} onChange={(v) => enable(t, v)} label={`Follow ${CARE_META[t].label}`} />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ---------------------------- Reminders ---------------------------- */

function Reminders({ g }: { g: Garden }) {
  const reminders = useLiveQuery(() => db.reminders.toArray(), []) ?? [];
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const [perm, setPerm] = useState<string>(notificationsSupported() ? Notification.permission : 'unsupported');
  const enabled = g.settings.notifications.enabled;
  const enableNotifs = async () => {
    const p = await requestNotificationPermission();
    setPerm(p);
    if (p === 'granted') {
      await db.settings.update('me', { notifications: { ...g.settings.notifications, enabled: true } });
      toast({ title: 'Notifications enabled', icon: Bell });
    } else toast({ title: 'Notifications blocked', body: 'Allow them in your browser settings. In-app reminders still work.', icon: BellOff });
  };
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className={cx('notice', !(enabled && perm === 'granted') && 'warm')} style={{ alignItems: 'center' }}>
        {enabled && perm === 'granted' ? <Bell size={16} /> : <BellOff size={16} />}
        <span className="grow">
          {perm === 'unsupported' ? 'This browser does not support system notifications: reminders appear inside the app.'
            : enabled && perm === 'granted' ? 'System notifications are on. Reminders fire while Verdure is open in a tab.'
              : 'System notifications are off. Reminders will still appear inside the app.'}
        </span>
        {perm !== 'unsupported' && !(enabled && perm === 'granted') && <button className="btn btn-primary btn-sm" onClick={enableNotifs}>Enable</button>}
      </div>
      <div className="section-head" style={{ marginBottom: 0 }}>
        <h3 className="h2">Your reminders</h3>
        <button className="btn btn-gradient btn-sm" onClick={() => setOpen(true)}><Plus size={15} /> NEW REMINDER</button>
      </div>
      {reminders.length === 0 ? (
        <div className="card"><EmptyState art="zz" title="No reminder yet" body="Create custom reminders: choose the care, the plant, how often and at what time." action={<button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={15} /> New reminder</button>} /></div>
      ) : (
        <div className="card" style={{ padding: 8 }}>
          {reminders.map((r) => {
            const p = r.plantId ? g.plants.find((x) => x.id === r.plantId) : null;
            const next = nextOccurrence(r, g.now);
            return (
              <div key={r.id} className="task">
                <CareIcon type={r.type} size={42} />
                <div className="grow">
                  <div className="ttl">{CARE_META[r.type].task} · {p ? p.name : 'All plants'}</div>
                  <div className="meta">Every {r.everyDays === 1 ? 'day' : `${r.everyDays} days`} at {r.time} · next {diffDays(next, g.now) === 0 ? "today" : diffDays(next, g.now) === 1 ? "tomorrow" : `on ${shortDate(next)}`}</div>
                </div>
                <Switch checked={r.enabled} onChange={(v) => db.reminders.update(r.id, { enabled: v })} label="Enable reminder" />
                <button className="icon-btn" style={{ width: 38, height: 38 }} onClick={() => { db.reminders.delete(r.id); toast({ title: 'Reminder deleted', icon: Trash2 }); }} aria-label="Delete reminder"><Trash2 size={15} /></button>
              </div>
            );
          })}
        </div>
      )}
      <ReminderForm open={open} onClose={() => setOpen(false)} plants={g.plants} />
    </div>
  );
}

function ReminderForm({ open, onClose, plants }: { open: boolean; onClose: () => void; plants: Plant[] }) {
  const toast = useToast();
  const [type, setType] = useState<CareType>('water');
  const [plantId, setPlantId] = useState<string>('');
  const [every, setEvery] = useState('7');
  const [time, setTime] = useState('09:00');
  const [start, setStart] = useState(isoDate());
  const save = async () => {
    const r: Reminder = {
      id: uid(), type, plantId: plantId || null, everyDays: Math.max(1, parseInt(every, 10) || 1), time, startDate: start, enabled: true, createdAt: new Date().toISOString(),
    };
    await db.reminders.add(r);
    toast({ title: 'Reminder created', body: `First one: ${shortDate(nextOccurrence(r))} at ${time}`, icon: Bell });
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="New reminder" eyebrow="Care" size="narrow"
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Create reminder</button></>}>
      <div className="stack" style={{ gap: 16 }}>
        <label className="field"><span>Type of care</span>
          <select className="select" value={type} onChange={(e) => setType(e.target.value as CareType)}>
            {CARE_TYPES.map((t) => <option key={t} value={t}>{CARE_META[t].label}</option>)}
          </select>
        </label>
        <label className="field"><span>Plant</span>
          <select className="select" value={plantId} onChange={(e) => setPlantId(e.target.value)}>
            <option value="">All plants</option>
            {plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <div className="form-grid">
          <label className="field"><span>Every (days)</span><input className="input" inputMode="numeric" value={every} onChange={(e) => setEvery(e.target.value.replace(/\D/g, ''))} /></label>
          <label className="field"><span>Time</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <label className="field"><span>Starting</span><input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        {type === 'water' && <p className="faint" style={{ fontSize: 12.5, margin: 0 }}>Watering reminders invite you to check the soil, not to water blindly.</p>}
        <p className="faint" style={{ fontSize: 12.5, margin: 0 }}>Starts {weekdayDate(start)} · then every {Math.max(1, parseInt(every, 10) || 1)} day(s), {diffDays(start, new Date()) < 0 ? 'already running' : 'upcoming'}.</p>
      </div>
    </Modal>
  );
}
