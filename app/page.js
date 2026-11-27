'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { analyze } from '@/lib/scoring';
import Gauge from '@/components/Gauge';
import Read from '@/components/Read';

const EX = {
  name: 'QuickEarn Digital',
  cin: '',
  website: 'quickearn.xyz',
  email: 'quickearn99@gmail.com',
  fee: true,
  description:
    'Pay registration fee of Rs 1500 via GPay to confirm your seat. Guaranteed job, no interview. Earn up to Rs 2000 per day. Limited seats, hurry! Join our WhatsApp group.',
};

const FEATURES = [
  { dot: '#059669', label: 'Live trust score' },
  { dot: '#5B3DF5', label: 'CIN verification' },
  { dot: '#D97706', label: 'Red-flag detection' },
  { dot: '#0A9C83', label: 'Complaint history' },
];

export default function Home() {
  const [f, setF]           = useState({ name: '', cin: '', website: '', email: '', fee: false, description: '' });
  const [server, setServer] = useState(null);
  const [busy, setBusy]     = useState(false);
  const [err, setErr]       = useState('');

  const set = (k) => (e) => {
    setServer(null);
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  };

  const live  = useMemo(() => analyze(f), [f]);
  const r     = server || live;
  const empty = !f.name && !f.description && !f.website && !f.email && !f.cin;

  const run = async () => {
    setBusy(true); setErr('');
    const res = await fetch('/api/verify', { method: 'POST', body: JSON.stringify(f) });
    const d   = await res.json();
    setBusy(false);
    res.ok ? setServer(d) : setErr(d.error);
  };

  return (
    <>
      {/* ── Hero ── */}
      <section className="hero animate-up">
        <div className="section-label">🛡️ Internship Fraud Detector</div>
        <h1>Check an internship offer<br />before you accept it.</h1>
        <p className="lead" style={{ marginTop: 14 }}>
          Enter what the company told you. InternGuard reads the offer, checks the registration
          number, website and email, and looks up complaints from other students — instantly.
        </p>

        {/* Feature pills */}
        <div className="feature-pills">
          {FEATURES.map((f) => (
            <span key={f.label} className="fpill">
              <span className="dot" style={{ background: f.dot }} />
              {f.label}
            </span>
          ))}
        </div>

        <div className="cta-strip">
          <Link href="/internships" className="btn">Browse Internships</Link>
          <Link href="/directory" className="btn outline">Company Directory</Link>
        </div>
      </section>

      {/* ── Checker split layout ── */}
      <div className="split" style={{ marginTop: 32 }}>

        {/* Left – form */}
        <div className="card form animate-up" style={{ animationDelay: '.1s' }}>
          <div className="between" style={{ marginBottom: 20 }}>
            <h2 style={{ margin: 0 }}>The offer details</h2>
            <button
              className="ghost"
              onClick={() => { setServer(null); setF(EX); }}
              title="Load a sample fake offer"
            >
              ⚡ Try fake offer
            </button>
          </div>

          <label>
            Company name
            <input value={f.name} onChange={set('name')} placeholder="e.g. GreenGrid Energy Pvt Ltd" />
          </label>

          <div className="two">
            <label>
              Website
              <input value={f.website} onChange={set('website')} placeholder="company.in" />
            </label>
            <label>
              Recruiter email
              <input value={f.email} onChange={set('email')} placeholder="hr@company.in" />
            </label>
          </div>

          <label>
            CIN (21-character registration number)
            <input value={f.cin} onChange={set('cin')} placeholder="U72200KA2015PTC123456" />
          </label>

          <label>
            Offer text / message
            <textarea
              rows={6}
              value={f.description}
              onChange={set('description')}
              placeholder="Paste the internship description or the WhatsApp/email message you received."
            />
          </label>

          <label className="check">
            <input type="checkbox" checked={f.fee} onChange={set('fee')} />
            They asked me to pay something (registration, kit, deposit…)
          </label>

          <button className="btn" onClick={run} disabled={busy} style={{ width: '100%', justifyContent: 'center' }}>
            {busy
              ? '⏳ Checking…'
              : '🔍 Run full check with complaint history'
            }
          </button>
          {err && <p className="err">{err}</p>}
        </div>

        {/* Right – result panel */}
        <aside className="card result animate-up" data-l={r.level.key} style={{ animationDelay: '.2s' }}>
          {empty ? (
            <div style={{ textAlign: 'center', padding: '32px 16px' }}>
              <div style={{ fontSize: '3rem', marginBottom: 16 }}>🛡️</div>
              <p className="muted" style={{ fontSize: '1rem', lineHeight: 1.6 }}>
                Start typing on the left.<br />
                The trust score updates <strong style={{ color: 'var(--accent)' }}>live</strong> as you go.
              </p>
            </div>
          ) : (
            <>
              <Gauge score={r.score} level={r.level} />

              <p className="muted center" style={{ marginTop: 10 }}>
                {server
                  ? <>
                      Saved to the directory.{' '}
                      {server.history.verifiedComplaints
                        ? <strong style={{ color: 'var(--critical)' }}>{server.history.verifiedComplaints} verified complaint(s) on record. </strong>
                        : ''}
                      <Link href="/directory">Open directory →</Link>
                    </>
                  : 'Live estimate from the text. Run the full check to include complaint history.'
                }
              </p>

              <ul className="signals" style={{ marginTop: 20 }}>
                {r.signals.map((s, i) => (
                  <li key={i} className={s.type}>
                    <b>{s.label}</b>
                    <span>{s.weight > 0 ? '+' : ''}{s.weight}</span>
                    <small>{s.detail}</small>
                  </li>
                ))}
              </ul>

              {f.description && r.matches.length > 0 && (
                <>
                  <h3 style={{ marginBottom: 8, color: 'var(--ink-2)' }}>What stood out in the text</h3>
                  <Read text={f.description} matches={r.matches} />
                </>
              )}

              {r.score < 55 && (
                <Link
                  className="btn danger"
                  href={`/report?company=${encodeURIComponent(f.name)}`}
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  🚨 Report this company
                </Link>
              )}
            </>
          )}
        </aside>
      </div>
    </>
  );
}