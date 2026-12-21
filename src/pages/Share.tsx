import { useEffect, useMemo, useState } from 'react';
import { requireVerified } from '../components/VerifyCode';
import { requirePin } from '../components/PinPrompt';
import { Ban, Check, Copy, Eye, Fingerprint, Info, Link2, Lock, Share2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { buildSnapshot, consentStatus, encodeSnapshot, LENDERS, SCOPES, shareLink } from '../lib/share';
import { timeAgo } from '../lib/format';
import type { Consent, ShareScope } from '../lib/types';
import { Badge, Card, Empty, Field } from '../components/ui';
import { QrCode } from '../components/QrCode';
import { LenderReport } from '../components/LenderReport';

const DURATIONS = [7, 30, 90];
const QR_MAX = 1800; // characters that still scan reliably

export default function Share() {
  const { state, update, flash } = useStore();
  const [lender, setLender] = useState(LENDERS[0]);
  const [purpose, setPurpose] = useState('Working capital loan application');
  const [days, setDays] = useState(30);
  const [scopes, setScopes] = useState<ShareScope[]>(SCOPES.filter((s) => s.defaultOn).map((s) => s.id));
  const [preview, setPreview] = useState(false);
  const [created, setCreated] = useState<Consent | null>(null);
  const [copied, setCopied] = useState(false);

  const draft = useMemo(() => buildSnapshot(state, { scopes, lender, purpose, days }), [state, scopes, lender, purpose, days]);
  const [draftFp, setDraftFp] = useState('');
  useEffect(() => {
    if (preview) encodeSnapshot(draft).then((r) => setDraftFp(r.fingerprint));
  }, [draft, preview]);

  const toggle = (id: ShareScope) => setScopes((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const create = async () => {
    if (!scopes.length || !lender.trim()) return;
    if (!(await requireVerified('Before your records are shared with a lender,'))) return;
    if (!(await requirePin('business', state.account.pinSalt, state.account.pinHash, 'Enter your PIN to share your records', `${lender.trim()} will see what you picked, for ${days} days.`))) return;
    const snap = buildSnapshot(state, { scopes, lender: lender.trim(), purpose: purpose.trim(), days });
    const { token, fingerprint } = await encodeSnapshot(snap);
    const consent: Consent = {
      id: snap.id, lender: snap.lender, purpose: snap.purpose, scopes: snap.scopes, createdAt: snap.createdAt, expiresAt: snap.expiresAt,
      fingerprint, link: shareLink(token),
    };
    update((s) => ({ ...s, consents: [consent, ...s.consents] }));
    setCreated(consent);
    setCopied(false);
    flash('Share link created', `${snap.lender} can view it until ${new Date(snap.expiresAt).toLocaleDateString('en-PH')}`, 'info');
  };

  const copy = (c: Consent) => {
    navigator.clipboard?.writeText(c.link).catch(() => undefined);
    setCopied(true);
    flash('Link copied', 'Send it only to the lender you chose.', 'info');
  };
  const revoke = (id: string) => update((s) => ({ ...s, consents: s.consents.map((c) => (c.id === id ? { ...c, revokedAt: new Date().toISOString() } : c)) }));

  return (
    <div className="grid">
      <div className="note span-2">
        <Lock size={16} style={{ verticalAlign: -3 }} /> <b>You decide.</b> Your records stay on your phone until you create a share. You choose what a lender sees and for how long. Customer names are never included. Share only with lenders you applied to, and never because someone messaged you asking for it.
      </div>

      <Card title={<><Share2 size={18} style={{ verticalAlign: -3 }} /> Share with a lender</>}>
        <div className="form">
          <Field label="Lender" hint="Type the name of your bank or co-op if it isn't listed">
            <input list="lenders" value={lender} onChange={(e) => setLender(e.target.value)} />
            <datalist id="lenders">{LENDERS.map((l) => <option key={l} value={l} />)}</datalist>
          </Field>
          <Field label="Purpose"><input value={purpose} onChange={(e) => setPurpose(e.target.value)} /></Field>
          <Field label="What to share">
            <div className="scopes">
              {SCOPES.map((s) => (
                <label key={s.id} className={`scope ${scopes.includes(s.id) ? 'on' : ''}`}>
                  <input type="checkbox" checked={scopes.includes(s.id)} onChange={() => toggle(s.id)} />
                  <div><b>{s.label}</b><br /><small className="muted">{s.detail}</small></div>
                </label>
              ))}
            </div>
          </Field>
          <Field label="Access lasts">
            <div className="seg">{DURATIONS.map((d) => <button type="button" key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} days</button>)}</div>
          </Field>
          <div className="row">
            <button className="btn" disabled={!scopes.length || !lender.trim()} onClick={create}><Link2 size={16} /> Create share link</button>
            <button type="button" className="btn ghost" onClick={() => setPreview((p) => !p)}><Eye size={16} /> {preview ? 'Hide preview' : 'Preview what they see'}</button>
          </div>
        </div>
      </Card>

      <Card title="Your share link">
        {!created ? <Empty>Pick what to share, then tap <b>Create share link</b>.</Empty> : (
          <div className="share-out">
            <p>For <b>{created.lender}</b> · expires {new Date(created.expiresAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
            {created.link.length <= QR_MAX ? <QrCode value={created.link} size={200} label="Share link QR code" /> : <p className="muted"><small>This report is too detailed for a QR code. Send the link instead.</small></p>}
            <div className="row">
              <button className="btn" onClick={() => copy(created)}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy link'}</button>
              <a className="btn ghost" href={created.link} target="_blank" rel="noreferrer"><Eye size={16} /> Open</a>
            </div>
            <div className="fp-box"><Fingerprint size={18} /> <div><small className="muted">Fingerprint: read this to the loan officer</small><br /><b>{created.fingerprint}</b></div></div>
          </div>
        )}
      </Card>

      {preview && (
        <Card className="span-2" title="Preview: what the lender will see">
          <LenderReport snap={draft} fingerprint={draftFp || '…'} />
        </Card>
      )}

      <Card className="span-2" title="Shared so far">
        {state.consents.length === 0 ? <Empty>You haven't shared anything yet.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Lender</th><th>What</th><th>Shared</th><th>Status</th><th>Fingerprint</th><th /></tr></thead>
              <tbody>
                {state.consents.map((c) => {
                  const st = consentStatus(c);
                  return (
                    <tr key={c.id}>
                      <td><b>{c.lender}</b><br /><small className="muted">{c.purpose}</small></td>
                      <td><small>{c.scopes.map((id) => SCOPES.find((s) => s.id === id)?.label).join(', ')}</small></td>
                      <td><small>{timeAgo(c.createdAt)}</small></td>
                      <td><Badge kind={st === 'active' ? 'good' : st === 'expired' ? 'neutral' : 'critical'}>{st === 'active' ? `Active until ${new Date(c.expiresAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}` : st === 'expired' ? 'Expired' : 'Revoked'}</Badge></td>
                      <td><code>{c.fingerprint}</code></td>
                      <td className="nowrap">
                        {st === 'active' && <button className="btn ghost sm" onClick={() => copy(c)}><Copy size={14} /></button>}{' '}
                        {st === 'active' && <button className="btn ghost sm" onClick={() => revoke(c.id)}><Ban size={14} /> Revoke</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted"><small><Info size={13} style={{ verticalAlign: -2 }} /> Expiry is checked every time the link is opened. In this offline version, revoking records that you withdrew consent. The link itself still works until it expires, so tell the lender too. When a bank connects through the Centimo server, revoking cuts off access right away. Shorter durations are safer.</small></p>
      </Card>
    </div>
  );
}
