import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarDays, Clock, Droplet, ImagePlus, MapPin, Pencil, Ruler, Sprout, Trash2, TrendingUp, X } from 'lucide-react';
import { DetailLayout, HowToWater, MetaRow, MoreDetails, ReadMore, speciesSpecs } from '../components/detail';
import { db } from '../db/db';
import { deletePlant, deleteEvent, speciesOf, togglePlantFavorite, useGarden, usePhotoUrl, usePhotoUrls, useSpeciesMedia } from '../hooks/data';
import { SpeciesSheet, type Slide } from '../components/species';
import { Confirm, EmptyState, Heart, Modal, useToast } from '../components/ui';
import { PlantForm } from '../components/PlantForm';
import { CareIcon, TaskRow, useLogCare } from '../components/care';
import { hashSeed } from '../components/PlantArt';
import { photoFor } from '../data/plantPhotos';
import { CARE_META } from '../lib/careMeta';
import { diffDays, fmtLen, longDate, shortDate, timeOf, toCm, uid, isoDate, fromCm, cx } from '../lib/format';
import { plantStatus, waterPlan } from '../services/care';
import { compressImage } from '../services/backup';
import type { CareEvent, Plant, Settings } from '../types';

function ownedFor(acquired: string, now: Date) {
  const d = diffDays(now, acquired);
  if (d < 1) return 'Arrived today';
  if (d < 31) return `With you for ${d} day${d > 1 ? 's' : ''}`;
  const m = Math.floor(d / 30.4);
  if (m < 12) return `With you for ${m} month${m > 1 ? 's' : ''}`;
  const y = Math.floor(m / 12);
  const rm = m % 12;
  return `With you for ${y} yr${y > 1 ? 's' : ''}${rm ? ` ${rm} mo` : ''}`;
}

export default function PlantDetailPage() {
  const { id } = useParams();
  const g = useGarden();
  const nav = useNavigate();
  const toast = useToast();
  const log = useLogCare();
  const plant = g.plants.find((p) => p.id === id);
  const sp = plant ? speciesOf(g, plant) : null;
  const photos = usePhotoUrls(plant?.photoIds ?? []);
  const cutoutUrl = usePhotoUrl(plant?.cutoutId ?? null);
  const media = useSpeciesMedia(sp, g.settings.onlinePhotos);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [growthOpen, setGrowthOpen] = useState(false);
  const history = useLiveQuery(() => (id ? db.events.where('plantId').equals(id).reverse().sortBy('date') : []), [id]) ?? [];

  const slides: Slide[] = useMemo(() => {
    if (!plant) return [];
    const s: Slide[] = photos.map((p) => ({ kind: 'img' as const, url: p.url, key: p.id }));
    for (const m of media.images) s.push({ kind: 'img', url: m.url, credit: m.credit, page: m.page, key: m.url });
    // the detoured plant (photo cut-out or illustration) leads, like the reference
    if (cutoutUrl) s.unshift({ kind: 'cut', url: cutoutUrl, key: 'cut' });
    else if (photoFor(plant.speciesId, plant.art)) s.unshift({ kind: 'cut', url: photoFor(plant.speciesId, plant.art)!.src, key: 'cut' });
    else if (!s.length) s.push({ kind: 'art', form: plant.art, pot: plant.pot, seed: hashSeed(plant.id), key: 'art' });
    return s;
  }, [plant, photos, media.images, cutoutUrl]);

  if (!g.ready) return <div className="page"><div className="skeleton" style={{ height: 480, borderRadius: 32 }} /></div>;
  if (!plant) {
    return (
      <div className="page">
        <EmptyState title="Plant not found" body="It may have been deleted." action={<Link className="btn btn-primary" to="/plants">Back to the collection</Link>} />
      </div>
    );
  }
  const tasks = g.tasksByPlant.get(plant.id) ?? [];
  const status = plantStatus(tasks);
  const location = plant.locationId ? g.locationsById.get(plant.locationId) : undefined;
  const wp = waterPlan(plant, g.ctx);
  const thumbs = [...photos.map((p) => p.url), ...media.images.map((m) => m.url)];
  const desc = [sp?.description, media.extract].filter(Boolean).join(' ') || (sp ? '' : 'This species is not in the botanical database: its characteristics are unknown. Link it to a species (edit) to get reliable care information.');

  return (
    <>
      <DetailLayout
        title="Plant Details"
        onBack={() => nav('/plants')}
        actions={<>
          <button className="circle-btn" onClick={() => setEditing(true)} aria-label="Edit plant" title="Edit"><Pencil size={17} strokeWidth={1.7} /></button>
          <button className="circle-btn" onClick={() => setConfirm(true)} aria-label="Delete plant" title="Delete"><Trash2 size={17} strokeWidth={1.7} /></button>
        </>}
        slides={slides}
        loading={media.status === 'loading'}
        specs={speciesSpecs(sp, g.settings)}
        footer={<>
          <Heart on={plant.favorite} onToggle={() => togglePlantFavorite(plant)} />
          <button className="btn btn-sage" onClick={() => log(plant, 'water')}><Droplet size={16} /> Watered</button>
          <Link className="btn btn-primary grow" to={`/care?plant=${plant.id}`}><CalendarDays size={16} /> Care & schedule</Link>
        </>}
      >
        <div className="d3-title-row">
          <div>
            <h1>{plant.name}</h1>
            <div className="sci">{sp ? `${sp.commonName} · ${sp.scientificName}` : plant.customSpecies || 'Species not specified'}</div>
          </div>
          <span className={cx('d3-price', status.tone)}>{status.label}</span>
        </div>
        <MetaRow items={[
          { icon: <Droplet size={15} className="ic-blue" />, text: `Every ~${wp.interval} d` },
          { icon: <Clock size={15} />, text: ownedFor(plant.acquiredAt, g.now).replace('With you for ', '') },
          { icon: <MapPin size={15} className="ic-orange" />, text: location?.name ?? 'No place' },
          ...(plant.heightCm != null ? [{ icon: <Ruler size={15} />, text: fmtLen(plant.heightCm, g.settings) }] : []),
        ]} />
        <section className="d3-block">
          <h3>Description</h3>
          <ReadMore text={desc} more={plant.notes ? <p className="d3-notes">“{plant.notes}”</p> : undefined} />
        </section>
        <hr className="dash" />
        <HowToWater sp={sp} interval={wp.interval} thumbs={thumbs} />
        <hr className="dash" />
        <section className="d3-block">
          <div className="sec-head"><h3>Upcoming care</h3><Link to={`/care?plant=${plant.id}`}>See all</Link></div>
          <div className="task-list">
            {tasks.slice(0, 4).map((t) => <TaskRow key={t.id} task={t} showPlant={false} now={g.now} />)}
            {!tasks.length && <p className="faint">No care routine enabled. Edit the plant to choose its care tasks.</p>}
          </div>
        </section>
        <GrowthJournal events={history.filter((e) => e.type === 'growth')} settings={g.settings} onLog={() => setGrowthOpen(true)} />
        <hr className="dash" />
        <MoreDetails>
          <SpeciesSheet sp={sp} settings={g.settings} />
          <section className="info-section">
            <h3 className="h3"><Sprout size={18} strokeWidth={1.5} /> Care history</h3>
            {history.length ? (
              <ul className="timeline">
                {history.slice(0, 14).map((e) => (
                  <li key={e.id}>
                    <CareIcon type={e.type} />
                    <div>
                      <div style={{ fontWeight: 650, fontSize: 14 }}>
                        {CARE_META[e.type].past}
                        {e.type === 'growth' && (
                          <span className="muted" style={{ fontWeight: 500 }}>
                            {e.newLeaves ? ` · ${e.newLeaves} new leaf${e.newLeaves > 1 ? 'ves' : ''}` : ''}{e.heightCm != null ? ` · ${fmtLen(e.heightCm, g.settings)}` : ''}
                          </span>
                        )}
                      </div>
                      <div className="when">{longDate(e.date)} · {timeOf(e.date)}{e.note ? ` · ${e.note}` : ''}</div>
                    </div>
                    <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => { deleteEvent(e.id); toast({ title: 'Entry removed', icon: X }); }} aria-label="Delete entry"><X size={14} /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="faint">Nothing recorded yet. Every care action you log appears here.</p>}
          </section>
        </MoreDetails>
      </DetailLayout>

      <PlantForm open={editing} onClose={() => setEditing(false)} plant={plant} />
      <GrowthModal open={growthOpen} onClose={() => setGrowthOpen(false)} plant={plant} settings={g.settings} />
      <Confirm open={confirm} onClose={() => setConfirm(false)} title={`Delete ${plant.name}?`}
        body="Its photos, care history and reminders will be permanently removed from this device. This cannot be undone."
        onConfirm={async () => { await deletePlant(plant); toast({ title: `${plant.name} was removed` }); nav('/plants'); }} />
    </>
  );
}

function GrowthJournal({ events, settings, onLog }: { events: CareEvent[]; settings: Settings; onLog: () => void }) {
  const pts = events.filter((e) => e.heightCm != null).slice().reverse();
  const leaves = events.reduce((a, e) => a + (e.newLeaves ?? 0), 0);
  const W = 320, H = 90;
  let path = '';
  let dots: [number, number][] = [];
  if (pts.length >= 2) {
    const t0 = new Date(pts[0].date).getTime();
    const t1 = new Date(pts[pts.length - 1].date).getTime() || t0 + 1;
    const hs = pts.map((p) => p.heightCm!);
    const lo = Math.min(...hs), hi = Math.max(...hs);
    dots = pts.map((p) => [
      8 + ((new Date(p.date).getTime() - t0) / Math.max(1, t1 - t0)) * (W - 16),
      H - 10 - ((p.heightCm! - lo) / Math.max(1, hi - lo)) * (H - 24),
    ]);
    path = dots.map((d, i) => `${i ? 'L' : 'M'}${d[0].toFixed(1)} ${d[1].toFixed(1)}`).join('');
  }
  const first = pts[0]?.heightCm, last = pts[pts.length - 1]?.heightCm;
  return (
    <div className="d3-block">
      <div className="sec-head">
        <h3>Growth journal</h3>
        <button className="link-btn" onClick={onLog}><TrendingUp size={14} /> Log growth</button>
      </div>
      {events.length === 0 ? (
        <p className="faint" style={{ margin: 0 }}>Measure your plant and count new leaves now and then — its progress will be charted here.</p>
      ) : (
        <div className="row wrap" style={{ gap: 24, alignItems: 'center' }}>
          <div className="row" style={{ gap: 24 }}>
            <div><div className="stat-n num" style={{ fontSize: 32 }}>{leaves}</div><div className="faint" style={{ fontSize: 12 }}>new leaves logged</div></div>
            <div><div className="stat-n num" style={{ fontSize: 32 }}>{first != null && last != null ? `${last - first >= 0 ? '+' : ''}${fmtLen(Math.round((last - first) * 10) / 10, settings)}` : '—'}</div><div className="faint" style={{ fontSize: 12 }}>height since first entry</div></div>
          </div>
          {path && (
            <svg viewBox={`0 0 ${W} ${H}`} style={{ flex: '1 1 220px', maxWidth: 360, height: 90 }} role="img" aria-label="Height over time">
              <path d={`${path}L${dots[dots.length - 1][0]} ${H}L${dots[0][0]} ${H}Z`} fill="var(--sage-100)" opacity=".7" />
              <path d={path} fill="none" stroke="var(--sage-600)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              {dots.map((d, i) => <circle key={i} cx={d[0]} cy={d[1]} r={i === dots.length - 1 ? 4 : 2.5} fill={i === dots.length - 1 ? 'var(--forest)' : 'var(--sage-600)'} />)}
            </svg>
          )}
          {pts.length > 0 && <div className="faint" style={{ fontSize: 12, width: '100%' }}>Last measured {shortDate(pts[pts.length - 1].date)}</div>}
        </div>
      )}
    </div>
  );
}

function GrowthModal({ open, onClose, plant, settings }: { open: boolean; onClose: () => void; plant: Plant; settings: Settings }) {
  const log = useLogCare();
  const [date, setDate] = useState(isoDate());
  const [leaves, setLeaves] = useState('');
  const [height, setHeight] = useState(plant.heightCm != null ? String(fromCm(plant.heightCm, settings)) : '');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<Blob | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const save = async () => {
    const h = parseFloat(height);
    const n = parseInt(leaves, 10);
    const heightCm = Number.isFinite(h) ? toCm(h, settings) : undefined;
    const d = new Date(`${date}T${new Date().toTimeString().slice(0, 8)}`);
    const ev = await log(plant, 'growth', { newLeaves: Number.isFinite(n) ? n : undefined, heightCm, note: note || undefined });
    await db.events.update(ev.id, { date: d.toISOString() });
    const patch: Partial<Plant> = { updatedAt: new Date().toISOString() };
    if (heightCm != null) patch.heightCm = heightCm;
    if (photo) {
      const id = uid();
      await db.photos.add({ id, blob: photo, createdAt: new Date().toISOString() });
      patch.photoIds = [id, ...plant.photoIds];
    }
    await db.plants.update(plant.id, patch);
    setLeaves(''); setNote(''); setPhoto(null);
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Log growth" eyebrow={plant.name} size="narrow"
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Save entry</button></>}>
      <div className="stack" style={{ gap: 16 }}>
        <label className="field"><span>Date</span><input className="input" type="date" max={isoDate()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <div className="form-grid">
          <label className="field"><span>New leaves</span><input className="input" inputMode="numeric" value={leaves} onChange={(e) => setLeaves(e.target.value.replace(/\D/g, ''))} placeholder="0" /></label>
          <label className="field"><span>Height ({settings.units.length})</span><input className="input" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="—" /></label>
        </div>
        <label className="field"><span>Note</span><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="New aerial root, first flower…" /></label>
        <div>
          <button className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}><ImagePlus size={15} /> {photo ? 'Progress photo added ✓' : 'Add a progress photo'}</button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await compressImage(f)); }} />
        </div>
      </div>
    </Modal>
  );
}
