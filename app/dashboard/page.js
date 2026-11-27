'use client';
import { useEffect, useState } from 'react';

const COL = {
  safe:     'var(--safe)',
  caution:  'var(--caution)',
  high:     'var(--high)',
  critical: 'var(--critical)',
};

const Bars = ({ rows, color }) => {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return rows.length ? (
    <>
      {rows.map((r) => (
        <div key={r._id} className="barrow">
          <span style={{ textTransform: 'capitalize' }}>{r._id || 'unknown'}</span>
          <div>
            <i style={{ width: `${(r.n / max) * 100}%`, background: color?.(r._id) || 'var(--brand)' }} />
          </div>
          <b>{r.n}</b>
        </div>
      ))}
    </>
  ) : (
    <p className="muted" style={{ padding: '12px 0' }}>Nothing recorded yet.</p>
  );
};

const StatCard = ({ label, value, icon, color }) => (
  <div className="card stat" style={{ padding: '28px 24px' }}>
    <div style={{ fontSize: '2rem', marginBottom: 8 }}>{icon}</div>
    <b style={{ background: color || 'var(--brand-grd)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
      {value ?? '—'}
    </b>
    <span>{label}</span>
  </div>
);

export default function Dash() {
  const [s, setS]       = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => fetch('/api/stats').then((r) => r.json()).then(setS);
  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  const seed = async () => {
    setBusy(true);
    await fetch('/api/seed', { method: 'POST' });
    await load();
    setBusy(false);
  };

  if (!s) return (
    <div style={{ textAlign: 'center', padding: '80px 0' }}>
      <div style={{ fontSize: '3rem', marginBottom: 16 }}>⏳</div>
      <p className="muted">Loading dashboard…</p>
    </div>
  );

  return (
    <>
      {/* ── Header ── */}
      <div className="animate-up">
        <div className="section-label" style={{ marginTop: 36 }}>📊 Analytics</div>
        <div className="between" style={{ marginBottom: 24 }}>
          <h1 className="pg" style={{ margin: 0 }}>Dashboard</h1>
          <span className="muted2" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--safe)', display: 'inline-block', animation: 'pulse 2s infinite' }} />
            Live · refreshes every 15s
          </span>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid4 animate-up" style={{ animationDelay: '.1s' }}>
        <StatCard label="Companies tracked" value={s.companies} icon="🏢" />
        <StatCard label="Offers checked"     value={s.checks}    icon="🔍" />
        <StatCard label="Complaints filed"   value={s.complaints} icon="📢" />
      </div>

      {/* ── Empty state ── */}
      {!s.companies && (
        <div className="card animate-in" style={{ textAlign: 'center', padding: '40px 24px', marginTop: 8 }}>
          <div style={{ fontSize: '3rem', marginBottom: 12 }}>🗃️</div>
          <p className="muted" style={{ marginBottom: 20 }}>No data yet. Load the demo dataset to see the dashboard in action.</p>
          <button className="btn" onClick={seed} disabled={busy}>
            {busy ? '⏳ Loading…' : '⚡ Load demo data'}
          </button>
        </div>
      )}

      {/* ── Chart grid ── */}
      {s.companies > 0 && (
        <div className="split even animate-in" style={{ animationDelay: '.2s' }}>
          <div className="card">
            <h2 style={{ marginBottom: 16 }}>🎯 Check results</h2>
            <Bars rows={s.levels} color={(k) => COL[k]} />
          </div>

          <div className="card">
            <h2 style={{ marginBottom: 16 }}>📢 Complaint types</h2>
            <Bars rows={s.cats} />
          </div>

          <div className="card">
            <h2 style={{ marginBottom: 16 }}>🏢 Company status</h2>
            <Bars rows={s.status} />
          </div>

          <div className="card">
            <h2 style={{ marginBottom: 16 }}>⏱ Latest checks</h2>
            {s.recent.map((c) => (
              <div key={c._id} className="barrow">
                <span>{c.company?.name || '—'}</span>
                <div>
                  <i style={{ width: `${c.score}%`, background: COL[c.level] || 'var(--brand)' }} />
                </div>
                <b style={{ color: COL[c.level] }}>{c.score}</b>
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: .3; }
        }
      `}</style>
    </>
  );
}
