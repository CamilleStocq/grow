import { compressImage } from './backup';

/* ------------------------------------------------------------------
 * Automatic cut-out (background removal), fully in the browser.
 * Uses @imgly/background-removal (ISNet model via ONNX Runtime Web).
 * The photo never leaves the device; only the model files (~40 MB)
 * are downloaded once from the IMG.LY CDN and then cached by the
 * browser. The library is loaded lazily so it doesn't weigh on the app.
 * ------------------------------------------------------------------ */

export type CutoutProgress = (label: string, ratio: number) => void;

export async function makeCutout(photo: Blob, onProgress?: CutoutProgress): Promise<Blob> {
  onProgress?.('Preparing', 0);
  const { removeBackground } = await import('@imgly/background-removal');
  const input = await compressImage(photo, 1200, 0.92);
  const raw = await removeBackground(input, {
    model: 'isnet_quint8',
    output: { format: 'image/png' },
    progress: (key, current, total) => {
      const downloading = key.startsWith('fetch');
      onProgress?.(downloading ? 'Downloading the cut-out model (first time only)' : 'Cutting out your plant', total ? current / total : 0);
    },
  });
  onProgress?.('Finishing', 1);
  return trimTransparent(raw, 900);
}

/** Crops the empty transparent margins so the pot sits right on the shelf. */
async function trimTransparent(blob: Blob, max: number): Promise<Blob> {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) throw new Error('No plant was detected in this photo. Try a picture with the whole plant and a plain background.');
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(width - 1, x1 + pad); y1 = Math.min(height - 1, y1 + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const scale = Math.min(1, max / Math.max(w, h));
  const out = document.createElement('canvas');
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  out.getContext('2d')!.drawImage(c, x0, y0, w, h, 0, 0, out.width, out.height);
  return new Promise((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error('Export failed'))), 'image/png'));
}
