/** Self-hosted OCR (tesseract.js). Loaded lazily so it doesn't slow down app start. */
import { parseReceipt } from './receiptParser';

export interface OcrProgress {
  status: string;
  progress: number; // 0..1
}

const base = () => new URL('ocr/', document.baseURI).href;

type Drawable = { img: CanvasImageSource; width: number; height: number; done: () => void };

/** Thrown when the phone hands over a photo this browser cannot open (e.g. HEIC on some Androids). */
export class UnreadableImage extends Error {}

/**
 * Open a photo from the camera or gallery. createImageBitmap is fastest and honours EXIF rotation,
 * but older iPhones and some Android browsers reject certain photos; fall back to an <img>.
 */
async function open(file: Blob): Promise<Drawable> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { img: bmp, width: bmp.width, height: bmp.height, done: () => bmp.close() };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return { img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
    } catch {
      URL.revokeObjectURL(url);
      throw new UnreadableImage('This photo format could not be opened.');
    }
  }
}

/* ---------- cleaning up a phone photo before reading it ---------- */

type Gray = { w: number; h: number; g: Float32Array };

const toGray = (c: HTMLCanvasElement): Gray => {
  const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
  const g = new Float32Array(c.width * c.height);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return { w: c.width, h: c.height, g };
};

const toCanvas = ({ w, h, g }: Gray): HTMLCanvasElement => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!; const px = ctx.createImageData(w, h);
  for (let j = 0, i = 0; j < g.length; j++, i += 4) { const v = g[j] < 0 ? 0 : g[j] > 255 ? 255 : g[j]; px.data[i] = px.data[i + 1] = px.data[i + 2] = v; px.data[i + 3] = 255; }
  ctx.putImageData(px, 0, 0); return c;
};

/** Otsu's threshold: the gray level that best splits paper from background (or ink from paper). */
function otsu(g: Float32Array): number {
  const hist = new Float64Array(256); for (const v of g) hist[v < 0 ? 0 : v > 255 ? 255 : v | 0]++;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let wB = 0, sumB = 0, best = 0, t = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = g.length - wB; if (!wF) break;
    sumB += i * hist[i]; const mB = sumB / wB, mF = (sum - sumB) / wF; const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; t = i; }
  }
  return t;
}

/** Box blur with an integral image: fast at any radius. */
function boxBlur({ w, h, g }: Gray, r: number): Float32Array {
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      out[y * w + x] = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}

/** The receipt is the big bright area: crop away the table around it. */
function paperBox(src: Gray): { x: number; y: number; w: number; h: number } {
  const { w, h, g } = src; const t = otsu(g);
  const rows = new Float32Array(h), cols = new Float32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y * w + x] > t) { rows[y]++; cols[x]++; }
  const span = (a: Float32Array, n: number, need: number) => { let lo = 0, hi = a.length - 1; while (lo < hi && a[lo] < need * n) lo++; while (hi > lo && a[hi] < need * n) hi--; return [lo, hi]; };
  const [y0, y1] = span(rows, w, 0.25), [x0, x1] = span(cols, h, 0.25);
  const bw = x1 - x0, bh = y1 - y0;
  // Only crop when it clearly found a smaller sheet; otherwise keep the whole photo.
  if (bw < w * 0.25 || bh < h * 0.25 || (bw > w * 0.97 && bh > h * 0.97)) return { x: 0, y: 0, w, h };
  const m = Math.round(Math.max(bw, bh) * 0.01);
  const x = Math.max(0, x0 - m), y = Math.max(0, y0 - m);
  return { x, y, w: Math.min(w, x1 + m) - x, h: Math.min(h, y1 + m) - y };
}

/** Find the tilt: text lines line up best (sharpest row profile) at the right angle. */
function skewAngle(src: Gray): number {
  const k = Math.min(1, 500 / Math.max(src.w, src.h));
  const w = Math.max(1, Math.round(src.w * k)), h = Math.max(1, Math.round(src.h * k));
  const bg = boxBlur(src, Math.max(4, Math.round(Math.max(src.w, src.h) / 40)));
  const dark: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = Math.min(src.h - 1, Math.round(y / k)) * src.w + Math.min(src.w - 1, Math.round(x / k));
    if (src.g[i] < bg[i] * 0.85) dark.push([x - w / 2, y - h / 2]);
  }
  if (dark.length < 50) return 0;
  const score = (deg: number) => {
    const a = (deg * Math.PI) / 180, sin = Math.sin(a), cos = Math.cos(a);
    const prof = new Float32Array(h * 2);
    for (const [x, y] of dark) { const r = Math.round(y * cos - x * sin + h); if (r >= 0 && r < prof.length) prof[r]++; }
    let s = 0; for (let i = 1; i < prof.length; i++) s += (prof[i] - prof[i - 1]) ** 2; return s;
  };
  let best = 0, bestS = -1;
  for (let d = -12; d <= 12; d += 1) { const sc = score(d); if (sc > bestS) { bestS = sc; best = d; } }
  for (let d = best - 0.9; d <= best + 0.9; d += 0.3) { const sc = score(d); if (sc > bestS) { bestS = sc; best = d; } }
  return Math.abs(best) < 0.4 ? 0 : best;
}

/**
 * Make the photo easy to read: crop to the paper, straighten it, size the text right, remove shadows,
 * and boost faded print. Done by hand on the pixels because Safari ignores the canvas `filter` property.
 */
export async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const src = await open(file);
  try {
    // 1. Working copy, 1600px on the long side (small photos are enlarged, which helps tiny print).
    const k = Math.min(2.5, 1600 / Math.max(src.width, src.height));
    let c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
    let ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src.img, 0, 0, c.width, c.height);

    // 2. Find the tilt on the whole photo, then straighten (corners filled dark like the table).
    const angle = skewAngle(toGray(c));
    const rad = (-angle * Math.PI) / 180, cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
    const RW = Math.round(c.width * cos + c.height * sin), RH = Math.round(c.width * sin + c.height * cos);
    const rot = document.createElement('canvas'); rot.width = RW; rot.height = RH;
    const rctx = rot.getContext('2d', { willReadFrequently: true })!;
    rctx.fillStyle = '#000'; rctx.fillRect(0, 0, RW, RH); rctx.imageSmoothingQuality = 'high';
    rctx.translate(RW / 2, RH / 2); rctx.rotate(rad); rctx.drawImage(c, -c.width / 2, -c.height / 2);
    // 3. Crop to the receipt, then size it so letters are big enough for the reader (~2000px).
    const box = paperBox(toGray(rot));
    const k2 = Math.min(3, 2000 / Math.max(box.w, box.h));
    const W = Math.round(box.w * k2), H = Math.round(box.h * k2);
    c = document.createElement('canvas'); c.width = W; c.height = H;
    ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(rot, box.x, box.y, box.w, box.h, 0, 0, W, H);

    // 4. Remove shadows: divide by the blurred background, so the paper becomes evenly white.
    const gray = toGray(c);
    const bg = boxBlur(gray, Math.max(12, Math.round(Math.max(W, H) / 25)));
    const g = gray.g;
    // Anything much darker than the paper around it is table, not receipt: blank it out.
    const bgSorted = Float32Array.from(bg).sort();
    const paperBg = bgSorted[Math.floor(bgSorted.length * 0.85)];
    for (let i = 0; i < g.length; i++) g[i] = bg[i] < paperBg * 0.55 ? 255 : Math.min(255, (g[i] / Math.max(1, bg[i])) * 230);
    // 5. Smooth out grain, then stretch contrast so faded ink turns dark and paper turns white.
    const sm = boxBlur(gray, Math.max(1, Math.round(Math.max(W, H) / 900)));
    const sorted = Float32Array.from(sm).sort();
    const paper = sorted[Math.floor(sorted.length * 0.6)];
    // Ink level: the typical value among the clearly darker pixels.
    const darker: number[] = [];
    for (let i = 0; i < sm.length; i += 3) if (sm[i] < paper * 0.88) darker.push(sm[i]);
    darker.sort((x, y) => x - y);
    const ink = darker.length > 100 ? darker[Math.floor(darker.length * 0.5)] : sorted[Math.floor(sorted.length * 0.02)];
    const lo = ink - (paper - ink) * 0.15, hi = paper - (paper - ink) * 0.3;
    const span = Math.max(12, hi - lo);
    for (let i = 0; i < g.length; i++) { const v = ((sm[i] - lo) / span) * 255; g[i] = v < 0 ? 0 : v > 255 ? 255 : v; }
    return toCanvas(gray);
  } finally {
    src.done();
  }
}

/** Score a reading: did we find a total next to its label, a date and a name? */
function readingScore(text: string): number {
  const p = parseReceipt(text);
  const words = (text.match(/[A-Za-z]{3,}/g) ?? []).length;
  return (p.totalLabeled ? 4 : p.total !== undefined ? 1 : 0) + (p.date ? 2 : 0) + (p.merchant ? 1 : 0) + Math.min(2, words / 30);
}

export async function recognizeReceipt(file: Blob, onProgress?: (p: OcrProgress) => void): Promise<string> {
  const { createWorker, PSM } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: base() + 'worker.min.js',
    corePath: base(),
    langPath: base(),
    gzip: true,
    logger: (m: { status: string; progress: number }) => onProgress?.({ status: m.status, progress: m.progress }),
  });
  try {
    const img = await prepare(file);
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN, preserve_interword_spaces: '1', user_defined_dpi: '300' });
    const first = (await worker.recognize(img)).data.text;
    if (readingScore(first) >= 7) return first;
    // Not sure yet: read it again as one block of text and keep the better reading.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    const second = (await worker.recognize(img)).data.text;
    return readingScore(second) > readingScore(first) ? second : first;
  } finally {
    await worker.terminate();
  }
}

/** Small JPEG thumbnail (data URL) to keep with the expense. */
export async function thumbnail(file: Blob, max = 360): Promise<string> {
  const src = await open(file);
  try {
    const scale = Math.min(1, max / Math.max(src.width, src.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(src.width * scale));
    c.height = Math.max(1, Math.round(src.height * scale));
    c.getContext('2d')!.drawImage(src.img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.6);
  } finally {
    src.done();
  }
}
