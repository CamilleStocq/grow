import { useRef, useState, type ReactNode } from 'react';
import { Bell, Camera, Smartphone, Database, Download, Globe, Home, Leaf, MapPin, Plus, Ruler, Trash2, Upload} from 'lucide-react';
import { db } from '../db/db';
import { useGarden } from '../hooks/data';
import { Confirm, Segmented, Switch, useToast } from '../components/ui';
import { PlantVisual } from '../components/PlantVisual';
import { InstallCard } from '../components/InstallCard';
import { PLANT_PHOTOS } from '../data/plantPhotos';
import { LOCAL_SPECIES } from '../data/species';
import { requestPersistentStorage, useInstall, useStorageStatus } from '../hooks/pwa';
import { exportData, importData, resetPersonalData } from '../services/backup';
import { requestNotificationPermission, systemNotify } from '../services/reminders';
import { LIGHT_LABEL, isoDate, uid } from '../lib/format';
import type { LightLevel, Settings } from '../types';

const save = (patch: Partial<Settings>) => db.settings.update('me', patch);

function Block({ icon, title, desc, children }: { icon: ReactNode; title: string; desc?: string; children: ReactNode }) {
  return (
    <section className="card card-pad settings-block">
      <div className="row" style={{ gap: 12, marginBottom: 18 }}>
        <span className="set-ico">{icon}</span>
        <div><h3 className="h3">{title}</h3>{desc && <div className="faint" style={{ fontSize: 13 }}>{desc}</div>}</div>
      </div>
      <div className="stack" style={{ gap: 16 }}>{children}</div>
    </section>
  );
}
function Line({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="set-line">
      <div className="grow"><div style={{ fontWeight: 650, fontSize: 14 }}>{label}</div>{hint && <div className="faint" style={{ fontSize: 12.5 }}>{hint}</div>}</div>
      <div className="set-control">{children}</div>
    </div>
  );
}

export default function ProfilePage() {
  const g = useGarden();
  const s = g.settings;
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [newLoc, setNewLoc] = useState('');
  const favs = [...g.prefsById.values()].filter((p) => p.favorite).length + g.plants.filter((p) => p.favorite).length;
  const wish = [...g.prefsById.values()].filter((p) => p.wishlist).length;
  const actions = g.events.filter((e) => e.type !== 'soilcheck').length;
  const tempShown = s.units.temp === 'F' ? Math.round(s.homeTempC * 1.8 + 32) : s.homeTempC;

  return (
    <div className="page">
      <header className="profile-hero card">
        <div className="avatar">{s.name.trim() ? s.name.trim()[0].toUpperCase() : <Leaf size={30} strokeWidth={1.4} />}</div>
        <div className="grow">
          <div className="eyebrow">Profile</div>
          <input className="name-input display" value={s.name} onChange={(e) => save({ name: e.target.value })} placeholder="Your name" aria-label="Your name" />
          <div className="row wrap" style={{ gap: 18, marginTop: 10 }}>
            <span className="muted"><b className="num">{g.plants.length}</b> plants</span>
            <span className="muted"><b className="num">{favs}</b> favourites</span>
            <span className="muted"><b className="num">{wish}</b> on the wishlist</span>
            <span className="muted"><b className="num">{actions}</b> care entries</span>
          </div>
        </div>
        <PlantVisual plant={{ speciesId: 'hoya-carnosa' }} className="profile-art hide-mobile" />
      </header>

      <div className="settings-grid">
        <Block icon={<Home size={18} />} title="Home & care preferences" desc="Used to adapt soil checks and recommendations.">
          <Line label="Hemisphere" hint="Defines the seasons for watering and feeding.">
            <Segmented value={s.hemisphere} onChange={(v) => save({ hemisphere: v })} options={[{ value: 'north', label: 'North' }, { value: 'south', label: 'South' }]} />
          </Line>
          <Line label="Usual indoor temperature" hint={s.units.temp === 'F' ? 'In °F' : 'In °C'}>
            <input className="input" style={{ width: 96, height: 40, textAlign: 'center' }} type="number" value={tempShown}
              onChange={(e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) save({ homeTempC: s.units.temp === 'F' ? Math.round((v - 32) / 1.8) : v }); }} />
          </Line>
          <Line label="Indoor air">
            <Segmented value={s.humidity} onChange={(v) => save({ humidity: v })} options={[{ value: 'low', label: 'Dry' }, { value: 'medium', label: 'Normal' }, { value: 'high', label: 'Humid' }]} />
          </Line>
          <Line label="Experience">
            <Segmented value={s.experience} onChange={(v) => save({ experience: v })} options={[{ value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Keen' }, { value: 'expert', label: 'Expert' }]} />
          </Line>
          <Line label="Space for new plants">
            <Segmented value={s.space} onChange={(v) => save({ space: v })} options={[{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }]} />
          </Line>
          <Line label="Pets at home" hint="Favour non-toxic plants in recommendations.">
            <Switch checked={s.hasPets} onChange={(v) => save({ hasPets: v })} label="Pets at home" />
          </Line>
        </Block>

        <Block icon={<MapPin size={18} />} title="Places in your home" desc="The light of each place adjusts the watering rhythm.">
          {g.locations.map((l) => {
            const n = g.plants.filter((p) => p.locationId === l.id).length;
            return (
              <div key={l.id} className="row" style={{ gap: 8 }}>
                <input className="input grow" style={{ height: 42 }} defaultValue={l.name} onBlur={(e) => e.target.value.trim() && db.locations.update(l.id, { name: e.target.value.trim() })} aria-label="Place name" />
                <select className="select" style={{ width: 170, height: 42 }} value={l.light} onChange={(e) => db.locations.update(l.id, { light: e.target.value as LightLevel })} aria-label="Light">
                  {(Object.keys(LIGHT_LABEL) as LightLevel[]).map((x) => <option key={x} value={x}>{LIGHT_LABEL[x]}</option>)}
                </select>
                <button className="icon-btn" style={{ width: 42, height: 42 }} aria-label={`Delete ${l.name}`} title={n ? `${n} plant(s) will become unassigned` : 'Delete'}
                  onClick={async () => {
                    await db.transaction('rw', db.locations, db.plants, async () => {
                      await db.plants.where('locationId').equals(l.id).modify({ locationId: null });
                      await db.locations.delete(l.id);
                    });
                    toast({ title: `${l.name} removed`, body: n ? `${n} plant(s) now without a place` : undefined, icon: Trash2 });
                  }}><Trash2 size={15} /></button>
              </div>
            );
          })}
          <form className="row" style={{ gap: 8 }} onSubmit={async (e) => {
            e.preventDefault();
            if (!newLoc.trim()) return;
            await db.locations.add({ id: uid(), name: newLoc.trim(), light: 'medium', order: g.locations.length });
            setNewLoc('');
          }}>
            <input className="input grow" style={{ height: 42 }} value={newLoc} onChange={(e) => setNewLoc(e.target.value)} placeholder="New place, e.g. Hallway" />
            <button className="btn btn-sage btn-sm" type="submit"><Plus size={15} /> Add</button>
          </form>
        </Block>

        <Block icon={<Bell size={18} />} title="Notifications" desc="Reminders appear in the app; system notifications are optional.">
          <Line label="System notifications" hint="Your browser will ask for permission.">
            <Switch checked={s.notifications.enabled} label="System notifications" onChange={async (v) => {
              if (v) {
                const p = await requestNotificationPermission();
                if (p !== 'granted') { toast({ title: 'Permission not granted', body: 'In-app reminders still work.' }); return; }
              }
              save({ notifications: { ...s.notifications, enabled: v } });
            }} />
          </Line>
          <Line label="Daily summary" hint="One notification with the day's care.">
            <div className="row" style={{ gap: 8 }}>
              <input className="input" type="time" style={{ width: 120, height: 40 }} value={s.notifications.digestTime} onChange={(e) => save({ notifications: { ...s.notifications, digestTime: e.target.value } })} aria-label="Summary time" />
              <Switch checked={s.notifications.digest} onChange={(v) => save({ notifications: { ...s.notifications, digest: v } })} label="Daily summary" />
            </div>
          </Line>
          <div><button className="btn btn-ghost btn-sm" onClick={() => {
            const ok = systemNotify('Verdure', 'Notifications are working. Your plants say hello.');
            toast({ title: ok ? 'Test notification sent' : 'Shown in the app only', body: ok ? undefined : 'System notifications are off or blocked.', icon: Bell });
          }}>Send a test</button></div>
          <p className="faint" style={{ fontSize: 12.5, margin: 0 }}>Custom reminders (care type, plant, frequency, time) are managed in Care → Reminders.</p>
        </Block>

        <Block icon={<Ruler size={18} />} title="Units">
          <Line label="Temperature"><Segmented value={s.units.temp} onChange={(v) => save({ units: { ...s.units, temp: v } })} options={[{ value: 'C', label: '°C' }, { value: 'F', label: '°F' }]} /></Line>
          <Line label="Length"><Segmented value={s.units.length} onChange={(v) => save({ units: { ...s.units, length: v } })} options={[{ value: 'cm', label: 'cm' }, { value: 'in', label: 'in' }]} /></Line>
        </Block>

        <Block icon={<Globe size={18} />} title="Botanical data & photos" desc="Reference data is built in and works offline.">
          <Line label="Species photos from Wikimedia" hint="Loads public photos from Wikipedia / Wikimedia Commons (no account).">
            <Switch checked={s.onlinePhotos} onChange={(v) => save({ onlinePhotos: v })} label="Online photos" />
          </Line>
          <Line label="Automatic cut-out of plant photos" hint="Removes the background on this device so your real plants stand on the shelves. Downloads a ~40 MB model once.">
            <Switch checked={s.autoCutout} onChange={(v) => save({ autoCutout: v })} label="Automatic cut-out" />
          </Line>
          <label className="field">
            <span>Perenual API key (optional)</span>
            <input className="input" type="password" autoComplete="off" value={s.perenualKey} onChange={(e) => save({ perenualKey: e.target.value })} placeholder="sk-…" />
            <span className="hint">Extends the species search with the Perenual database (free key at perenual.com). Without a key, the curated built-in reference is used. Imported species keep unknown fields marked as "Unknown".</span>
          </label>
        </Block>

        <Block icon={<Smartphone size={18} />} title="App" desc="Verdure can be installed like a native app.">
          <AppStatus />
        </Block>

        <Block icon={<Camera size={18} />} title="Photo credits" desc="Plant photos are openly licensed; their backgrounds were removed.">
          <ul className="credits">
            {Object.entries(PLANT_PHOTOS).map(([id, p]) => (
              <li key={id}>
                <b>{LOCAL_SPECIES.find((x) => x.id === id)?.commonName ?? (p.title || id)}</b>
                <span>{p.credit} · {p.license} · <a href={p.page} target="_blank" rel="noreferrer">source</a></span>
              </li>
            ))}
          </ul>
        </Block>

        <Block icon={<Database size={18} />} title="Your data" desc="Everything is stored on this device (IndexedDB).">
          <div className="row wrap" style={{ gap: 10 }}>
            <button className="btn btn-ghost btn-sm" onClick={async () => {
              const blob = await exportData();
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `verdure-backup-${isoDate()}.json`;
              a.click();
              URL.revokeObjectURL(a.href);
            }}><Download size={15} /> Export a backup</button>
            <button className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}><Upload size={15} /> Restore a backup</button>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try { await importData(f); toast({ title: 'Backup restored' }); } catch (err) { toast({ title: 'Import failed', body: String((err as Error).message ?? err) }); }
            }} />
            <button className="btn btn-danger btn-sm" onClick={() => setConfirmReset(true)}><Trash2 size={15} /> Delete my plants & history</button>
          </div>
        </Block>
      </div>

      <footer className="about">
        <Leaf size={16} /> <span>Verdure · local-first plant journal. Botanical values are indicative; unknown data is never invented.</span>
      </footer>
      <Confirm open={confirmReset} onClose={() => setConfirmReset(false)} title="Delete all your plants?"
        body="All plants, photos, care history, reminders, favourites and wishlist will be permanently erased from this device. Settings and places are kept. Export a backup first if you might need it."
        confirmLabel="Delete everything"
        onConfirm={async () => { await resetPersonalData(); toast({ title: 'Personal data deleted', icon: Trash2 }); }} />
    </div>
  );
}

function AppStatus() {
  const { installed, canPrompt, ios } = useInstall();
  const storage = useStorageStatus();
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const isPersisted = persisted ?? storage.persisted;
  return (
    <>
      <Line label="Installation" hint={installed ? 'You are using the installed app.' : canPrompt || ios ? undefined : 'Open Verdure in Chrome, Edge or Safari (over HTTPS) to install it.'}>
        <span className={installed ? 'tag' : 'tag line'}>{installed ? 'Installed' : 'In the browser'}</span>
      </Line>
      <InstallCard />
      <Line label="Offline" hint="The app and your data work without connection. Species photos already seen stay available.">
        <span className="tag">Ready</span>
      </Line>
      <Line label="Protected storage" hint={isPersisted ? 'The browser will not clear your plants to free space.' : 'Ask the browser to never clear your plant data automatically.'}>
        {isPersisted ? <span className="tag">On</span> : <button className="btn btn-sage btn-xs" onClick={async () => setPersisted(await requestPersistentStorage())}>Protect</button>}
      </Line>
      {storage.usedMB != null && <p className="faint" style={{ fontSize: 12.5, margin: 0 }}>Space used on this device: {storage.usedMB} MB</p>}
    </>
  );
}
