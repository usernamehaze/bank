import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, Check, Undo2, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { briefing, respond, type BuddyAction, type BuddyReply } from '../lib/buddy';
import { php, today, uid } from '../lib/format';
import { Mascot } from './Mascot';
import { startTour } from './Coach';

type Msg = { id: string; from: 'me' | 'centi'; text: string; reply?: BuddyReply; done?: string };

/** Open Centi's chat from anywhere, optionally asking something. */
export const askCenti = (text?: string) => window.dispatchEvent(new CustomEvent('centi:open', { detail: text }));

/**
 * Centi, the money buddy: a floating coin that opens a chat. It records sales and expenses (after you confirm),
 * answers questions from your books, and opens pages or tutorials. Everything runs on this device.
 */
export function Buddy() {
  const { state, update } = useStore();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const say = (from: Msg['from'], t: string, reply?: BuddyReply) => setMsgs((m) => [...m, { id: uid(), from, text: t, reply }]);

  const ask = (q: string) => {
    if (!q.trim()) return;
    say('me', q);
    setText('');
    const r = respond(stateRef.current, q, today());
    window.setTimeout(() => say('centi', r.text, r), 260);
  };

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true);
      const q = (e as CustomEvent<string | undefined>).detail;
      if (q) window.setTimeout(() => ask(q), 50);
    };
    window.addEventListener('centi:open', onOpen);
    return () => window.removeEventListener('centi:open', onOpen);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    if (!msgs.length) { const b = briefing(state, today()); say('centi', b.text, b); }
    window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 120);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }); }, [msgs]);

  const settle = (id: string, done: string) => setMsgs((m) => m.map((x) => (x.id === id ? { ...x, done } : x)));

  const act = (msg: Msg, a: BuddyAction) => {
    if (a.kind === 'add') {
      const id = uid();
      update((s) => ({ ...s, entries: [...s.entries, { ...a.entry, id }] }));
      settle(msg.id, 'Recorded');
      const r: BuddyReply = { mood: 'cheer', text: `Done! ${a.entry.type === 'sale' ? 'Sale' : 'Expense'} of ${php(a.entry.amount)} is in your books.`, actions: [{ kind: 'undo', entryId: id, label: 'Undo' }], chips: ['Profit this month', 'Sales today'] };
      window.setTimeout(() => say('centi', r.text, r), 200);
    } else if (a.kind === 'undo') {
      update((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== a.entryId) }));
      settle(msg.id, 'Removed');
      window.setTimeout(() => say('centi', 'Removed. Your books are back the way they were.', { text: '', mood: 'happy' }), 200);
    } else if (a.kind === 'go') {
      window.location.hash = a.href.slice(1);
      if (window.innerWidth < 760) setOpen(false);
    } else if (a.kind === 'tour') {
      setOpen(false);
      window.setTimeout(() => startTour(a.tour), 150);
    }
  };

  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };
  const lastCenti = [...msgs].reverse().find((m) => m.from === 'centi');

  return (
    <>
      <button className={`buddy-fab ${open ? 'open' : ''}`} onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close Centi' : 'Ask Centi, your money buddy'} aria-expanded={open}>
        <Mascot mood={open ? 'happy' : 'wave'} size={50} className="on-dark" />
      </button>
      {open && (
        <div className="buddy-backdrop" onClick={() => setOpen(false)}>
          <section className="buddy" role="dialog" aria-modal="true" aria-label="Centi, your money buddy" onClick={(e) => e.stopPropagation()}>
            <header className="buddy-head">
              <Mascot mood={lastCenti?.reply?.mood ?? 'happy'} size={46} />
              <div><h3>Centi</h3><small>Your money buddy · works offline, on this phone</small></div>
              <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><X size={18} /></button>
            </header>
            <div className="buddy-list" ref={listRef} aria-live="polite">
              {msgs.map((m) => (
                <div key={m.id} className={`bubble ${m.from}`}>
                  {m.text && <p>{m.text}</p>}
                  {!!m.reply?.lines?.length && (
                    <dl className="bubble-lines">{m.reply.lines.map((l, i) => <div key={i}><dt>{l.label}</dt><dd className={l.tone ?? ''}>{l.value}</dd></div>)}</dl>
                  )}
                  {!!m.reply?.actions?.length && (
                    m.done ? <span className="bubble-done"><Check size={14} /> {m.done}</span> : (
                      <div className="bubble-acts">
                        {m.reply.actions.map((a, i) => (
                          <button key={i} className={`btn sm ${a.kind === 'undo' ? 'ghost' : ''}`} onClick={() => act(m, a)}>
                            {a.kind === 'add' ? <><Check size={14} /> Add it</> : a.kind === 'undo' ? <><Undo2 size={14} /> {a.label}</> : a.label}
                          </button>
                        ))}
                        {m.reply.actions[0]?.kind === 'add' && <button className="btn ghost sm" onClick={() => { settle(m.id, 'Cancelled'); }}>Cancel</button>}
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
            {!!lastCenti?.reply?.chips?.length && (
              <div className="buddy-chips">{lastCenti.reply.chips.map((c) => <button key={c} onClick={() => ask(c)}>{c}</button>)}</div>
            )}
            <form className="buddy-input" onSubmit={submit}>
              <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder='Try "sold 500 gcash" or "who owes me?"' aria-label="Message Centi" enterKeyHint="send" />
              <button className="btn" aria-label="Send" disabled={!text.trim()}><ArrowUp size={18} /></button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
