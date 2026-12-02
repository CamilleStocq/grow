/**
 * The app behaves like a native app: the page always fits the screen and
 * cannot be zoomed (pinch, double-tap, Ctrl + wheel, Ctrl + / -).
 * The viewport meta tag handles most browsers; iOS Safari ignores it for
 * pinch-zoom, so gestures are blocked here too.
 */
export function disableZoom() {
  const stop = (e: Event) => e.preventDefault();
  // iOS Safari pinch
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  // two-finger pinch on other touch browsers
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  // double-tap zoom
  let lastTap = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTap < 300 && !(e.target as HTMLElement).closest('input, textarea, select')) e.preventDefault();
    lastTap = now;
  }, { passive: false });
  // desktop: Ctrl/Cmd + wheel or trackpad pinch, Ctrl/Cmd + / - / 0
  window.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0', 'Add', 'Subtract'].includes(e.key)) e.preventDefault();
  });
}
