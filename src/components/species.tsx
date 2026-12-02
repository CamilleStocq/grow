import { useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle, ChevronLeft, Leaf as LeafIcon, ChevronRight, Droplet, Gauge, Info, Leaf, PawPrint, Ruler, Sprout, Sun, Thermometer, Waves,
} from 'lucide-react';
import type { ArtForm, PotColor, Settings, Species } from '../types';
import { photoFor } from '../data/plantPhotos';
import { Val } from './ui';
import { LIGHT_LABEL, cx, fmtTemp, fmtTempRange } from '../lib/format';

/* ---------------- Carousel ---------------- */

export type Slide =
  | { kind: 'img'; url: string; credit?: string; page?: string; key: string }
  | { kind: 'art'; form: ArtForm; pot: PotColor; seed: number; key: string }
  | { kind: 'cut'; url: string; key: string };

export function Carousel({ slides, loading }: { slides: Slide[]; loading?: boolean }) {
  const [i, setI] = useState(0);
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const list = slides.filter((s) => !failed.has(s.key));
  const idx = Math.min(i, Math.max(0, list.length - 1));
  const go = (n: number) => setI((n + list.length) % list.length);
  const startX = useRef<number | null>(null);
  return (
    <div>
      <div
        className="carousel"
        onPointerDown={(e) => (startX.current = e.clientX)}
        onPointerUp={(e) => {
          if (startX.current == null) return;
          const dx = e.clientX - startX.current;
          if (Math.abs(dx) > 40) go(idx + (dx < 0 ? 1 : -1));
          startX.current = null;
        }}
      >
        <div className="track" style={{ transform: `translateX(-${idx * 100}%)` }}>
          {list.map((s) => (
            <div key={s.key} className={cx('slide', s.kind !== 'img' && 'art')}>
              {s.kind === 'cut' ? (
                <img src={s.url} alt="" draggable={false} style={{ objectFit: 'contain', width: '82%', height: '82%' }} />
              ) : s.kind === 'img' ? (
                <>
                  <img src={s.url} alt="" draggable={false} loading="lazy" onError={() => setFailed((f) => new Set(f).add(s.key))} />
                  {s.credit && (
                    <a className="credit" href={s.page} target="_blank" rel="noreferrer">Photo · {s.credit}</a>
                  )}
                </>
              ) : (
                <span className="plant-ph big"><LeafIcon size={40} strokeWidth={1.3} /></span>
              )}
            </div>
          ))}
        </div>
        {loading && <div className="skeleton" style={{ position: 'absolute', top: 16, right: 16, width: 90, height: 24, borderRadius: 99, opacity: 0.7 }} />}
        {list.length > 1 && (
          <>
            <button className="icon-btn nav-arrow prev" onClick={() => go(idx - 1)} aria-label="Previous photo"><ChevronLeft size={18} /></button>
            <button className="icon-btn nav-arrow next" onClick={() => go(idx + 1)} aria-label="Next photo"><ChevronRight size={18} /></button>
          </>
        )}
      </div>
      {list.length > 1 && (
        <>
          <div className="dots">
            {list.map((s, n) => <button key={s.key} className={cx(n === idx && 'active')} onClick={() => setI(n)} aria-label={`Photo ${n + 1}`} />)}
          </div>
          <div className="thumbs hide-mobile">
            {list.map((s, n) => (
              <button key={s.key} className={cx(n === idx && 'active')} onClick={() => setI(n)} aria-label={`Show photo ${n + 1}`}>
                {s.kind !== 'art' ? <img src={s.url} alt="" loading="lazy" style={s.kind === 'cut' ? { objectFit: 'contain' } : undefined} /> : <span className="plant-ph"><LeafIcon size={20} /></span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- Species sheet ---------------- */

const DIFF_LABEL = { easy: 'Easy', moderate: 'Moderate', demanding: 'Demanding' } as const;
const GROWTH_LABEL = { slow: 'Slow', moderate: 'Moderate', fast: 'Fast' } as const;

function Item({ k, v, full, icon }: { k: string; v: ReactNode | null | undefined; full?: boolean; icon?: ReactNode }) {
  return (
    <div className={cx('info-item', full && 'full')}>
      <div className="k">{icon}{k}</div>
      <div className="v"><Val v={v} /></div>
    </div>
  );
}

export function QuickStats({ sp, settings }: { sp: Species | null; settings: Settings }) {
  const water = sp?.care.water.intervalDays;
  return (
    <div className="quick-stats">
      <div className="quick-stat"><Sun size={18} strokeWidth={1.6} /><div className="k">Light</div><div className="v"><Val v={sp?.light.level ? LIGHT_LABEL[sp.light.level] : null} /></div></div>
      <div className="quick-stat"><Droplet size={18} strokeWidth={1.6} /><div className="k">Watering</div><div className="v"><Val v={water ? `${water[0]}–${water[1]} days` : null} /></div></div>
      <div className="quick-stat"><Thermometer size={18} strokeWidth={1.6} /><div className="k">Temperature</div><div className="v"><Val v={sp ? fmtTempRange(sp.temperature.idealMinC, sp.temperature.idealMaxC, settings) : null} /></div></div>
      <div className="quick-stat"><Gauge size={18} strokeWidth={1.6} /><div className="k">Difficulty</div><div className="v"><Val v={sp?.difficulty ? DIFF_LABEL[sp.difficulty] : null} /></div></div>
    </div>
  );
}

const SECTIONS = [
  { id: 'botany', label: 'Botany' },
  { id: 'environment', label: 'Environment' },
  { id: 'growth', label: 'Development' },
  { id: 'know', label: 'Good to know' },
  { id: 'tips', label: 'Pro tips' },
];

export function SpeciesSheet({ sp, settings, extraTop }: { sp: Species | null; settings: Settings; extraTop?: ReactNode }) {
  const scrollTo = (id: string) => document.getElementById('sec-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const tox = sp?.toxicity.pets;
  return (
    <div>
      <div className="sticky-tabs">
        <div className="chips scroll" style={{ margin: 0, padding: 0 }}>
          {SECTIONS.map((s) => <button key={s.id} className="chip" onClick={() => scrollTo(s.id)}>{s.label}</button>)}
        </div>
      </div>
      {extraTop}
      {!sp && (
        <div className="notice warm" style={{ marginTop: 12 }}>
          <Info size={16} />
          <span>This species is not in the botanical database, so its characteristics are unknown. Link it to a species (Edit) to get reliable care information.</span>
        </div>
      )}
      <section className="info-section" id="sec-botany" style={{ scrollMarginTop: 80 }}>
        <h3 className="h3"><Leaf size={18} strokeWidth={1.5} /> Botanical profile</h3>
        <div className="info-grid">
          <Item k="Common name" v={sp?.commonName} />
          <Item k="Scientific name" v={sp && <span className="sci">{sp.scientificName}</span>} />
          <Item k="Family" v={sp?.family} />
          <Item k="Origin" v={sp?.origin} />
          <Item k="Plant type" v={sp?.plantType} />
          <Item k="Adult size (indoors)" v={sp?.adultSize} />
          <Item k="Growth rate" v={sp?.growthRate ? GROWTH_LABEL[sp.growthRate] : null} />
          <Item k="Indicative lifespan" v={sp?.lifespan} />
        </div>
      </section>
      <section className="info-section" id="sec-environment" style={{ scrollMarginTop: 80 }}>
        <h3 className="h3"><Sun size={18} strokeWidth={1.5} /> Environment</h3>
        <div className="info-grid">
          <Item k="Ideal exposure" v={sp?.light.ideal} full />
          <Item k="Light needed" v={sp?.light.level ? LIGHT_LABEL[sp.light.level] : null} />
          <Item k="Tolerates down to" v={sp?.light.minLevel ? LIGHT_LABEL[sp.light.minLevel] : null} />
          <Item k="Direct sun" v={sp?.light.directSun} full />
          <Item k="Ideal temperature" icon={<Thermometer size={12} />} v={sp ? fmtTempRange(sp.temperature.idealMinC, sp.temperature.idealMaxC, settings) : null} />
          <Item k="Minimum" v={sp?.temperature.minC != null ? fmtTemp(sp.temperature.minC, settings) : null} />
          <Item k="Humidity" icon={<Waves size={12} />} v={sp?.humidity.text} />
          <Item k="Draughts" v={sp?.draughts} />
        </div>
      </section>
      <section className="info-section" id="sec-growth" style={{ scrollMarginTop: 80 }}>
        <h3 className="h3"><Sprout size={18} strokeWidth={1.5} /> Development</h3>
        <div className="info-grid">
          <Item k="Maximum size" icon={<Ruler size={12} />} v={sp?.maxSize} />
          <Item k="Growth period" v={sp?.development.growthPeriod} />
          <Item k="Roots" v={sp?.development.roots} />
          <Item k="Stake or pole" v={sp?.development.support} />
          <Item k="For bigger leaves" v={sp?.development.biggerLeaves} full />
          <Item k="For a denser plant" v={sp?.development.denser} full />
        </div>
      </section>
      <section className="info-section" id="sec-know" style={{ scrollMarginTop: 80 }}>
        <h3 className="h3"><Info size={18} strokeWidth={1.5} /> Good to know</h3>
        <div className="info-grid">
          <Item k="Pets" icon={<PawPrint size={12} />} v={
            <span className="stack" style={{ gap: 6 }}>
              <span>{tox ? <span className={cx('tag', tox === 'non-toxic' ? '' : 'terra')}>{tox === 'non-toxic' ? 'Non-toxic' : tox === 'toxic' ? 'Toxic' : 'Mildly toxic'}</span> : <span className="tag line">Unknown</span>}</span>
              {sp?.toxicity.text && <span className="muted" style={{ fontSize: 13.5 }}>{sp.toxicity.text}</span>}
            </span>
          } />
          <Item k="Care difficulty" v={sp?.difficulty ? DIFF_LABEL[sp.difficulty] : null} />
          <Item k="Common pests & diseases" full v={sp?.pests?.length ? <span className="chips">{sp.pests.map((p) => <span key={p} className="tag line">{p}</span>)}</span> : null} />
          <Item k="Signs of thirst" v={sp?.signs.underwater} />
          <Item k="Signs of overwatering" v={sp?.signs.overwater} />
        </div>
        <div className="card card-pad" style={{ marginTop: 22 }}>
          <div className="label" style={{ marginBottom: 12, display: 'flex', gap: 6, alignItems: 'center' }}><AlertTriangle size={14} /> Common problems & solutions</div>
          {sp?.problems?.length ? sp.problems.map((p) => (
            <div className="problem" key={p.problem}><b>{p.problem}</b><span className="muted">{p.solution}</span></div>
          )) : <Val v={null} />}
        </div>
      </section>
      <section className="info-section" id="sec-tips" style={{ scrollMarginTop: 80 }}>
        <div className="tips">
          <img src={photoFor('monstera-deliciosa')?.src} alt="" className="leafy" />
          <div className="eyebrow">Pro tips</div>
          <h3 className="h2" style={{ color: '#f3f1e8', marginTop: 6 }}>Help it <em style={{ color: 'var(--sage-200)' }}>thrive</em></h3>
          {sp?.proTips?.length ? (
            <ol>{sp.proTips.map((t) => <li key={t}>{t}</li>)}</ol>
          ) : (
            <p style={{ opacity: 0.7, marginBottom: 0 }}>No specific tips available for this species yet.</p>
          )}
        </div>
      </section>
      <p className="faint" style={{ fontSize: 12, marginTop: 8 }}>
        Source: {sp?.source === 'perenual' ? 'Perenual plant database' : 'Verdure curated reference'} · Values are indicative. Missing data is marked "Unknown" and never estimated.
      </p>
    </div>
  );
}
