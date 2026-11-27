'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function Login() {
  const [reg, setReg]  = useState(false);
  const [f, setF]      = useState({ name: '', email: '', password: '' });
  const [err, setErr]  = useState('');
  const [busy, setBusy]= useState(false);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const go = async () => {
    setBusy(true); setErr('');
    const r = await fetch('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ ...f, action: reg ? 'register' : 'login' }),
    });
    const d = await r.json();
    setBusy(false);
    r.ok ? (location.href = d.user.role === 'admin' ? '/admin' : '/') : setErr(d.error);
  };

  return (
    <div className="login-wrap">
      <div className="login-card animate-up">

        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
          <span className="logo-icon">✓</span>
          <span style={{ fontFamily: 'var(--display)', fontWeight: 800, fontSize: '1.1rem' }}>InternGuard</span>
        </div>

        <h1>{reg ? 'Create account' : 'Welcome back'}</h1>
        <p className="sub-text">{reg ? 'Join InternGuard to report and track companies.' : 'Log in to access your account.'}</p>

        <div className="form">
          {reg && (
            <label>
              Full name
              <input value={f.name} onChange={set('name')} placeholder="Your name" autoFocus />
            </label>
          )}
          <label>
            Email address
            <input type="email" value={f.email} onChange={set('email')} placeholder="you@example.com" />
          </label>
          <label>
            Password
            <input
              type="password"
              value={f.password}
              onChange={set('password')}
              onKeyDown={(e) => e.key === 'Enter' && go()}
              placeholder="••••••••"
            />
          </label>
        </div>

        <button className="btn" onClick={go} disabled={busy} style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
          {busy ? '⏳ Please wait…' : reg ? '🚀 Create account' : '🔐 Log in'}
        </button>

        {err && <p className="err" style={{ marginTop: 10 }}>⚠️ {err}</p>}

        <div style={{ marginTop: 20, textAlign: 'center', borderTop: '1px solid var(--glass-border)', paddingTop: 18 }}>
          <button className="ghost" onClick={() => { setReg(!reg); setErr(''); }}>
            {reg
              ? 'Already have an account? Log in →'
              : "Don't have an account? Create one →"
            }
          </button>
        </div>

        <p style={{ textAlign: 'center', marginTop: 12, fontSize: '.8rem', color: 'var(--ink-3)' }}>
          <Link href="/">← Back to checker</Link>
        </p>
      </div>
    </div>
  );
}
