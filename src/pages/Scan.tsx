import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Image as ImageIcon, Plus, X, Zap, ZapOff } from 'lucide-react';
import { PlantForm } from '../components/PlantForm';
import { cx } from '../lib/format';

/* Scan screen (images 2, 4 and 6): full camera view with a scan frame,
   captured shots below, big round shutter. The photo then opens the
   "Add a plant" form, where its background is removed automatically. */

export default function ScanPage() {
  const nav = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'starting' | 'live' | 'nocamera'>('starting');
  const [shots, setShots] = useState<{ blob: Blob; url: string }[]>([]);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [adding, setAdding] = useState(false);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false });
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        stream.current = s;
        if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
        const caps = s.getVideoTracks()[0]?.getCapabilities?.() as { torch?: boolean } | undefined;
        setTorch(caps?.torch ? false : null);
        setState('live');
      } catch {
        setState('nocamera');
      }
    })();
    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const capture = async () => {
    const v = video.current;
    if (!v || state !== 'live') { fileRef.current?.click(); return; }
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.9));
    if (!blob) return;
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    setShots((l) => [...l, { blob, url: URL.createObjectURL(blob) }].slice(-3));
  };

  const toggleTorch = async () => {
    const track = stream.current?.getVideoTracks()[0];
    if (!track || torch == null) return;
    await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }).catch(() => {});
    setTorch(!torch);
  };

  const main = shots[shots.length - 1];
  return createPortal(
    <div className="scan">
      <div className="scan-view">
        {state !== 'nocamera' && <video ref={video} playsInline muted className="scan-video" />}
        {state === 'nocamera' && (main ? <img src={main.url} alt="" className="scan-video" /> : (
          <div className="scan-nocam">
            <p>No camera available here.<br />Choose a photo of your plant instead.</p>
            <button className="btn btn-primary" onClick={() => fileRef.current?.click()}><ImageIcon size={16} /> Choose a photo</button>
          </div>
        ))}
        <div className={cx('scan-flash', flash && 'on')} />
        <div className="scan-frame" aria-hidden><i /><i /><i /><i /><b /></div>
        <div className="scan-top">
          <button className="go-back" onClick={() => nav(-1)}><span><ArrowLeft size={17} /></span>Go Back</button>
          {torch != null && <button className="scan-circle" onClick={toggleTorch} aria-label="Torch">{torch ? <ZapOff size={20} /> : <Zap size={20} />}</button>}
        </div>
      </div>

      <div className="scan-thumbs">
        {shots.map((s, i) => (
          <div key={s.url} className="scan-thumb">
            <img src={s.url} alt="" />
            <button aria-label="Remove photo" onClick={() => setShots((l) => l.filter((_, n) => n !== i))}><X size={11} /></button>
          </div>
        ))}
      </div>

      <div className="scan-controls">
        <button className="scan-side" onClick={() => fileRef.current?.click()} aria-label="Choose from gallery"><ImageIcon size={22} strokeWidth={1.6} /></button>
        <button className="shutter" onClick={capture} aria-label="Take photo"><span /></button>
        <button className="scan-side" onClick={() => main && setAdding(true)} disabled={!main} aria-label="Add this plant"><Plus size={22} strokeWidth={1.6} /></button>
      </div>

      {main && (
        <button className="scan-result" onClick={() => setAdding(true)}>
          <img src={main.url} alt="" />
          <span className="grow"><b>New plant</b><small>Background removed automatically</small></span>
          <span className="scan-go"><ArrowRight size={18} /></span>
        </button>
      )}

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (f) setShots((l) => [...l, { blob: f, url: URL.createObjectURL(f) }].slice(-3));
      }} />
      <PlantForm open={adding} onClose={() => setAdding(false)} initialPhoto={main?.blob ?? null} onSaved={(p) => nav(`/plants?added=${p.id}`)} />
    </div>,
    document.body,
  );
}
