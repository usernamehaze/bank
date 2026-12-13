// Copies the OCR engine + English language data into public/ocr so receipt scanning
// is self-hosted (no third-party CDN) and can work offline after the first use.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const out = join(root, 'public', 'ocr');
mkdirSync(out, { recursive: true });

const pkgDir = (name) => dirname(require.resolve(`${name}/package.json`));
const files = [
  [join(pkgDir('tesseract.js'), 'dist', 'worker.min.js'), 'worker.min.js'],
  ...['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'].map((f) => [join(pkgDir('tesseract.js-core'), f), f]),
  [join(pkgDir('@tesseract.js-data/eng'), '4.0.0_best_int', 'eng.traineddata.gz'), 'eng.traineddata.gz'],
];

for (const [src, name] of files) {
  if (!existsSync(src)) {
    console.warn(`[copy-ocr] missing ${src} — receipt scanning will be unavailable`);
    continue;
  }
  copyFileSync(src, join(out, name));
}
console.log(`[copy-ocr] OCR assets ready in public/ocr (${files.length} files)`);
