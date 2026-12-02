import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Database, Globe, ImagePlus, Loader2, Plus, Scissors, Search, X } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { ArtForm, CareType, LightLevel, Plant, PotColor, Species } from '../types';
import { Modal, Switch, useToast } from './ui';
import { PlantVisual } from './PlantVisual';
import { importPerenual, perenualKey, searchLocal, searchPerenual, type SpeciesHit } from '../services/botanical';
import { defaultCareEnabled } from '../services/care';
import { compressImage } from '../services/backup';
import { makeCutout } from '../services/cutout';
import { CARE_META, CARE_TYPES } from '../lib/careMeta';
import { LIGHT_LABEL, fromCm, isoDate, toCm, uid } from '../lib/format';
import { usePhotoUrl, usePhotoUrls, useSettings } from '../hooks/data';

interface Props {
  open: boolean;
  onClose: () => void;
  plant?: Plant | null;
  presetSpeciesId?: string | null;
  /** Photo taken from the Scan screen: added and detoured automatically. */
  initialPhoto?: Blob | null;
  onSaved?: (p: Plant) => void;
}

export function PlantForm({ open, onClose, plant, presetSpeciesId, onSaved, initialPhoto }: Props) {
  // Remount the form body each time the modal opens so its state is fresh.
  return (
    <Modal open={open} onClose={onClose} title={plant ? `Edit ${plant.name}` : 'Add a plant'} eyebrow={plant ? 'My Plants' : 'New in the collection'} size="wide">
      {open && <FormBody plant={plant} presetSpeciesId={presetSpeciesId} initialPhoto={initialPhoto} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function FormBody({ plant, presetSpeciesId, onClose, onSaved, initialPhoto }: Omit<Props, 'open'>) {
  const settings = useSettings();
  const toast = useToast();
  const locationsQ = useLiveQuery(() => db.locations.orderBy('order').toArray(), []);
  const locations = useMemo(() => locationsQ ?? [], [locationsQ]);
  const [species, setSpecies] = useState<Species | null>(null);
  const [customSpecies, setCustomSpecies] = useState(plant?.customSpecies ?? '');
  const [name, setName] = useState(plant?.name ?? '');
  const [acquiredAt, setAcquiredAt] = useState(plant?.acquiredAt ?? isoDate());
  const [locationId, setLocationId] = useState<string | null>(plant?.locationId ?? null);
  const [height, setHeight] = useState<string>(plant?.heightCm != null ? String(fromCm(plant.heightCm, settings)) : '');
  const [potSize, setPotSize] = useState<string>(plant?.potCm != null ? String(fromCm(plant.potCm, settings)) : '');
  const [notes, setNotes] = useState(plant?.notes ?? '');
  const [art, setArt] = useState<ArtForm>(plant?.art ?? 'generic');
  const pot: PotColor = plant?.pot ?? "cream";
  const [careEnabled, setCareEnabled] = useState<Partial<Record<CareType, boolean>>>(plant?.careEnabled ?? defaultCareEnabled(null));
  const [waterCustom, setWaterCustom] = useState<string>(plant?.customIntervals.water ? String(plant.customIntervals.water) : '');
  const [cutoutId, setCutoutId] = useState<string | null>(plant?.cutoutId ?? null);
  const [newCutout, setNewCutout] = useState<{ blob: Blob; url: string } | null>(null);
  const cutoutUrl = usePhotoUrl(cutoutId);
  const cutRef = useRef<HTMLInputElement>(null);
  const [keptPhotos, setKeptPhotos] = useState<string[]>(plant?.photoIds ?? []);
  const [newPhotos, setNewPhotos] = useState<{ key: string; blob: Blob; url: string }[]>([]);
  const [newLoc, setNewLoc] = useState<{ name: string; light: LightLevel } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const existingUrls = usePhotoUrls(keptPhotos);
  const fileRef = useRef<HTMLInputElement>(null);

  // initial species
  useEffect(() => {
    const id = plant?.speciesId ?? presetSpeciesId;
    if (!id) return;
    db.species.get(id).then((s) => {
      if (!s) return;
      setSpecies(s);
      if (!plant) {
        setName((n) => n || s.commonName);
        setArt(s.art);
        setCareEnabled(defaultCareEnabled(s));
      }
    });
  }, [plant, presetSpeciesId]);
  useEffect(() => {
    if (!plant && !locationId && locations[0]) setLocationId(locations[0].id);
  }, [locations, locationId, plant]);

  const choose = (s: Species) => {
    setSpecies(s);
    setCustomSpecies('');
    if (!name || name === species?.commonName) setName(s.commonName);
    setArt(s.art);
    if (!plant) setCareEnabled(defaultCareEnabled(s));
  };

  const addFiles = (files: FileList | null) => files && addBlobs([...files].filter((f) => f.type.startsWith('image/')));
  const addBlobs = async (blobs: Blob[]) => {
    const list = await Promise.all(
      blobs.map(async (f) => {
        const blob = await compressImage(f);
        return { key: uid(), blob, url: URL.createObjectURL(blob) };
      }),
    );
    setNewPhotos((p) => [...p, ...list]);
    // First photo of a plant without a cut-out: detour it automatically
    if (settings.autoCutout && list[0] && !cutoutId && !newCutout && cut.status !== 'working') runCutout(list[0].blob);
  };

  const [cut, setCut] = useState<{ status: 'idle' | 'working' | 'error'; label: string; ratio: number; error?: string }>({ status: 'idle', label: '', ratio: 0 });
  const runCutout = async (photo: Blob) => {
    setCut({ status: 'working', label: 'Preparing', ratio: 0 });
    try {
      const blob = await makeCutout(photo, (label, ratio) => setCut({ status: 'working', label, ratio }));
      setNewCutout({ blob, url: URL.createObjectURL(blob) });
      setCut({ status: 'idle', label: '', ratio: 0 });
    } catch (e) {
      setCut({ status: 'error', label: '', ratio: 0, error: (e as Error).message || 'The cut-out failed.' });
    }
  };
  const firstPhotoBlob = async () => newPhotos[0]?.blob ?? (keptPhotos[0] ? (await db.photos.get(keptPhotos[0]))?.blob : undefined);
  const hasPhoto = newPhotos.length > 0 || keptPhotos.length > 0;
  const autoRef = useRef<HTMLInputElement>(null);
  const initDone = useRef(false);
  useEffect(() => {
    if (initialPhoto && !initDone.current) {
      initDone.current = true;
      addBlobs([initialPhoto]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPhoto]);

  const save = async () => {
    if (!name.trim()) {
      setError('Give your plant a name.');
      return;
    }
    setSaving(true);
    try {
      let locId = locationId;
      if (newLoc?.name.trim()) {
        locId = uid();
        await db.locations.add({ id: locId, name: newLoc.name.trim(), light: newLoc.light, order: locations.length });
      }
      const photoIds = [...keptPhotos];
      for (const p of newPhotos) {
        const id = uid();
        await db.photos.add({ id, blob: p.blob, createdAt: new Date().toISOString() });
        photoIds.push(id);
      }
      let finalCutout = cutoutId;
      if (newCutout) {
        finalCutout = uid();
        await db.photos.add({ id: finalCutout, blob: newCutout.blob, createdAt: new Date().toISOString() });
      }
      if (plant?.cutoutId && plant.cutoutId !== finalCutout) await db.photos.delete(plant.cutoutId);
      if (plant) {
        const removed = plant.photoIds.filter((id) => !keptPhotos.includes(id));
        if (removed.length) await db.photos.bulkDelete(removed);
      }
      const now = new Date().toISOString();
      const h = parseFloat(height);
      const ps = parseFloat(potSize);
      const wc = parseInt(waterCustom, 10);
      const record: Plant = {
        id: plant?.id ?? uid(),
        name: name.trim(),
        speciesId: species?.id ?? null,
        customSpecies: species ? '' : customSpecies.trim(),
        photoIds,
        acquiredAt,
        locationId: locId,
        heightCm: Number.isFinite(h) ? toCm(h, settings) : null,
        potCm: Number.isFinite(ps) ? toCm(ps, settings) : null,
        notes,
        favorite: plant?.favorite ?? false,
        art,
        pot,
        cutoutId: finalCutout,
        careEnabled,
        customIntervals: { ...(plant?.customIntervals ?? {}), water: Number.isFinite(wc) && wc > 0 ? wc : undefined },
        createdAt: plant?.createdAt ?? now,
        updatedAt: now,
      };
      await db.plants.put(record);
      if (!plant) {
        try { sessionStorage.setItem('vd:lastAdded', record.id); } catch { /* ignore */ }
        if (record.heightCm != null) {
          await db.events.add({ id: uid(), plantId: record.id, type: 'growth', date: now, heightCm: record.heightCm, note: 'Arrival measurement' });
        }
      }
      toast({ title: plant ? 'Changes saved' : `${record.name} joined your collection`, body: plant ? undefined : 'Find it on your shelves.' });
      onSaved?.(record);
      onClose?.();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 22 }}>
      <SpeciesPicker species={species} onChoose={choose} onClear={() => setSpecies(null)} perenual={perenualKey(settings.perenualKey)} />
      {!species && (
        <label className="field">
          <span>Species (free text)</span>
          <input className="input" value={customSpecies} onChange={(e) => setCustomSpecies(e.target.value)} placeholder="e.g. Philodendron 'Pink Princess'" />
          <span className="hint">Not in the database? Botanical details will show as "Unknown" — nothing will be guessed.</span>
        </label>
      )}

      <div className="form-grid">
        <label className="field">
          <span>Name</span>
          <input className="input" value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="e.g. Monty" />
        </label>
        <label className="field">
          <span>Arrived home on</span>
          <input className="input" type="date" value={acquiredAt} max={isoDate()} onChange={(e) => setAcquiredAt(e.target.value)} />
        </label>
        <label className="field">
          <span>Place in the home</span>
          <select className="select" value={newLoc ? '__new' : locationId ?? ''} onChange={(e) => {
            if (e.target.value === '__new') setNewLoc({ name: '', light: 'medium' });
            else { setNewLoc(null); setLocationId(e.target.value || null); }
          }}>
            <option value="">Not specified</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name} — {LIGHT_LABEL[l.light]}</option>)}
            <option value="__new">+ New place…</option>
          </select>
        </label>
        <div className="form-grid" style={{ gap: 12 }}>
          <label className="field">
            <span>Height ({settings.units.length})</span>
            <input className="input" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="—" />
          </label>
          <label className="field">
            <span>Pot Ø ({settings.units.length})</span>
            <input className="input" inputMode="decimal" value={potSize} onChange={(e) => setPotSize(e.target.value)} placeholder="—" />
          </label>
        </div>
        {newLoc && (
          <div className="full row" style={{ gap: 12, alignItems: 'flex-end' }}>
            <label className="field grow"><span>New place</span><input className="input" autoFocus value={newLoc.name} onChange={(e) => setNewLoc({ ...newLoc, name: e.target.value })} placeholder="e.g. Hallway" /></label>
            <label className="field grow"><span>Light there</span>
              <select className="select" value={newLoc.light} onChange={(e) => setNewLoc({ ...newLoc, light: e.target.value as LightLevel })}>
                {(Object.keys(LIGHT_LABEL) as LightLevel[]).map((l) => <option key={l} value={l}>{LIGHT_LABEL[l]}</option>)}
              </select>
            </label>
          </div>
        )}
      </div>

      <div className="field">
        <span>Photos</span>
        <div className="row wrap" style={{ gap: 10 }}>
          {existingUrls.map((p) => (
            <PhotoChip key={p.id} url={p.url} onRemove={() => setKeptPhotos((l) => l.filter((x) => x !== p.id))} />
          ))}
          {newPhotos.map((p) => (
            <PhotoChip key={p.key} url={p.url} onRemove={() => setNewPhotos((l) => l.filter((x) => x.key !== p.key))} />
          ))}
          <button type="button" className="btn btn-ghost" style={{ height: 84, width: 84, borderRadius: 18, flexDirection: 'column', gap: 4, fontSize: 12, borderStyle: 'dashed' }} onClick={() => fileRef.current?.click()}>
            <ImagePlus size={20} strokeWidth={1.5} /> Add
          </button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
        </div>
        <span className="hint">From your gallery or camera. Stored on this device only.</span>
      </div>

      <div className="field">
        <span>On the shelf</span>
        <div className="row" style={{ gap: 18, alignItems: 'stretch' }}>
          <div className="cut-preview">
            {newCutout || cutoutUrl ? <img src={newCutout?.url ?? cutoutUrl!} alt="" style={{ width: '100%', height: 130, objectFit: 'contain', objectPosition: 'bottom' }} /> : <PlantVisual plant={{ speciesId: species?.id, art }} />}
            {cut.status === 'working' && (
              <div className="cut-working">
                <Loader2 size={20} className="spin" />
                <span>{cut.label}</span>
                <div className="cut-bar"><i style={{ width: `${Math.round(cut.ratio * 100)}%` }} /></div>
              </div>
            )}
          </div>
          <div className="grow stack" style={{ gap: 10 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <button type="button" className="btn btn-primary btn-xs" disabled={cut.status === 'working'} onClick={() => autoRef.current?.click()}><Scissors size={13} /> Cut out a photo</button>
              {hasPhoto && (
                <button type="button" className="btn btn-sage btn-xs" disabled={cut.status === 'working'} onClick={async () => { const b = await firstPhotoBlob(); if (b) runCutout(b); }}>
                  <Scissors size={13} /> Cut out my first photo
                </button>
              )}
              <button type="button" className="btn btn-ghost btn-xs" disabled={cut.status === 'working'} onClick={() => cutRef.current?.click()}><ImagePlus size={13} /> Transparent PNG</button>
              {(newCutout || cutoutUrl) && <button type="button" className="btn btn-ghost btn-xs" onClick={() => { setNewCutout(null); setCutoutId(null); }}>Use the species photo</button>}
              <input ref={autoRef} type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) runCutout(f);
              }} />
              <input ref={cutRef} type="file" accept="image/png,image/webp" hidden onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                const blob = await compressImage(f, 900, 0.92, 'image/png');
                setNewCutout({ blob, url: URL.createObjectURL(blob) });
              }} />
            </div>
            <span className="hint">The background of your photo is removed automatically, on this device. The first time, the cut-out model (~40 MB) is downloaded once. Without your own photo, the species' reference photo is used.</span>
            {cut.status === 'error' && <div className="notice warm" style={{ fontSize: 12.5 }}>{cut.error}</div>}
          </div>
        </div>
      </div>

      <label className="field">
        <span>Personal notes</span>
        <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Where you bought it, a gift from…, anything you want to remember." />
      </label>

      <details className="card" style={{ padding: '16px 20px' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>Care routine</summary>
        <p className="faint" style={{ fontSize: 13, margin: '8px 0 14px' }}>Choose which care tasks to follow for this plant. Defaults come from the species.</p>
        <div className="grid-2" style={{ gap: 10 }}>
          {CARE_TYPES.map((t) => {
            const Icon = CARE_META[t].icon;
            return (
              <div key={t} className="row" style={{ justifyContent: 'space-between' }}>
                <span className="row" style={{ gap: 8, fontSize: 14 }}><Icon size={15} strokeWidth={1.6} /> {CARE_META[t].label}</span>
                <Switch checked={!!careEnabled[t]} onChange={(v) => setCareEnabled((c) => ({ ...c, [t]: v }))} label={CARE_META[t].label} />
              </div>
            );
          })}
        </div>
        <label className="field" style={{ marginTop: 16 }}>
          <span>Custom soil-check interval (days)</span>
          <input className="input" inputMode="numeric" value={waterCustom} onChange={(e) => setWaterCustom(e.target.value.replace(/\D/g, ''))} placeholder="Automatic (species, season, light)" />
          <span className="hint">Leave empty to let the app adapt to the season, the light of the room and your home climate.</span>
        </label>
      </details>

      {error && <div className="notice warm">{error}</div>}
      <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={save} disabled={saving || cut.status === 'working'}>
          {saving ? <Loader2 size={16} className="spin" /> : <Check size={16} />} {plant ? 'Save changes' : 'Add to my plants'}
        </button>
      </div>
    </div>
  );
}

function PhotoChip({ url, onRemove }: { url: string; onRemove: () => void }) {
  return (
    <div style={{ position: 'relative', width: 84, height: 84, borderRadius: 18, overflow: 'hidden' }}>
      <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      <button type="button" onClick={onRemove} aria-label="Remove photo" className="heart sm" style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26 }}>
        <X size={13} />
      </button>
    </div>
  );
}

function SpeciesPicker({ species, onChoose, onClear, perenual }: { species: Species | null; onChoose: (s: Species) => void; onClear: () => void; perenual: string }) {
  const [q, setQ] = useState('');
  const [local, setLocal] = useState<SpeciesHit[]>([]);
  const [remote, setRemote] = useState<SpeciesHit[]>([]);
  const [remoteState, setRemoteState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [focus, setFocus] = useState(false);
  const [importing, setImporting] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    searchLocal(q, 8).then((r) => alive && setLocal(r));
    if (!perenual || q.trim().length < 3) {
      setRemote([]);
      return;
    }
    setRemoteState('loading');
    const t = setTimeout(() => {
      searchPerenual(q, perenual)
        .then((r) => { if (alive) { setRemote(r); setRemoteState('idle'); } })
        .catch(() => alive && setRemoteState('error'));
    }, 450);
    return () => { alive = false; clearTimeout(t); };
  }, [q, perenual]);

  if (species) {
    return (
      <div className="card row" style={{ padding: 14, gap: 14 }}>
        <div style={{ width: 52, height: 60, flex: 'none' }}><PlantVisual plant={{ speciesId: species.id, art: species.art }} /></div>
        <div className="grow">
          <div className="eyebrow" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Database size={11} /> Linked species · {species.source === 'perenual' ? 'Perenual' : 'Verdure reference'}</div>
          <div style={{ fontWeight: 700 }}>{species.commonName}</div>
          <div className="sci" style={{ fontSize: 13.5 }}>{species.scientificName}</div>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>Change</button>
      </div>
    );
  }
  const show = focus || q.length > 0;
  return (
    <div className="field" style={{ position: 'relative' }}>
      <span>Find the species</span>
      <div className="search">
        <Search size={17} />
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 180)} placeholder="Common or scientific name — e.g. monstera, ficus…" />
      </div>
      <span className="hint">Selecting a species fills in its care information automatically.{!perenual && ' Add a Perenual API key in Profile to search thousands more.'}</span>
      {show && (
        <div className="card" style={{ position: 'absolute', top: 84, left: 0, right: 0, zIndex: 5, padding: 8, maxHeight: 320, overflow: 'auto', boxShadow: 'var(--shadow-2)' }}>
          {local.map((h) => (
            <button type="button" key={h.id} className="task" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left', padding: 8 }} onMouseDown={(e) => e.preventDefault()} onClick={() => h.species && onChoose(h.species)}>
              <div style={{ width: 38, height: 44, flex: 'none' }}><PlantVisual plant={{ speciesId: h.species?.id, art: h.species?.art }} /></div>
              <div className="grow"><div style={{ fontWeight: 650 }}>{h.commonName}</div><div className="sci" style={{ fontSize: 12.5 }}>{h.scientificName}</div></div>
              <span className="tag">{h.source === 'perenual' ? 'Imported' : 'Reference'}</span>
            </button>
          ))}
          {remote.map((h) => (
            <button type="button" key={h.id} className="task" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left', padding: 8 }} onMouseDown={(e) => e.preventDefault()}
              onClick={async () => {
                setImporting(h.id);
                try { onChoose(await importPerenual(h.id.replace('perenual:', ''), perenual)); } catch { setRemoteState('error'); } finally { setImporting(null); }
              }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, overflow: 'hidden', background: 'var(--sage-50)', flex: 'none' }}>{h.imageUrl && <img src={h.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}</div>
              <div className="grow"><div style={{ fontWeight: 650 }}>{h.commonName}</div><div className="sci" style={{ fontSize: 12.5 }}>{h.scientificName}</div></div>
              {importing === h.id ? <Loader2 size={16} className="spin" /> : <span className="tag ochre"><Globe size={11} /> Perenual</span>}
            </button>
          ))}
          {remoteState === 'loading' && <div className="faint" style={{ padding: 10, fontSize: 13 }}>Searching Perenual…</div>}
          {remoteState === 'error' && <div className="faint" style={{ padding: 10, fontSize: 13 }}>Perenual is unreachable (check the key or your connection). Local results still work.</div>}
          {!local.length && !remote.length && remoteState !== 'loading' && (
            <div className="faint" style={{ padding: 10, fontSize: 13 }}>No match. You can type the species below as free text.</div>
          )}
          <div style={{ borderTop: '1px solid var(--line)', marginTop: 6, paddingTop: 6 }}>
            <button type="button" className="link-btn" style={{ padding: 8 }} onMouseDown={(e) => e.preventDefault()} onClick={() => setFocus(false)}><Plus size={14} /> Not listed — continue without species</button>
          </div>
        </div>
      )}
    </div>
  );
}
