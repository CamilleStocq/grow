import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Bell, FlaskConical, Layers, Leaf, Search, Sprout, Sun, Waves } from 'lucide-react';
import { speciesOf, type Garden } from '../hooks/data';
import { PlantVisual } from '../components/PlantVisual';
import { TaskRow, dueLabel } from '../components/care';
import { Card3, GrowthCard } from '../components/homeCards';
import { photoFor } from '../data/plantPhotos';
import { DAY, LIGHT_LABEL, cx, relDay } from '../lib/format';
import { fertilizerPlan, plantStatus, waterPlan } from '../services/care';

/* Desktop home — composition of image 5: top bar, headline, giant plant
   with annotation callouts and a magnifier, right column of cards. */

export default function Dashboard({ g }: { g: Garden }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const name = g.settings.name.trim();
  const hero = useMemo(() => [...g.plants].sort((a, b) => Number(b.favorite) - Number(a.favorite))[0], [g.plants]);
  const sp = hero ? speciesOf(g, hero) : null;
  const wp = hero ? waterPlan(hero, g.ctx) : null;
  const fp = hero ? fertilizerPlan(hero, g.ctx) : null;
  const status = hero ? plantStatus(g.tasksByPlant.get(hero.id) ?? []) : null;
  const urgent = g.tasks.filter((t) => t.bucket === 'overdue' || t.bucket === 'today');
  const photo = hero ? photoFor(hero.speciesId, hero.art)?.src : photoFor('dracaena-marginata')?.src;

  // care activity per day over 60 days (waveform)
  const wave = useMemo(() => {
    const days = Array.from({ length: 60 }, () => 0);
    for (const e of g.events) {
      const age = Math.floor((g.now.getTime() - new Date(e.date).getTime()) / DAY);
      if (age >= 0 && age < 60) days[59 - age] += 1;
    }
    return days;
  }, [g.events, g.now]);
  const maxW = Math.max(1, ...wave);
  const actions30 = wave.slice(30).reduce((a, b) => a + b, 0);

  return (
    <div className="page dash5">
      <header className="dash-top">
        <Link to="/" className="dash-logo"><Sprout size={26} strokeWidth={1.8} /> Verdure</Link>
        <Link to="/care" className="dash-pill">Care plan</Link>
        <Link to="/plants" className="dash-pill"><i /> My Plants</Link>
        <span className="grow" />
        <form className="dash-search" onSubmit={(e) => { e.preventDefault(); nav(`/plants?q=${encodeURIComponent(q)}`); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search..." aria-label="Search your plants" />
          <Search size={17} />
        </form>
        <Link to="/care" className="circle-btn" aria-label="Today's care"><Bell size={18} />{urgent.length > 0 && <i className="dot-alert green" />}</Link>
        <Link to="/profile" className="dash-avatar" aria-label="Profile">{name ? name[0].toUpperCase() : <Leaf size={18} />}</Link>
      </header>

      <div className="dash-main">
        <section className="dash-hero">
          <h1>Where Your Plants<br />Meet Better Care</h1>
          <p>Personal insights for smarter plant care.</p>
          {hero ? (
            <div className="dash-stage">
              <Link to={`/plants/${hero.id}`} className="dash-plant" aria-label={`Open ${hero.name}`}><PlantVisual plant={hero} /></Link>
              {photo && <div className="dash-lens" style={{ backgroundImage: `url(${photo})` }}><i /><i /></div>}
              <div className="callout c1"><span className="dot" /><span className="line" /><div><b>{wp ? dueLabel(wp.due, g.now) : '—'} • {wp && wp.due <= g.now ? 'Check' : 'Planned'}</b><small>Soil check</small></div></div>
              <div className="callout c2"><span className="dot" /><span className="line" /><div><b>{sp?.light.level ? LIGHT_LABEL[sp.light.level] : 'Unknown'} • Light</b><small>{hero.name}</small></div></div>
              <div className="callout c3"><span className="dot" /><span className="line" /><div><b>{status?.label}</b><small>Plant status</small></div></div>
            </div>
          ) : (
            <div className="dash-stage empty">
              <div className="dash-plant"><PlantVisual plant={{ speciesId: 'dracaena-marginata' }} /></div>
              <div className="callout c1"><span className="dot" /><span className="line" /><div><b>Add your first plant</b><small><Link to="/scan">Scan it</Link> or <Link to="/plants?add=1">add it</Link></small></div></div>
            </div>
          )}
        </section>

        <aside className="dash-side">
          <GrowthCard g={g} />
          <section className="dash-card">
            <div className="dash-card-head">
              <div><h3>Plant Details</h3><p>{hero ? `${hero.name} · current conditions` : 'Current conditions'}</p></div>
              {hero && <Link to={`/plants/${hero.id}`} className="arrow-circle" aria-label="Open plant"><ArrowUpRight size={17} /></Link>}
            </div>
            <div className="tiles4">
              <div className="t-yellow"><span><Sun size={15} /> Light Condition</span><small>{sp?.light.level ? LIGHT_LABEL[sp.light.level] : 'Unknown'}</small></div>
              <div className="t-peach"><span><Waves size={15} /> Humidity Level</span><small>{sp?.humidity.text ?? 'Unknown'}</small></div>
              <div className="t-grey"><span><Layers size={15} /> Soil Check</span><small>{wp ? (wp.due <= g.now ? 'Check today' : relDay(wp.due, g.now)) : '—'}</small></div>
              <div className="t-green"><span><FlaskConical size={15} /> Fertilisation Status</span><small>{fp ? (fp.paused ? 'Resting season' : dueLabel(fp.due, g.now)) : '—'}</small></div>
            </div>
          </section>
          <section className="dash-card mint">
            <div className="dash-card-head">
              <div><h3>Plant Monitored</h3><p>Care activity · last 60 days</p></div>
              <Link to="/care" className="arrow-circle" aria-label="Care plan"><ArrowUpRight size={17} /></Link>
            </div>
            <div className="wave">
              {wave.map((n, i) => <i key={i} className={cx(i >= 30 && 'recent')} style={{ height: `${12 + (n / maxW) * 88}%` }} />)}
            </div>
            <div className="wave-foot"><b>{actions30}</b> actions · 30 d <span className="grow" /> {g.plants.length} plants</div>
          </section>
        </aside>
      </div>

      {g.plants.length > 0 && (
        <div className="dash-more">
          <section>
            <div className="sec-head"><h2>Today's Care</h2><Link to="/care">See all</Link></div>
            <div className="task-list">
              {urgent.slice(0, 6).map((t) => <TaskRow key={t.id} task={t} now={g.now} />)}
              {!urgent.length && <div className="calm-row"><Leaf size={18} /> All caught up — nothing to do today.</div>}
            </div>
          </section>
          <section>
            <div className="sec-head"><h2>Latest Additions</h2><Link to="/plants">See all</Link></div>
            <div className="cards3 four">
              {[...g.plants].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4).map((p) => <Card3 key={p.id} plant={p} g={g} onOpen={() => nav(`/plants/${p.id}`)} />)}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
