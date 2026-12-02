import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Droplet, Leaf, Search, Sun, Thermometer, Waves, X } from 'lucide-react';
import { useGarden, toggleSpeciesPref, useSessionState } from '../hooks/data';
import { PlantVisual } from '../components/PlantVisual';
import { EmptyState, Heart } from '../components/ui';
import { CATEGORY_LABELS } from '../data/species';
import { PLANT_PHOTOS } from '../data/plantPhotos';
import { cx, fmtTempRange } from '../lib/format';
import { recommend } from '../services/recommend';
import type { Species, SpeciesPref } from '../types';

/* Discover — composition of image 3 (home screen): greeting header,
   lime pills, overview card with overflowing plant, 2-column cards. */

type View = 'all' | 'favorites' | 'wishlist';
const LIGHT = { low: 'Low', medium: 'Diffuse', 'bright-indirect': 'Bright', 'bright-direct': 'Sunny' } as const;
const HUM = { low: 'Dry', medium: 'Normal', high: 'Humid' } as const;
const DIFF = { easy: 'Easy', moderate: 'Medium', demanding: 'Expert' } as const;

export default function DiscoverPage() {
  const g = useGarden();
  const nav = useNavigate();
  const [q, setQ] = useSessionState('disc.q', '');
  const [searching, setSearching] = useState(() => !!q);
  const [view, setView] = useSessionState<View>('disc.view', 'all');
  const [cat, setCat] = useSessionState<string>('disc.cat', 'all');
  const name = g.settings.name.trim();
  const recs = useMemo(() => recommend(g.species, g.plants, g.locations, g.settings, g.prefsById), [g.species, g.plants, g.locations, g.settings, g.prefsById]);
  const pick = recs.find((r) => PLANT_PHOTOS[r.species.id]) ?? recs[0];
  const cats = useMemo(() => {
    const set = new Set(g.species.flatMap((s) => s.categories));
    return Object.keys(CATEGORY_LABELS).filter((c) => set.has(c));
  }, [g.species]);
  const wishCount = [...g.prefsById.values()].filter((p) => p.wishlist).length;
  const list = g.species
    .filter((s) => {
      const pref = g.prefsById.get(s.id);
      if (view === 'favorites' && !pref?.favorite) return false;
      if (view === 'wishlist' && !pref?.wishlist) return false;
      if (cat !== 'all' && !s.categories.includes(cat)) return false;
      const n = q.trim().toLowerCase();
      return !n || [s.commonName, s.scientificName, ...s.otherNames].some((x) => x.toLowerCase().includes(n));
    })
    // species with a real detoured photo first, as in the reference
    .sort((a, b) => Number(!!PLANT_PHOTOS[b.id]) - Number(!!PLANT_PHOTOS[a.id]) || a.commonName.localeCompare(b.commonName));
  const setPill = (v: View, c = 'all') => { setView(v); setCat(c); };
  const sp = pick?.species;

  return (
    <div className="page disc3">
      <header className="hello-row">
        <Link to="/profile" className="avatar-sm" aria-label="Profile">{name ? name[0].toUpperCase() : <Leaf size={20} />}</Link>
        <div className="grow">
          <div className="hello-sm">Hello 👋</div>
          <div className="hello-big">Discover plants</div>
        </div>
        <button className="circle-btn" onClick={() => { setSearching(!searching); if (searching) setQ(''); }} aria-label={searching ? 'Close search' : 'Search a plant'}>
          {searching ? <X size={19} /> : <Search size={19} strokeWidth={1.7} />}
        </button>
        <button className="circle-btn" onClick={() => setPill('wishlist')} aria-label="Plants to buy">
          <Bookmark size={19} strokeWidth={1.7} />{wishCount > 0 && <i className="dot-alert green" />}
        </button>
      </header>

      {searching && (
        <div className="search-row">
          <div className="search grow">
            <Search size={18} />
            <input className="input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a plant by name" aria-label="Search a plant by name" />
          </div>
        </div>
      )}

      <div className="pill-tabs">
        <button className={cx(view === 'all' && cat === 'all' && 'active')} onClick={() => setPill('all')}>All</button>
        <button className={cx(view === 'favorites' && 'active')} onClick={() => setPill('favorites')}>Favourites</button>
        <button className={cx(view === 'wishlist' && 'active')} onClick={() => setPill('wishlist')}>To buy</button>
        {cats.map((c) => <button key={c} className={cx(view === 'all' && cat === c && 'active')} onClick={() => setPill('all', c)}>{CATEGORY_LABELS[c]}</button>)}
      </div>

      {sp && view === 'all' && cat === 'all' && !q && (
        <section className="overview-card disc-ov" onClick={() => nav(`/discover/${sp.id}`)} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && nav(`/discover/${sp.id}`)}>
          <div className="ov-text">
            <h3>Picked For Your Home</h3>
            <p>{sp.commonName}</p>
            <div className="mini-tiles">
              <div className="mini-tile"><Sun size={14} className="ic-orange" /><span>Light</span><b>{sp.light.level ? LIGHT[sp.light.level] : '—'}</b></div>
              <div className="mini-tile"><Waves size={14} className="ic-blue" /><span>Humid</span><b>{sp.humidity.level ? HUM[sp.humidity.level] : '—'}</b></div>
              <div className="mini-tile"><Thermometer size={14} className="ic-orange" /><span>Temp</span><b>{fmtTempRange(sp.temperature.idealMinC, sp.temperature.idealMaxC, g.settings)?.replace(' ', '') ?? '—'}</b></div>
            </div>
          </div>
          <div className="overview-plant"><PlantVisual plant={{ speciesId: sp.id }} /></div>
        </section>
      )}

      <section className="home-sec">
        <div className="sec-head">
          <h2>{view === 'favorites' ? 'Favourites' : view === 'wishlist' ? 'Plants To Buy' : cat !== 'all' ? CATEGORY_LABELS[cat] : 'Popular Plants'}</h2>
          <span className="faint" style={{ fontSize: 13, fontWeight: 600 }}>{list.length} species</span>
        </div>
        {list.length ? (
          <div className="cards3 disc-grid">
            {list.map((s) => <SpeciesCard3 key={s.id} sp={s} pref={g.prefsById.get(s.id)} owned={g.plants.some((p) => p.speciesId === s.id)} />)}
          </div>
        ) : (
          <EmptyState art={view === 'wishlist' ? 'zz' : 'pothos'} title={view === 'favorites' ? 'No favourites yet' : view === 'wishlist' ? 'Your wishlist is empty' : 'No species found'}
            body={view === 'favorites' ? 'Tap the heart on any plant to keep it here.' : view === 'wishlist' ? 'Open a plant and choose "Add to my wishlist" to plan your next purchase.' : 'Try another name or category.'} />
        )}
      </section>
    </div>
  );
}

function SpeciesCard3({ sp, pref, owned }: { sp: Species; pref?: SpeciesPref; owned: boolean }) {
  const nav = useNavigate();
  const range = sp.care.water.intervalDays;
  const open = () => nav(`/discover/${sp.id}`);
  return (
    <article className="card3" onClick={open} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open()}>
      <div className="card3-media">
        <PlantVisual plant={{ speciesId: sp.id }} />
        <div className="card3-heart"><Heart on={!!pref?.favorite} onToggle={() => toggleSpeciesPref(sp.id, 'favorite')} size="sm" /></div>
      </div>
      <div className="card3-stats">
        <span><Sun size={13} className="ic-orange" /> {sp.light.level ? LIGHT[sp.light.level] : '—'}</span>
        <span><Droplet size={13} className="ic-blue" /> {range ? `${range[0]}–${range[1]}d` : '—'}</span>
      </div>
      <div className="card3-name">{sp.commonName}</div>
      <div className="card3-row">
        <span className="card3-loc">{owned ? 'In my plants' : sp.scientificName}</span>
        <span className={cx('card3-pill', pref?.wishlist && 'check')}>{pref?.wishlist ? 'To buy' : sp.difficulty ? DIFF[sp.difficulty] : '—'}</span>
      </div>
    </article>
  );
}
