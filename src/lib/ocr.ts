/** Self-hosted OCR (tesseract.js). Loaded lazily so it doesn't slow down app start. */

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

/**
 * Downscale big phone photos and turn them into high-contrast grayscale for faster, cleaner OCR.
 * Done by hand on the pixels because Safari ignores the canvas `filter` property.
 */
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const src = await open(file);
  try {
    const scale = Math.min(1, 1800 / Math.max(src.width, src.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(src.width * scale));
    c.height = Math.max(1, Math.round(src.height * scale));
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(src.img, 0, 0, c.width, c.height);
    const px = ctx.getImageData(0, 0, c.width, c.height);
    const d = px.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = Math.max(0, Math.min(255, (g - 128) * 1.25 + 128));
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(px, 0, 0);
    return c;
  } finally {
    src.done();
  }
}

export async function recognizeReceipt(file: Blob, onProgress?: (p: OcrProgress) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: base() + 'worker.min.js',
    corePath: base(),
    langPath: base(),
    gzip: true,
    logger: (m: { status: string; progress: number }) => onProgress?.({ status: m.status, progress: m.progress }),
  });
  try {
    const { data } = await worker.recognize(await prepare(file));
    return data.text;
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
