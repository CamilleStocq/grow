import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Droplet, Gauge, PawPrint, Plus, Sprout } from 'lucide-react';
import { toggleSpeciesPref, useGarden, useSpeciesMedia } from '../hooks/data';
import { SpeciesSheet, type Slide } from '../components/species';
import { DetailLayout, HowToWater, MetaRow, MoreDetails, ReadMore, speciesSpecs } from '../components/detail';
import { EmptyState, Heart, useToast } from '../components/ui';
import { PlantForm } from '../components/PlantForm';
import { cx } from '../lib/format';
import { photoFor } from '../data/plantPhotos';

const DIFF = { easy: 'Easy', moderate: 'Moderate', demanding: 'Demanding' } as const;

export default function SpeciesPage() {
  const { id } = useParams();
  const g = useGarden();
  const nav = useNavigate();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const sp = id ? g.speciesById.get(id) : undefined;
  const media = useSpeciesMedia(sp, g.settings.onlinePhotos);
  const pref = id ? g.prefsById.get(id) : undefined;
  const owned = g.plants.filter((p) => p.speciesId === id);
  const slides: Slide[] = useMemo(() => {
    if (!sp) return [];
    const ph = photoFor(sp.id, sp.art);
    const s: Slide[] = [ph ? { kind: 'cut', url: ph.src, key: 'cut' } : { kind: 'art', form: sp.art, pot: 'cream', seed: 17, key: 'art' }];
    for (const m of media.images) s.push({ kind: 'img', url: m.url, credit: m.credit, page: m.page, key: m.url });
    if (!ph && media.images.length) s.shift();
    return s;
  }, [sp, media.images]);

  if (!g.ready) return <div className="page"><div className="skeleton" style={{ height: 480, borderRadius: 32 }} /></div>;
  if (!sp) return <div className="page"><EmptyState title="Species not found" body="This species is not in the database." action={<Link className="btn btn-primary" to="/discover">Back to Discover</Link>} /></div>;
  const range = sp.care.water.intervalDays;
  const interval = range ? Math.round((range[0] + range[1]) / 2) : 7;

  return (
    <>
      <DetailLayout
        title="Plant Details"
        onBack={() => nav('/discover')}
        actions={<Heart on={!!pref?.favorite} onToggle={() => toggleSpeciesPref(sp.id, 'favorite')} />}
        slides={slides}
        loading={media.status === 'loading'}
        specs={speciesSpecs(sp, g.settings)}
        footer={<>
          <button className={cx('btn', pref?.wishlist ? 'btn-sage' : 'btn-ghost')} onClick={async () => {
            const v = await toggleSpeciesPref(sp.id, 'wishlist');
            toast({ title: v ? 'Added to your wishlist' : 'Removed from your wishlist', icon: v ? BookmarkCheck : Bookmark });
          }}>
            {pref?.wishlist ? <><BookmarkCheck size={16} /> On my wishlist</> : <><Bookmark size={16} /> Add to my wishlist</>}
          </button>
          <button className="btn btn-primary grow" onClick={() => setAdding(true)}><Plus size={16} /> Add to my plants</button>
        </>}
      >
        <div className="d3-title-row">
          <div>
            <h1>{sp.commonName}</h1>
            <div className="sci">{sp.scientificName}{sp.otherNames.length ? ` · ${sp.otherNames.join(', ')}` : ''}</div>
          </div>
          <span className="d3-price good">{sp.toxicity.pets === 'non-toxic' ? 'Pet-safe' : sp.difficulty ? DIFF[sp.difficulty] : sp.family ?? ''}</span>
        </div>
        <MetaRow items={[
          { icon: <Droplet size={15} className="ic-blue" />, text: range ? `${range[0]}–${range[1]} days` : 'Unknown' },
          { icon: <Gauge size={15} />, text: sp.difficulty ? DIFF[sp.difficulty] : 'Unknown' },
          { icon: <PawPrint size={15} className="ic-orange" />, text: sp.toxicity.pets === 'non-toxic' ? 'Pet-safe' : sp.toxicity.pets ? 'Toxic to pets' : 'Unknown' },
        ]} />
        {owned.length > 0 && (
          <div className="notice" style={{ marginTop: 14 }}>
            <Sprout size={15} /> <span>You already own {owned.map((p, i) => <span key={p.id}>{i ? ', ' : ''}<Link to={`/plants/${p.id}`}><b>{p.name}</b></Link></span>)}.</span>
          </div>
        )}
        <section className="d3-block">
          <h3>Description</h3>
          <ReadMore text={[sp.description, media.extract].filter(Boolean).join(' ') || 'No description available.'} />
        </section>
        <hr className="dash" />
        <HowToWater sp={sp} interval={interval} thumbs={media.images.map((m) => m.url).slice(1)} />
        <hr className="dash" />
        <MoreDetails><SpeciesSheet sp={sp} settings={g.settings} /></MoreDetails>
      </DetailLayout>
      <PlantForm open={adding} onClose={() => setAdding(false)} presetSpeciesId={sp.id} onSaved={async (p) => {
        if (pref?.wishlist) await toggleSpeciesPref(sp.id, 'wishlist', false);
        nav(`/plants?added=${p.id}`);
      }} />
    </>
  );
}
