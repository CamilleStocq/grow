import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, Heart as HeartIcon, X, type LucideIcon } from 'lucide-react';
import { cx } from '../lib/format';
import { PlantVisual } from './PlantVisual';
import type { ArtForm, PotColor } from '../types';

/* ---------------- Modal / bottom sheet ---------------- */

export function Modal({
  open, onClose, title, eyebrow, children, footer, size,
}: {
  open: boolean; onClose: () => void; title: ReactNode; eyebrow?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'wide' | 'narrow';
}) {
  const [closing, setClosing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    setClosing(true);
    setTimeout(() => {
      setClosing(false);
      onClose();
    }, 180);
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setTimeout(() => ref.current?.querySelector<HTMLElement>('input:not([type=file]),select,textarea,button.btn')?.focus(), 60);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);
  if (!open) return null;
  return createPortal(
    <div className={cx('overlay', closing && 'closing')} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className={cx('modal', size)} role="dialog" aria-modal="true" ref={ref}>
        <div className="modal-head">
          <div>
            {eyebrow && <div className="eyebrow" style={{ marginBottom: 4 }}>{eyebrow}</div>}
            <h2 className="h2">{title}</h2>
          </div>
          <button className="icon-btn" onClick={close} aria-label="Close"><X size={18} strokeWidth={1.6} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ---------------- Confirm ---------------- */

export function Confirm({
  open, title, body, confirmLabel = 'Delete', onConfirm, onClose,
}: { open: boolean; title: string; body: ReactNode; confirmLabel?: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="narrow"
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-terra" onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>
      </>}>
      <p className="muted" style={{ margin: 0 }}>{body}</p>
    </Modal>
  );
}

/* ---------------- Toasts ---------------- */

interface Toast { id: number; title: string; body?: string; icon?: LucideIcon; action?: { label: string; run: () => void } }
const ToastCtx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setItems((l) => [...l.slice(-2), { ...t, id }]);
    setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), t.action ? 6000 : 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {createPortal(
        <div className="toasts" role="status" aria-live="polite">
          {items.map((t) => {
            const Icon = t.icon ?? Check;
            return (
              <div className="toast" key={t.id}>
                <span className="ico"><Icon size={16} strokeWidth={1.8} /></span>
                <div className="grow"><b>{t.title}</b>{t.body && <small>{t.body}</small>}</div>
                {t.action && (
                  <button onClick={() => { t.action!.run(); setItems((l) => l.filter((x) => x.id !== t.id)); }}>{t.action.label}</button>
                )}
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}

/* ---------------- Heart ---------------- */

export function Heart({ on, onToggle, size, label = 'favourites' }: { on: boolean; onToggle: () => void; size?: 'sm'; label?: string }) {
  const [pop, setPop] = useState(0);
  return (
    <button
      className={cx('heart', on && 'on', pop > 0 && 'pop', size)}
      aria-pressed={on}
      aria-label={on ? `Remove from ${label}` : `Add to ${label}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!on) setPop((p) => p + 1);
        onToggle();
      }}
    >
      <HeartIcon key={pop} size={size === 'sm' ? 15 : 17} strokeWidth={1.7} />
      {pop > 0 && on && (
        <span className="burst" key={'b' + pop}>
          {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ ['--a' as string]: `${i * 45}deg` }} />)}
        </span>
      )}
    </button>
  );
}

/* ---------------- Misc ---------------- */

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span />
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} className={cx(value === o.value && 'active')} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  title, body, art = 'generic', pot = 'cream', action,
}: { title: string; body: ReactNode; art?: ArtForm; pot?: PotColor; action?: ReactNode }) {
  return (
    <div className="empty">
      <PlantVisual plant={{ art, pot }} className="art" />
      <h3 className="h2">{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  );
}

export function Unknown({ children = 'Unknown' }: { children?: ReactNode }) {
  return <span className="unknown">{children}</span>;
}

export function Val({ v }: { v: ReactNode | null | undefined }) {
  return v == null || v === '' ? <Unknown /> : <>{v}</>;
}
