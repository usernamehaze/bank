import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, Check, Undo2, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { briefing, respond, type BuddyAction, type BuddyReply } from '../lib/buddy';
import type { Entry } from '../lib/types';
import { php, today, uid } from '../lib/format';
import { Mascot } from './Mascot';
import { startTour } from './Coach';

type Msg = { id: string; from: 'me' | 'centi'; text: string; reply?: BuddyReply; done?: string };

/** Open Centi's chat from anywhere, optionally asking something. */
export const askCenti = (text?: string) => window.dispatchEvent(new CustomEvent('centi:open', { detail: text }));
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const CENTI_KEY = isMac ? '⌘J' : 'Ctrl J';

/** "Ask Centi" at the top of the side menu: opens the chat beside the menu. In the icon rail it is an orb. */
export function AskCentiButton({ label = 'Ask Centi anything…' }: { label?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const st = (e: Event) => setOn(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener('centi:state', st);
    return () => window.removeEventListener('centi:state', st);
  }, []);
  return (
    <button className={`ask-centi ${on ? 'on' : ''}`} onClick={() => (on ? window.dispatchEvent(new CustomEvent('centi:close')) : askCenti())} aria-label="Ask Centi" data-tip="Ask Centi" aria-expanded={on}>
      <span className="ask-orb"><Mascot head mood={on ? 'cheer' : 'happy'} size={28} /></span>
      <span className="nav-label ask-text">{label}</span>
      <kbd className="nav-label">{CENTI_KEY}</kbd>
    </button>
  );
}

/** Centi in the business app: answers from the books and records sales and expenses once confirmed. */
export function BusinessBuddy() {
  const { state, update } = useStore();
  return (
    <Buddy
      greet={() => briefing(state, today())}
      reply={(q) => respond(state, q, today())}
      onRecord={(entry) => { const id = uid(); update((s) => ({ ...s, entries: [...s.entries, { ...entry, id }] })); return id; }}
      onUndo={(id) => update((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) }))}
    />
  );
}

export interface BuddyProps {
  /** What Centi says when the chat opens. */
  greet: () => BuddyReply;
  /** Centi's answer to one message, from the data on this device. */
  reply: (q: string) => BuddyReply;
  onRecord?: (entry: Omit<Entry, 'id'>) => string;
  onUndo?: (id: string) => void;
  subtitle?: string;
  placeholder?: string;
}

/**
 * Centi, the money buddy: a little dog in the corner that opens a chat. It answers from the data on this device, proposes
 * actions (record, open a page, start a tutorial) that you confirm, and never sends anything anywhere.
 */
export function Buddy({ greet, reply, onRecord, onUndo, subtitle = 'Your money buddy · works offline', placeholder = 'Try "sold 500 gcash" or "who owes me?"' }: BuddyProps) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  // the corner coin slides away while you scroll down to read, and comes back when you scroll up
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let idle = 0;
    const back = () => setAway(false);
    const on = () => {
      const y = window.scrollY;
      if (y > last + 6 && y > 80) setAway(true);
      else if (y < last - 6 || y <= 80) setAway(false);
      last = y;
      // once you stop scrolling, it comes back
      window.clearTimeout(idle);
      idle = window.setTimeout(back, 1200);
    };
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('hashchange', back);
    return () => { window.clearTimeout(idle); window.removeEventListener('scroll', on); window.removeEventListener('hashchange', back); };
  }, []);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const replyRef = useRef(reply);
  replyRef.current = reply;

  const say = (from: Msg['from'], t: string, reply?: BuddyReply) => setMsgs((m) => [...m, { id: uid(), from, text: t, reply }]);

  const ask = (q: string) => {
    if (!q.trim()) return;
    say('me', q);
    setText('');
    const r = replyRef.current(q);
    setTyping(true);
    window.setTimeout(() => { setTyping(false); say('centi', r.text, r); }, 260);
  };

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true);
      const q = (e as CustomEvent<string | undefined>).detail;
      if (q) window.setTimeout(() => ask(q), 50);
    };
    const onClose = () => setOpen(false);
    // ⌘J / Ctrl+J opens and closes Centi from anywhere
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'j') { e.preventDefault(); setOpen((o) => !o); } };
    window.addEventListener('centi:open', onOpen);
    window.addEventListener('centi:close', onClose);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('centi:open', onOpen); window.removeEventListener('centi:close', onClose); window.removeEventListener('keydown', onKey); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { window.dispatchEvent(new CustomEvent('centi:state', { detail: open })); }, [open]);

  useEffect(() => {
    if (!open) return;
    if (!msgs.length) { const b = greet(); say('centi', b.text, b); }
    window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 120);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }); }, [msgs]);

  const settle = (id: string, done: string) => setMsgs((m) => m.map((x) => (x.id === id ? { ...x, done } : x)));

  const act = (msg: Msg, a: BuddyAction) => {
    if (a.kind === 'add') {
      if (!onRecord) return;
      const id = onRecord(a.entry);
      settle(msg.id, 'Recorded');
      const r: BuddyReply = { mood: 'cheer', text: `Done! ${a.entry.type === 'sale' ? 'Sale' : 'Expense'} of ${php(a.entry.amount)} is in your books.`, actions: [{ kind: 'undo', entryId: id, label: 'Undo' }], chips: ['Profit this month', 'Sales today'] };
      window.setTimeout(() => say('centi', r.text, r), 200);
    } else if (a.kind === 'undo') {
      onUndo?.(a.entryId);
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
      <button className={`buddy-fab ${open ? 'open' : ''} ${away && !open ? 'away' : ''}`} onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close Centi' : 'Ask Centi, your money buddy'} aria-expanded={open}>
        <Mascot head mood={open ? 'happy' : 'wave'} size={50} className="on-dark" />
      </button>
      {open && (
        <div className="buddy-backdrop" onClick={() => setOpen(false)}>
          <section className="buddy" role="dialog" aria-modal="true" aria-label="Centi, your money buddy" onClick={(e) => e.stopPropagation()}>
            <header className="buddy-head">
              <Mascot head mood={lastCenti?.reply?.mood ?? 'happy'} size={46} />
              <div><h3>Centi</h3><small>{typing ? <span className="typing-status">● Typing…</span> : subtitle}</small></div>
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
              {typing && <div className="bubble centi typing" aria-label="Centi is typing"><i /><i /><i /></div>}
            </div>
            {!!lastCenti?.reply?.chips?.length && (
              <div className="buddy-chips">{lastCenti.reply.chips.map((c) => <button key={c} onClick={() => ask(c)}>{c}</button>)}</div>
            )}
            <form className="buddy-input" onSubmit={submit}>
              <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="Message Centi" enterKeyHint="send" />
              <button className="btn" aria-label="Send" disabled={!text.trim()}><ArrowUp size={18} /></button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
