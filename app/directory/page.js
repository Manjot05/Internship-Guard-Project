'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const L = (s) => (s >= 75 ? 'safe' : s >= 55 ? 'caution' : s >= 35 ? 'high' : 'critical');
const STATUS_ICON = { verified: '✅', watchlist: '⚠️', blacklisted: '🚫', unverified: '🔍' };

export default function Directory() {
  const [q, setQ]       = useState('');
  const [st, setSt]     = useState('all');
  const [list, setList] = useState(null);

  useEffect(() => {
    const t = setTimeout(
      () => fetch(`/api/companies?q=${encodeURIComponent(q)}&status=${st}`)
            .then((r) => r.json())
            .then((d) => setList(d.companies)),
      200,
    );
    return () => clearTimeout(t);
  }, [q, st]);

  return (
    <>
      {/* ── Header ── */}
      <div className="animate-up">
        <div className="section-label" style={{ marginTop: 36 }}>🏢 Company Database</div>
        <h1 className="pg" style={{ marginTop: 6 }}>Company Directory</h1>
        <p className="muted" style={{ marginBottom: 24, maxWidth: 580 }}>
          Every company checked through InternGuard is recorded here. Browse, filter by status,
          and spot patterns before you apply.
        </p>
      </div>

      {/* ── Filters ── */}
      <div className="bar animate-up" style={{ animationDelay: '.1s' }}>
        <input
          className="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔍  Search a company name…"
        />
        {['all', 'verified', 'unverified', 'watchlist', 'blacklisted'].map((s) => (
          <button
            key={s}
            className={`chip ${st === s ? 'on' : ''}`}
            onClick={() => setSt(s)}
          >
            {STATUS_ICON[s] || '✨'} {s}
          </button>
        ))}
      </div>

      {/* ── Company cards ── */}
      {!list ? (
        <div style={{ textAlign: 'center', padding: '48px 0' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>⏳</div>
          <p className="muted">Loading companies…</p>
        </div>
      ) : !list.length ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🔎</div>
          <p className="muted" style={{ marginBottom: 16 }}>
            No companies match. <Link href="/">Check an offer</Link> to add one.
          </p>
        </div>
      ) : (
        <div className="grid animate-in">
          {list.map((c) => (
            <article key={c._id} className="card co" data-l={L(c.lastScore ?? 50)}
              style={{ borderTop: `3px solid var(--c, var(--glass-border))`, margin: 0 }}>
              <div className="between" style={{ marginBottom: 10 }}>
                <h3 style={{ fontSize: '1rem' }}>{c.name}</h3>
                <span className={`badge ${c.status}`}>{STATUS_ICON[c.status]} {c.status}</span>
              </div>

              {/* Trust meter */}
              <div style={{ marginBottom: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem', color: 'var(--ink-3)', marginBottom: 4 }}>
                  <span>Trust score</span>
                  <span style={{ fontWeight: 700, color: 'var(--c, var(--ink-2))' }}>{c.lastScore ?? '—'}</span>
                </div>
                <div className="meter"><i style={{ width: `${c.lastScore ?? 0}%` }} /></div>
              </div>

              <p className="muted2" style={{ marginBottom: 4 }}>
                🌐 {c.website || 'No website on record'}
              </p>
              <p className="muted2">
                📋 {c.checks} check(s) · {c.verifiedComplaints} verified complaint(s)
                {c.pendingComplaints > 0 && <span style={{ color: 'var(--caution)' }}> · {c.pendingComplaints} pending</span>}
              </p>

              <div style={{ marginTop: 14 }}>
                <Link
                  href={`/report?company=${encodeURIComponent(c.name)}`}
                  style={{ fontSize: '.83rem', color: 'var(--critical)' }}
                >
                  🚨 Report this company
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
