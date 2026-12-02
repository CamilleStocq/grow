import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Droplet, Mic, Plus, Search, Sparkles } from 'lucide-react';
import { useGarden, speciesOf, togglePlantFavorite, useSessionState, type Garden } from '../hooks/data';
import { PlantVisual } from '../components/PlantVisual';
import { EmptyState, Heart, useToast } from '../components/ui';
import { PlantForm } from '../components/PlantForm';
import { addSampleCollection } from '../db/seed';
import { cx, diffDays, longDate } from '../lib/format';
import type { Plant } from '../types';

type SpeechCtor = new () => { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start: () => void };
const Speech: SpeechCtor | undefined = typeof window !== 'undefined'
  ? ((window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor }).SpeechRecognition
    ?? (window as unknown as { webkitSpeechRecognition?: SpeechCtor }).webkitSpeechRecognition)
  : undefined;

export default function PlantsPage() {
  const g = useGarden();
  const nav = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useSessionState('plants.q', '');
  const [loc, setLoc] = useSessionState<string>('plants.loc', 'all');
  const [listening, setListening] = useState(false);
  const [justAdded, setJustAdded] = useState<string | null>(null);

  useEffect(() => {
    const add = params.get('add');
    const query = params.get('q');
    const added = params.get('added') ?? sessionStorage.getItem('vd:lastAdded');
    if (add === '1') setAdding(true);
    if (query != null) { setQ(query); setLoc('all'); }
    if (added) {
      setJustAdded(added);
      sessionStorage.removeItem('vd:lastAdded');
      setTimeout(() => setJustAdded(null), 1500);
    }
    if (add || query != null || params.get('added')) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return g.plants.filter((p) => {
      if (loc === 'fav' && !p.favorite) return false;
      if (loc !== 'all' && loc !== 'fav' && p.locationId !== loc) return false;
      if (!n) return true;
      const sp = speciesOf(g, p);
      return [p.name, p.customSpecies, sp?.commonName, sp?.scientificName].some((s) => s?.toLowerCase().includes(n));
    });
  }, [g, q, loc]);
  const usedLocations = g.locations.filter((l) => g.plants.some((p) => p.locationId === l.id));

  const listen = () => {
    if (!Speech) return;
    const r = new Speech();
    r.lang = navigator.language || 'en-GB';
    r.interimResults = false;
    r.onresult = (e) => setQ(e.results[0][0].transcript.replace(/\.$/, ''));
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  };

  return (
    <div className="page plants1">
      <header className="p1-head">
        <h1 className="p1-title"><span>My</span>Plants</h1>
        <button className="p1-add" onClick={() => setAdding(true)} aria-label="Add a plant" title="Add a plant"><Plus size={22} strokeWidth={1.6} /></button>
      </header>

      <div className="p1-search">
        <Search size={20} strokeWidth={1.6} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search your plants" />
        {Speech && (
          <button className={cx('p1-mic', listening && 'on')} onClick={listen} aria-label="Search by voice" title="Search by voice"><Mic size={19} strokeWidth={1.6} /></button>
        )}
      </div>

      <div className="p1-tabs">
        <button className={cx(loc === 'all' && 'active')} onClick={() => setLoc('all')}>All</button>
        <button className={cx(loc === 'fav' && 'active')} onClick={() => setLoc('fav')}>Favourites</button>
        {usedLocations.map((l) => <button key={l.id} className={cx(loc === l.id && 'active')} onClick={() => setLoc(l.id)}>{l.name}</button>)}
      </div>

      {g.plants.length === 0 ? (
        <div className="p1-empty">
          <EmptyState art="pilea" pot="terracotta" title="No plant yet" body="Add your first plant: choose its species, take a photo — its background is removed automatically."
            action={<div className="row wrap" style={{ justifyContent: 'center', gap: 10 }}>
              <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Add a plant</button>
              <button className="btn btn-ghost" onClick={async () => { const n = await addSampleCollection(); toast({ title: `${n} sample plants added` }); }}><Sparkles size={15} /> Sample collection</button>
            </div>} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="p1-empty"><EmptyState art="rubber" title="No plant here" body="Nothing matches this search or filter." action={<button className="btn btn-ghost" onClick={() => { setQ(''); setLoc('all'); }}>Clear filters</button>} /></div>
      ) : (
        <div className="p1-grid">
          {filtered.map((p, i) => <PlantCard1 key={p.id} plant={p} g={g} big={i % 5 === 1} grow={p.id === justAdded} onOpen={() => nav(`/plants/${p.id}`)} />)}
        </div>
      )}
      <PlantForm open={adding} onClose={() => setAdding(false)} onSaved={(p) => setJustAdded(p.id)} />
    </div>
  );
}

function PlantCard1({ plant, g, big, grow, onOpen }: { plant: Plant; g: Garden; big: boolean; grow: boolean; onOpen: () => void }) {
  const water = (g.tasksByPlant.get(plant.id) ?? []).find((t) => t.type === 'water');
  const late = water ? diffDays(water.due, g.now) <= 0 : false;
  return (
    <article className={cx('p1-card', big && 'big', grow && 'grow-in')} onClick={onOpen} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <div className="p1-plant"><PlantVisual plant={plant} noShadow /></div>
      <div className="p1-heart"><Heart on={plant.favorite} onToggle={() => togglePlantFavorite(plant)} size="sm" /></div>
      <div className="p1-body">
        <div className="p1-name">{plant.name}</div>
        <div className="p1-water">
          <span className="p1-icobox"><Droplet size={big ? 17 : 14} strokeWidth={1.7} /></span>
          <span>
            <small>Watering</small>
            {water ? (late ? <em className="need">need water</em> : <em>{longDate(water.due).replace(/ \d{4}$/, '')}</em>) : <em>—</em>}
          </span>
        </div>
      </div>
    </article>
  );
}
