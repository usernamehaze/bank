/**
 * "Scan a receipt" from the + menu opens the camera straight away (in the same tap, which phones require).
 * The photo is handed to the scanner on the Bookkeeping page through here.
 */
let pending: File | null = null;
export const SCAN_EVENT = 'centimo:scan-photo';

export function handOver(file: File) {
  pending = file;
  window.dispatchEvent(new Event(SCAN_EVENT));
}
export function takePending(): File | null {
  const f = pending; pending = null; return f;
}
/** Opens the phone camera. Call it directly from a tap. */
export function openReceiptCamera() {
  (document.getElementById('scan-camera') as HTMLInputElement | null)?.click();
}
