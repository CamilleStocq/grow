import { useEffect, useState } from 'react';
import { HashRouter, NavLink, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import { CalendarDays, Camera, Compass, House, Leaf, UserRound, BellRing } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Onboarding from './pages/Onboarding';
import ScanPage from './pages/Scan';
import { ensureSeed } from './db/seed';
import { requestPersistentStorage } from './hooks/pwa';
import { db } from './db/db';
import { ToastProvider, useToast } from './components/ui';
import { PlantVisual } from './components/PlantVisual';
import { useGarden } from './hooks/data';
import { collectDueReminders, systemNotify } from './services/reminders';
import { CARE_META } from './lib/careMeta';
import { isoDate } from './lib/format';
import HomePage from './pages/Home';
import PlantsPage from './pages/Plants';
import PlantDetailPage from './pages/PlantDetail';
import CarePage from './pages/Care';
import DiscoverPage from './pages/Discover';
import SpeciesPage from './pages/SpeciesDetail';
import ProfilePage from './pages/Profile';

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    ensureSeed().then(() => { setReady(true); requestPersistentStorage(); }).catch((e) => setError(String(e)));
  }, []);
  if (error) return <div className="splash"><div><h1 className="h2">Storage unavailable</h1><p className="muted">{error}<br />Private browsing can block the local database.</p></div></div>;
  if (!ready) return <Splash />;
  return (
    <HashRouter>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </HashRouter>
  );
}

function Splash() {
  return (
    <div className="splash">
      <div>
        <PlantVisual plant={{ speciesId: 'monstera-deliciosa' }} className="splash-img" />
        <div className="eyebrow" style={{ marginTop: 8 }}>Verdure</div>
      </div>
    </div>
  );
}

const TABS = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/plants', label: 'My Plants', icon: Leaf },
  { to: '/care', label: 'Care', icon: CalendarDays },
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

function Shell() {
  const loc = useLocation();
  const g = useGarden();
  const urgent = g.tasks.filter((t) => t.bucket === 'overdue' || t.bucket === 'today').length;
  useReminderLoop(urgent);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);
  const pageKey = loc.pathname.split('/').slice(0, 3).join('/');
  const nav = useNavigate();
  // Each screen follows its own reference image (see styles: data-theme)
  const seg = loc.pathname.split('/')[1] ?? '';
  const theme = seg === 'plants' && !loc.pathname.split('/')[2] ? 'sage' : seg === 'profile' ? 'sage' : seg === 'care' ? 'fresh' : seg === 'discover' && !loc.pathname.split('/')[2] ? 'olive' : 'lime';
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  if (g.ready && !g.settings.onboarded && g.plants.length === 0) return <Onboarding />;
  return (
    <div className="app">
      <main key={pageKey} className="page-enter">
        <Routes location={loc}>
          <Route path="/" element={<HomePage />} />
          <Route path="/plants" element={<PlantsPage />} />
          <Route path="/plants/:id" element={<PlantDetailPage />} />
          <Route path="/care" element={<CarePage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/discover/:id" element={<SpeciesPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/scan" element={<ScanPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <nav className="nav" aria-label="Main" hidden={seg === 'scan'}>
        {TABS.map(({ to, label, icon: Icon, end }, i) => (
          <span key={to} style={{ display: 'contents' }}>
            {i === 3 && (
              <button className="nav-fab" onClick={() => nav('/scan')} aria-label="Scan a plant" title="Add a plant from a photo">
                <Camera size={22} strokeWidth={1.8} />
              </button>
            )}
            <NavLink to={to} end={end} title={label} className={({ isActive }) => (isActive ? "active" : "")}>
              <Icon size={20} strokeWidth={1.7} />
              <span>{label}</span>
              {to === '/care' && urgent > 0 && <span className="badge">{urgent}</span>}
            </NavLink>
          </span>
        ))}
      </nav>
    </div>
  );
}

/** Checks reminders & the daily digest every 30 s while the app is open. */
function useReminderLoop(tasksToday: number) {
  const toast = useToast();
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (stop) return;
      const due = await collectDueReminders();
      const settings = await db.settings.get('me');
      for (const r of due) {
        const plant = r.plantId ? await db.plants.get(r.plantId) : null;
        const title = `${CARE_META[r.type].task}${plant ? ` · ${plant.name}` : ''}`;
        const body = r.type === 'water' ? 'Check the soil first — water only if the top layer is dry.' : 'Your scheduled care reminder.';
        if (settings?.notifications.enabled) systemNotify(title, body);
        toast({ title, body, icon: BellRing });
      }
      // daily digest
      if (settings?.notifications.enabled && settings.notifications.digest) {
        const now = new Date();
        const [h, m] = settings.notifications.digestTime.split(':').map(Number);
        const today = isoDate(now);
        if (settings.notifications.lastDigest !== today && (now.getHours() > h || (now.getHours() === h && now.getMinutes() >= m))) {
          await db.settings.update('me', { notifications: { ...settings.notifications, lastDigest: today } });
          if (tasksToday > 0) systemNotify('Today in your plant collection', `${tasksToday} care task${tasksToday > 1 ? 's' : ''} to look at.`);
        }
      }
    };
    tick();
    const t = setInterval(tick, 30_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [toast, tasksToday]);
}
