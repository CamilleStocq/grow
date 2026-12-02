import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CloudSun, Droplet, Leaf, Plus, Search, SlidersHorizontal, Snowflake, Sparkles, Sun, Thermometer, Flower2 } from 'lucide-react';
import { useGarden, useMedia, useSessionState } from '../hooks/data';
import { PlantVisual } from '../components/PlantVisual';
import { TaskRow } from '../components/care';
import { Card3 } from '../components/homeCards';
import Dashboard from './Dashboard';
import { useToast } from '../components/ui';
import { PlantForm } from '../components/PlantForm';
import { InstallCard } from '../components/InstallCard';
import { cx, fmtTemp, plural } from '../lib/format';
import { plantStatus, seasonOf } from '../services/care';
import { addSampleCollection } from '../db/seed';

export default function HomePage() {
  const g = useGarden();
  const nav = useNavigate();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [tab, setTab] = useSessionState<string>('home.tab', 'all');
  const name = g.settings.name.trim();
  const season = seasonOf(g.now, g.settings.hemisphere);
  const SeasonIcon = season === 'winter' ? Snowflake : season === 'summer' ? Sun : season === 'spring' ? Flower2 : CloudSun;
  const urgent = g.tasks.filter((t) => t.bucket === 'overdue' || t.bucket === 'today');
  const happy = g.plants.filter((p) => plantStatus(g.tasksByPlant.get(p.id) ?? []).tone === 'good').length;
  const usedLocations = g.locations.filter((l) => g.plants.some((p) => p.locationId === l.id));
  const shown = useMemo(
    () => [...g.plants].filter((p) => tab === 'all' || p.locationId === tab).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [g.plants, tab],
  );
  const hero = useMemo(() => [...g.plants].sort((a, b) => Number(b.favorite) - Number(a.favorite))[0], [g.plants]);
  const wide = useMedia('(min-width: 1100px)');
  if (wide) return <Dashboard g={g} />;

  return (
    <div className="page home">
      <header className="hello-row">
        <Link to="/profile" className="avatar-sm" aria-label="Profile">{name ? name[0].toUpperCase() : <Leaf size={20} />}</Link>
        <div className="grow">
          <div className="hello-sm">Hello 👋</div>
          <div className="hello-big">Hi {name || 'there'}</div>
        </div>
        <Link to="/care" className="circle-btn" aria-label="Today's care">
          <Bell size={19} strokeWidth={1.7} />
          {urgent.length > 0 && <i className="dot-alert" />}
        </Link>
        <span className="circle-btn" title={season}><SeasonIcon size={19} strokeWidth={1.7} /></span>
      </header>

      <div className="search-row">
        <form className="search grow" onSubmit={(e) => { e.preventDefault(); nav(`/plants?q=${encodeURIComponent(q)}`); }}>
          <Search size={18} />
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search your plants" />
        </form>
        <Link to="/discover" className="square-btn" aria-label="Filters & discover"><SlidersHorizontal size={18} strokeWidth={1.7} /></Link>
      </div>

      <div className="pill-tabs">
        <button className={cx(tab === 'all' && 'active')} onClick={() => setTab('all')}>All</button>
        {usedLocations.map((l) => <button key={l.id} className={cx(tab === l.id && 'active')} onClick={() => setTab(l.id)}>{l.name}</button>)}
      </div>

      <div className="install-slot"><InstallCard dismissible /></div>

      {g.plants.length === 0 ? (
        <section className="overview-card empty-welcome">
          <div className="ov-text">
            <h3>Your shelves are waiting</h3>
            <p>Add the plants you own: pick the species and Verdure fills in light, watering, feeding and growth advice.</p>
            <div className="row wrap" style={{ gap: 10, marginTop: 16 }}>
              <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Add my first plant</button>
              <button className="btn btn-ghost" onClick={async () => { const n = await addSampleCollection(); toast({ title: `${n} sample plants added` }); }}><Sparkles size={15} /> Sample collection</button>
            </div>
          </div>
          <div className="overview-plant"><PlantVisual plant={{ speciesId: 'ficus-elastica' }} /></div>
        </section>
      ) : (
        <>
          <section className="overview-card">
            <div className="ov-text">
              <h3>Your Plants Overview</h3>
              <p>{plural(g.plants.length, 'plant')} · {season[0].toUpperCase() + season.slice(1)}</p>
              <div className="mini-tiles">
                <div className="mini-tile"><Droplet size={14} className="ic-blue" /><span>Water</span><b>{urgent.length}</b></div>
                <div className="mini-tile"><Leaf size={14} className="ic-green" /><span>Happy</span><b>{Math.round((happy / g.plants.length) * 100)}%</b></div>
                <div className="mini-tile"><Thermometer size={14} className="ic-orange" /><span>Temp</span><b>{fmtTemp(g.settings.homeTempC, g.settings).replace(' ', '')}</b></div>
              </div>
            </div>
            {hero && <Link to={`/plants/${hero.id}`} className="overview-plant"><PlantVisual plant={hero} /></Link>}
          </section>

          <section className="home-sec">
            <div className="sec-head">
              <h2>Latest Additions</h2>
              <Link to="/plants">See all</Link>
            </div>
            <div className="cards3">
              {shown.slice(0, 4).map((p) => <Card3 key={p.id} plant={p} g={g} onOpen={() => nav(`/plants/${p.id}`)} />)}
              {!shown.length && <p className="faint">No plant in this place.</p>}
            </div>
          </section>

          <section className="home-sec">
            <div className="sec-head">
              <h2>Today's Care</h2>
              <Link to="/care">See all</Link>
            </div>
            <div className="task-list">
              {urgent.slice(0, 6).map((t) => <TaskRow key={t.id} task={t} now={g.now} />)}
              {!urgent.length && <div className="calm-row"><Leaf size={18} /> All caught up — nothing to do today.</div>}
            </div>
          </section>
        </>
      )}
      <PlantForm open={adding} onClose={() => setAdding(false)} onSaved={(p) => nav(`/plants?added=${p.id}`)} />
    </div>
  );
}

