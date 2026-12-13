import { Share, SquarePlus, X, MoreVertical } from 'lucide-react';
import { isIOS } from '../lib/device';

/** Step-by-step instructions for browsers that don't offer a one-tap install prompt. */
export function InstallHelp({ onClose }: { onClose: () => void }) {
  const ios = isIOS();
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Install Centimo" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="row-between">
          <h3>Install Centimo on your phone</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {ios ? (
          <ol className="install-steps">
            <li><Share size={18} /> Open this page in <b>Safari</b>, then tap the <b>Share</b> button.</li>
            <li><SquarePlus size={18} /> Choose <b>Add to Home Screen</b>.</li>
            <li>Tap <b>Add</b>. Centimo now opens like a regular app.</li>
          </ol>
        ) : (
          <ol className="install-steps">
            <li><MoreVertical size={18} /> In <b>Chrome</b>, tap the <b>⋮ menu</b> (top right).</li>
            <li><SquarePlus size={18} /> Tap <b>Install app</b> or <b>Add to Home screen</b>.</li>
            <li>Confirm. Centimo appears on your home screen and works offline.</li>
          </ol>
        )}
        <p className="muted">On a computer? Look for the install icon in Chrome or Edge’s address bar.</p>
      </div>
    </div>
  );
}
