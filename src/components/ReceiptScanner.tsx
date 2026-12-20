import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, FileText, ImageUp, Loader2, ScanLine, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useStore } from '../lib/store';
import { parseReceipt, type ParsedReceipt } from '../lib/receiptParser';
import { recognizeReceipt, thumbnail, UnreadableImage } from '../lib/ocr';
import { SCAN_EVENT, takePending } from '../lib/pendingScan';
import { php, today, uid, cur } from '../lib/format';
import type { PayMethod } from '../lib/types';
import { Card, Field } from './ui';

const SAMPLE = `MORE POWER ILOILO
Electric Bill / Official Receipt
OR No. 88123
Date: 12/05/2026
kWh consumed 214
VAT 12%  265.71
TOTAL AMOUNT DUE  2,480.55`;

export function ReceiptScanner({ categories }: { categories: string[] }) {
  const { update, flash } = useStore();
  const [busy, setBusy] = useState<{ status: string; progress: number } | null>(null);
  const [preview, setPreview] = useState('');
  const [rawText, setRawText] = useState('');
  const [showText, setShowText] = useState(false);
  const [form, setForm] = useState<{ merchant: string; date: string; total: string; vat: string; category: string; method: PayMethod; receiptNo: string } | null>(null);
  const [confidence, setConfidence] = useState(0);
  const [checked, setChecked] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // "Scan a receipt" from the + menu opens #/books?scan: bring the scanner into view.
  useEffect(() => {
    if (!window.location.hash.includes('scan')) return;
    cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', '#/books');
  }, []);

  const fill = (r: ParsedReceipt) => {
    setConfidence(r.confidence);
    setChecked(!!r.totalLabeled);
    setForm({
      // A hard-to-read photo gives junk names; leave the box empty rather than fill it with nonsense.
      merchant: r.confidence >= 2 / 3 ? r.merchant ?? '' : '',
      date: r.date ?? today(),
      total: r.total !== undefined ? String(r.total) : '',
      vat: r.vat !== undefined ? String(r.vat) : '',
      category: categories.includes(r.category) ? r.category : 'Other',
      method: 'cash',
      receiptNo: r.confidence >= 2 / 3 ? r.receiptNo ?? '' : '',
    });
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    setForm(null);
    setBusy({ status: 'Starting scanner', progress: 0 });
    try {
      setPreview(await thumbnail(file));
      const text = await recognizeReceipt(file, (p) => setBusy({ status: p.status, progress: p.progress }));
      setRawText(text);
      fill(parseReceipt(text));
    } catch (err) {
      if (err instanceof UnreadableImage) flash('Could not open that photo', 'Take the photo with the camera button, or save it as JPG or PNG first.', 'warning');
      else flash('Could not read the receipt', 'Try a clearer, well-lit photo, or type the details.', 'warning');
      setForm({ merchant: '', date: today(), total: '', vat: '', category: 'Other', method: 'cash', receiptNo: '' });
      console.error(err);
    } finally {
      setBusy(null);
    }
  };

  // A photo taken from "Scan a receipt" in the + menu: read it right away.
  useEffect(() => {
    const run = () => { const f = takePending(); if (f) { cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); onFile(f); } };
    run();
    window.addEventListener(SCAN_EVENT, run);
    return () => window.removeEventListener(SCAN_EVENT, run);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const amount = Number(form.total);
    if (!amount || amount <= 0) return;
    update((s) => ({
      ...s,
      entries: [...s.entries, {
        id: uid(), date: form.date, type: 'expense', amount, category: form.category, method: form.method,
        note: [form.merchant, form.receiptNo && `#${form.receiptNo}`].filter(Boolean).join(' '), vat: Number(form.vat) || undefined, ref: form.receiptNo || undefined,
      }],
    }));
    flash('Receipt saved', `${php(amount)} · ${form.category}`);
    setForm(null);
    setPreview('');
    setRawText('');
  };

  const label = busy && ({ 'loading tesseract core': 'Loading scanner', 'initializing tesseract': 'Starting scanner', 'loading language traineddata': 'Loading language', 'initializing api': 'Getting ready', 'recognizing text': 'Reading receipt' } as Record<string, string>)[busy.status];

  return (
    <Card title={<><ScanLine size={18} style={{ verticalAlign: -3 }} /> Scan a receipt</>} className="span-2">
      <div className="scan" ref={cardRef} id="scan">
        <div className="scan-drop">
          {preview ? <img src={preview} alt="Receipt preview" /> : <Camera size={36} />}
          <div className="scan-btns">
            <label className={`btn ${busy ? 'disabled' : ''}`}>
              <Camera size={16} /> {preview ? 'Scan another' : 'Take photo'}
              <input type="file" accept="image/*" capture="environment" hidden disabled={!!busy} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <label className={`btn ghost ${busy ? 'disabled' : ''}`}>
              <ImageUp size={16} /> Choose photo
              <input type="file" accept="image/*" hidden disabled={!!busy} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          </div>
          <button type="button" className="link" onClick={() => { setPreview(''); setRawText(SAMPLE); fill(parseReceipt(SAMPLE)); }}>Try a sample receipt</button>
          <small className="muted">Read on your device. The photo is never uploaded.</small>
        </div>
        <div className="scan-result">
          {busy && (
            <div className="scan-busy">
              <Loader2 className="spin" size={22} />
              <div><b>{label ?? 'Working'}…</b><div className="progress"><div className="progress-bar" style={{ width: `${Math.round(busy.progress * 100)}%` }} /></div><small className="muted">First scan downloads the reader (~7 MB), then it works offline.</small></div>
            </div>
          )}
          {!busy && !form && <>
            <p className="muted">Snap a photo of any receipt or bill. Centimo reads the store, date, total and VAT, then saves it as an expense.</p>
            <p className="muted small"><b>For the best reading:</b> flat receipt, good light, phone straight above, receipt filling the screen.</p>
          </>}
          {form && (
            <form className="form" onSubmit={save}>
              {confidence === 1 && checked
                ? <p className="note"><CheckCircle2 size={15} className="ico" aria-hidden /> Read everything, and the total matches the receipt’s own maths. Please double-check.</p>
                : confidence >= 2 / 3
                  ? <p className="note warn"><AlertTriangle size={15} className="ico" aria-hidden /> Some details were unclear. Please check the boxes below and fill in what’s missing.</p>
                  : (
                    <div className="note warn scan-retry">
                      <p><AlertTriangle size={15} className="ico" aria-hidden /> <b>The photo is hard to read.</b> Taking it again usually fixes this:</p>
                      <ul>
                        <li>Put the receipt flat on a dark table, in good light (no shadow from your phone).</li>
                        <li>Hold the phone straight above it and fill the screen with the receipt.</li>
                        <li>Tap the screen to focus and hold still.</li>
                      </ul>
                      <p className="muted small">Or type the total and date below.</p>
                    </div>
                  )}
              <Field label="Store / supplier"><input value={form.merchant} onChange={(e) => setForm({ ...form, merchant: e.target.value })} /></Field>
              <div className="row">
                <Field label={`Total (${cur()})`}><input required type="number" min="0" step="0.01" inputMode="decimal" value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} /></Field>
                <Field label={`VAT (${cur()})`}><input type="number" min="0" step="0.01" inputMode="decimal" value={form.vat} onChange={(e) => setForm({ ...form, vat: e.target.value })} /></Field>
              </div>
              <div className="row">
                <Field label="Date"><input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
                <Field label="Receipt no."><input value={form.receiptNo} onChange={(e) => setForm({ ...form, receiptNo: e.target.value })} /></Field>
              </div>
              <div className="row">
                <Field label="Category"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Paid via"><select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PayMethod })}><option value="cash">Cash</option><option value="ewallet">E-wallet</option><option value="bank">Bank</option></select></Field>
              </div>
              <div className="row">
                <button className="btn">Save expense</button>
                {rawText && <button type="button" className="btn ghost" onClick={() => setShowText((s) => !s)}><FileText size={16} /> {showText ? 'Hide' : 'Show'} text read</button>}
              </div>
              {showText && <pre className="ocr-text">{rawText}</pre>}
            </form>
          )}
        </div>
      </div>
    </Card>
  );
}
