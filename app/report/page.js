'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const CATS = [
  'Asked for payment',
  'Fake offer letter',
  'No stipend paid',
  'No real work given',
  'Fake certificate',
  'Impersonating another company',
];

const CAT_ICON = {
  'Asked for payment':              '💸',
  'Fake offer letter':              '📄',
  'No stipend paid':                '💰',
  'No real work given':             '🕳️',
  'Fake certificate':               '🎭',
  'Impersonating another company':  '🎭',
};

export default function Report() {
  const [f, setF]     = useState({ companyName: '', category: CATS[0], details: '', evidenceUrl: '' });
  const [u, setU]     = useState(undefined);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setF((x) => ({ ...x, companyName: new URLSearchParams(location.search).get('company') || '' }));
    fetch('/api/auth').then((r) => r.json()).then((d) => setU(d.user));
  }, []);

  const set  = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const send = async () => {
    setBusy(true);
    const r = await fetch('/api/complaints', { method: 'POST', body: JSON.stringify(f) });
    const d = await r.json();
    setBusy(false);
    setMsg(r.ok
      ? { ok: 1, t: '✅ Report sent. A moderator will review it before it affects the company\'s score.' }
      : { t: `❌ ${d.error}` });
    if (r.ok) setF({ ...f, details: '', evidenceUrl: '' });
  };

  if (u === undefined) return null;

  if (!u) return (
    <div className="login-wrap">
      <div className="login-card animate-up" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '3rem', marginBottom: 16 }}>🔐</div>
        <h1 style={{ fontSize: '1.6rem', marginBottom: 8 }}>Login required</h1>
        <p className="muted" style={{ marginBottom: 24 }}>
          Log in so reports can be traced and spam stays out.
        </p>
        <Link className="btn" href="/login" style={{ display: 'inline-flex' }}>Log in or register →</Link>
      </div>
    </div>
  );

  return (
    <div className="narrow animate-up">
      {/* Header */}
      <div className="section-label" style={{ marginTop: 20 }}>📢 Submit a complaint</div>
      <h1 className="pg" style={{ marginTop: 6, marginBottom: 6 }}>Report a company</h1>
      <p className="muted" style={{ marginBottom: 28 }}>
        Your report will be reviewed by a moderator before it affects the company's trust score.
      </p>

      <div className="card form" style={{ padding: '28px 28px 24px' }}>
        <label>
          Company name
          <input value={f.companyName} onChange={set('companyName')} placeholder="e.g. QuickEarn Digital" />
        </label>

        <label>
          What happened?
          <select value={f.category} onChange={set('category')}>
            {CATS.map((c) => (
              <option key={c} value={c}>{CAT_ICON[c]} {c}</option>
            ))}
          </select>
        </label>

        <label>
          Full details
          <textarea
            rows={5}
            value={f.details}
            onChange={set('details')}
            placeholder="Dates, amounts, how they contacted you, what they promised vs what happened…"
          />
        </label>

        <label>
          Evidence link <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}>(optional)</span>
          <input
            value={f.evidenceUrl}
            onChange={set('evidenceUrl')}
            placeholder="Screenshot, chat export, or Drive link"
          />
        </label>

        <button
          className="btn"
          onClick={send}
          disabled={busy}
          style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
        >
          {busy ? '⏳ Sending…' : '🚨 Send report'}
        </button>

        {msg && (
          <p className={msg.ok ? 'ok' : 'err'} style={{ marginTop: 12, lineHeight: 1.6 }}>
            {msg.t}
          </p>
        )}
      </div>

      <p style={{ textAlign: 'center', marginTop: 16, fontSize: '.85rem', color: 'var(--ink-3)' }}>
        <Link href="/">← Back to offer checker</Link>
        {' · '}
        <Link href="/directory">Company directory</Link>
      </p>
    </div>
  );
}
