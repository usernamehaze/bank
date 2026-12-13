import { useEffect, useState } from 'react';
import { Clock, XCircle } from 'lucide-react';
import { decodeSnapshot, isExpired, type Snapshot } from './lib/share';
import { LenderReport } from './components/LenderReport';

/** Public page a lender sees when opening a share link. All data comes from the link itself. */
export default function LenderPage() {
  const token = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('d') ?? '';
  const [r, setR] = useState<{ snap: Snapshot; fingerprint: string } | null | undefined>(undefined);
  useEffect(() => {
    decodeSnapshot(token).then(setR);
  }, [token]);

  return (
    <div className="pay-page lender-page">
      <div className="pay-card wide">
        {r === undefined ? <p className="muted center">Opening report…</p>
          : r === null ? (
            <><h2><XCircle size={22} style={{ verticalAlign: -4 }} /> Report link not valid</h2><p className="muted">Ask the business owner to share again from their Centimo app.</p></>
          ) : isExpired(r.snap) ? (
            <><h2><Clock size={22} style={{ verticalAlign: -4 }} /> This share has expired</h2><p className="muted">{r.snap.business.name} shared this with {r.snap.lender} until {new Date(r.snap.expiresAt).toLocaleDateString('en-PH')}. Ask the owner to share again if you still need it.</p></>
          ) : <LenderReport snap={r.snap} fingerprint={r.fingerprint} />}
        <p className="muted center"><small>Shared with consent through Centimo</small></p>
      </div>
    </div>
  );
}
