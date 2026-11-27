'use client';
import { useEffect, useState } from 'react';

const STATUS_BADGE = {
  pending:   { label: 'Pending',   color: 'var(--caution)',  bg: 'rgba(217,119,6,.12)',  icon: '⏳' },
  verified:  { label: 'Verified',  color: 'var(--safe)',     bg: 'rgba(5,150,105,.12)',  icon: '✅' },
  dismissed: { label: 'Dismissed', color: 'var(--ink-3)',    bg: 'rgba(0,0,0,.06)',      icon: '🗑️' },
};

export default function Admin() {
  const [tab, setTab]     = useState('pending');
  const [rows, setRows]   = useState(null);
  const [cos, setCos]     = useState([]);
  const [denied, setDenied] = useState(false);

  const load = async () => {
    const r = await fetch(`/api/complaints?status=${tab}`);
    if (r.status === 403) return setDenied(true);
    setRows((await r.json()).complaints);
    setCos((await (await fetch('/api/companies')).json()).companies);
  };

  useEffect(() => { load(); }, [tab]);

  const patch = async (url, body) => {
    await fetch(url, { method: 'PATCH', body: JSON.stringify(body) });
    load();
  };

  if (denied) return (
    <div className="login-wrap">
      <div className="login-card animate-up" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '3rem', marginBottom: 16 }}>🔒</div>
        <h1 style={{ fontSize: '1.5rem', marginBottom: 8 }}>Access denied</h1>
        <p className="muted">Moderation is for admin accounts only. Log in as an admin.</p>
      </div>
    </div>
  );

  return (
    <>
      {/* ── Header ── */}
      <div className="animate-up">
        <div className="section-label" style={{ marginTop: 36 }}>⚙️ Admin Panel</div>
        <h1 className="pg" style={{ marginTop: 6 }}>Moderation</h1>
        <p className="muted" style={{ marginBottom: 24, maxWidth: 560 }}>
          Review and action student complaints. Verified complaints reduce a company's trust score.
        </p>
      </div>

      {/* ── Tabs ── */}
      <div className="bar animate-up" style={{ animationDelay: '.1s' }}>
        {['pending', 'verified', 'dismissed'].map((s) => (
          <button
            key={s}
            className={`chip ${tab === s ? 'on' : ''}`}
            onClick={() => setTab(s)}
          >
            {STATUS_BADGE[s].icon} {s} complaints
          </button>
        ))}
      </div>

      {/* ── Complaint list ── */}
      {!rows ? (
        <div style={{ textAlign: 'center', padding: '48px 0' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>⏳</div>
          <p className="muted">Loading complaints…</p>
        </div>
      ) : !rows.length ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>✨</div>
          <p className="muted">No {tab} complaints. All clear!</p>
        </div>
      ) : (
        <div className="col animate-in" style={{ gap: 14 }}>
          {rows.map((c) => (
            <div key={c._id} className="card between" style={{ alignItems: 'flex-start', gap: 20 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0 }}>{c.company?.name}</h3>
                  <span
                    className="badge"
                    style={{
                      background: 'rgba(91,61,245,.12)',
                      color: 'var(--brand-lt)',
                      borderColor: 'rgba(91,61,245,.25)',
                    }}
                  >
                    {c.category}
                  </span>
                </div>
                <p style={{ color: 'var(--ink-2)', fontSize: '.9rem', lineHeight: 1.6, marginBottom: 8 }}>
                  {c.details}
                </p>
                <p className="muted2">
                  By <strong style={{ color: 'var(--ink-2)' }}>{c.reporter?.name}</strong>
                  {c.evidenceUrl && (
                    <> · <a href={c.evidenceUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--brand-lt)' }}>View evidence ↗</a></>
                  )}
                </p>
              </div>

              <div className="col" style={{ gap: 8, flexShrink: 0 }}>
                {tab !== 'verified' && (
                  <button
                    className="btn sm"
                    onClick={() => patch('/api/complaints', { id: c._id, status: 'verified' })}
                  >
                    ✅ Verify
                  </button>
                )}
                {tab !== 'dismissed' && (
                  <button
                    className="btn sm outline"
                    onClick={() => patch('/api/complaints', { id: c._id, status: 'dismissed' })}
                  >
                    🗑️ Dismiss
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Company status editor ── */}
      <h2 className="sub" style={{ marginTop: 40 }}>🏢 Company status overrides</h2>
      <p className="muted" style={{ marginBottom: 20 }}>
        Manually set a company's trust status. Blacklisted companies are capped at a score of 5.
      </p>
      <div className="grid animate-in" style={{ animationDelay: '.15s' }}>
        {cos.map((c) => (
          <div key={c._id} className="card between" style={{ padding: '16px 20px', margin: 0 }}>
            <div>
              <b style={{ fontSize: '.95rem' }}>{c.name}</b>
              <p className="muted2" style={{ marginTop: 2 }}>{c.website || 'No website'}</p>
            </div>
            <select
              value={c.status}
              onChange={(e) => patch('/api/companies', { id: c._id, status: e.target.value })}
              style={{ width: 'auto', padding: '6px 10px', fontSize: '.84rem' }}
            >
              {['unverified', 'verified', 'watchlist', 'blacklisted'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </>
  );
}
