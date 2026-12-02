import { useState } from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import { requestPersistentStorage, useInstall } from '../hooks/pwa';
import { useToast } from './ui';
import { asset } from '../lib/asset';

const KEY = 'vd:installDismissed';

/** Invitation to install Verdure as an app. `dismissible` = home banner. */
export function InstallCard({ dismissible }: { dismissible?: boolean }) {
  const { installed, canPrompt, ios, install } = useInstall();
  const toast = useToast();
  const [hidden, setHidden] = useState(() => {
    try { return dismissible ? localStorage.getItem(KEY) === '1' : false; } catch { return false; }
  });
  if (installed || hidden || (!canPrompt && !ios)) return null;
  return (
    <div className="install-card">
      <img src={asset('pwa-192x192.png')} alt="" className="install-icon" />
      <div className="grow">
        <div style={{ fontWeight: 700 }}>Install Verdure as an app</div>
        {ios ? (
          <div className="faint" style={{ fontSize: 13 }}>
            Tap <Share size={13} style={{ verticalAlign: -2 }} /> <b>Share</b>, then <SquarePlus size={13} style={{ verticalAlign: -2 }} /> <b>Add to Home Screen</b>.
          </div>
        ) : (
          <div className="faint" style={{ fontSize: 13 }}>Its own icon, full screen, works offline.</div>
        )}
      </div>
      {canPrompt && (
        <button className="btn btn-primary btn-sm" onClick={async () => {
          const ok = await install();
          if (ok) {
            await requestPersistentStorage();
            toast({ title: 'Verdure installed', body: 'Open it from your home screen or apps.' });
          }
        }}><Download size={15} /> Install</button>
      )}
      {dismissible && (
        <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label="Hide" onClick={() => {
          try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
          setHidden(true);
        }}><X size={14} /></button>
      )}
    </div>
  );
}
