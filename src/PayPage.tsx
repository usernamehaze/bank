import { ShieldCheck } from 'lucide-react';
import { decodePayLink } from './lib/invoices';
import { php2 } from './lib/format';

/** Public page a customer sees when they open a shared invoice link. All data comes from the link itself. */
export default function PayPage() {
  const token = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('d') ?? '';
  const d = decodePayLink(token);

  return (
    <div className="pay-page">
      <div className="pay-card">
        {!d ? (
          <>
            <h2>Invoice link not valid</h2>
            <p className="muted">Ask the store to send the link again.</p>
          </>
        ) : (
          <>
            <small className="muted">Invoice from</small>
            <h2>{d.b}</h2>
            <div className="pay-amount">
              <small>Amount due</small>
              <b>{php2(d.a)}</b>
              <span>{d.n} · due {d.d}</span>
            </div>
            <p>Hi {d.c}! Here are the details of your purchase:</p>
            <table>
              <tbody>{d.i.map(([desc, qty, price], k) => <tr key={k}><td>{desc}</td><td className="num">{qty} × {php2(price)}</td></tr>)}</tbody>
            </table>
            <h4>Pay using</h4>
            <ul className="list">
              {d.g && <li><b>GCash:</b> {d.g}</li>}
              {d.m && <li><b>Maya:</b> {d.m}</li>}
              {d.k && <li><b>Bank:</b> {d.k}</li>}
              {!d.g && !d.m && !d.k && <li className="muted">Pay the store directly.</li>}
            </ul>
            <p className="note"><ShieldCheck size={16} style={{ verticalAlign: -3 }} /> Only pay to the account the store gave you in person. Never share your OTP or PIN with anyone.</p>
          </>
        )}
        <p className="muted center"><small>Sent with Puhunan</small></p>
      </div>
    </div>
  );
}
