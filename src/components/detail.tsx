import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, Info } from 'lucide-react';
import type { Settings, Species } from '../types';
import { Carousel, type Slide } from './species';
import { cx, fmtTempRange } from '../lib/format';

/* Layout shared by the plant sheet and the species sheet:
   tinted top area (back · title · actions), large plant with a column
   of key specs on its right, then a white sheet with the details. */

export function DetailLayout({
  title, onBack, actions, slides, loading, specs, children, footer,
}: {
  title: string; onBack: () => void; actions?: ReactNode; slides: Slide[]; loading?: boolean;
  specs: { label: string; value: string | null }[]; children: ReactNode; footer?: ReactNode;
}) {
  return (
    <div className="page d3">
      <div className="d3-top">
        <div className="d3-bar">
          <button className="circle-btn" onClick={onBack} aria-label="Back"><ChevronLeft size={20} strokeWidth={1.8} /></button>
          <h2>{title}</h2>
          <div className="row" style={{ gap: 8 }}>{actions}</div>
        </div>
        <div className="d3-hero">
          <div className="d3-visual"><Carousel slides={slides} loading={loading} /></div>
          <dl className="d3-specs">
            {specs.map((s) => (
              <div key={s.label}>
                <dt>{s.label}</dt>
                <dd className={cx(!s.value && 'unknown')}>{s.value ?? 'Unknown'}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="d3-sheet">
        {children}
        {footer && <div className="d3-footer">{footer}</div>}
      </div>
    </div>
  );
}

const SIZE = { small: 'Small', medium: 'Medium', large: 'Large' } as const;
const HUM = { low: 'Low', medium: 'Medium', high: 'High' } as const;
const LIGHT = { low: 'Low', medium: 'Diffuse', 'bright-indirect': 'Bright', 'bright-direct': 'Direct sun' } as const;

export function speciesSpecs(sp: Species | null, settings: Settings) {
  return [
    { label: 'Size', value: sp?.sizeClass ? SIZE[sp.sizeClass] : null },
    { label: 'Humidity', value: sp?.humidity.level ? HUM[sp.humidity.level] : null },
    { label: 'Light', value: sp?.light.level ? LIGHT[sp.light.level] : null },
    { label: 'Temperature', value: sp ? fmtTempRange(sp.temperature.idealMinC, sp.temperature.idealMaxC, settings) : null },
  ];
}

export function MetaRow({ items }: { items: { icon: ReactNode; text: string }[] }) {
  return (
    <div className="d3-meta">
      {items.map((it, i) => <span key={i}>{it.icon}{it.text}</span>)}
    </div>
  );
}

export function ReadMore({ text, more }: { text: string; more?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const short = text.length > 190 && !open ? text.slice(0, 180).replace(/\s+\S*$/, '') + '…' : text;
  return (
    <div className="d3-desc">
      <p>
        {short}{' '}
        {(text.length > 190 || more) && <button className="read-more" onClick={() => setOpen(!open)}>{open ? 'Read less' : 'Read more'}</button>}
      </p>
      {open && more}
    </div>
  );
}

export function HowToWater({ sp, interval, thumbs }: { sp: Species | null; interval: number; thumbs: string[] }) {
  return (
    <section className="d3-block">
      <h3>How to water</h3>
      <p className="d3-p">
        {sp?.care.water.checkHint ? `${sp.care.water.checkHint}. ` : 'No watering data for this species — always check the soil first. '}
        {sp?.care.water.method ?? ''}
      </p>
      <p className="d3-note">If the soil is still wet — choose “Still moist”, we will remind you again in {Math.max(1, Math.round(interval / 4))} day{Math.round(interval / 4) > 1 ? 's' : ''}.</p>
      {thumbs.length > 0 && (
        <div className="d3-thumbs">
          {thumbs.slice(0, 3).map((u) => <div key={u}><img src={u} alt="" loading="lazy" onError={(e) => (e.currentTarget.parentElement!.style.display = 'none')} /></div>)}
        </div>
      )}
    </section>
  );
}

export function MoreDetails({ children, label = 'More Details' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="d3-more">
      <button className="d3-more-btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>Botanical sheet</span>
        <span className="accent">{label} <ChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform .3s' }} /></span>
      </button>
      {open && <div className="d3-more-body">{children}</div>}
      {!open && <p className="faint" style={{ fontSize: 12.5, margin: '6px 0 0', display: 'flex', gap: 6, alignItems: 'center' }}><Info size={13} /> Origin, environment, development, toxicity, pests, problems & pro tips.</p>}
    </section>
  );
}
