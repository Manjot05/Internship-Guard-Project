'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const TABS = [
  { href: '/',            label: 'Check offer', icon: '🔍', color: '#5B3DF5' },
  { href: '/internships', label: 'Internships', icon: '💼', color: '#FF5D73' },
  { href: '/directory',   label: 'Directory',   icon: '🏢', color: '#0A9C83' },
  { href: '/report',      label: 'Report',      icon: '🚩', color: '#E07B00' },
  { href: '/dashboard',   label: 'Dashboard',   icon: '📊', color: '#2F7BFF' },
];
const ADMIN_TAB = { href: '/admin', label: 'Moderate', icon: '🛡️', color: '#D946A8' };

export default function Nav() {
  const [u, setU] = useState(null);
  const path = usePathname();
  const [hover, setHover] = useState(null);       // href being hovered
  const [pill, setPill] = useState(null);         // { left, width, color }
  const box = useRef(null);
  const refs = useRef({});

  useEffect(() => {
    fetch('/api/auth').then((r) => r.json()).then((d) => setU(d.user));
  }, []);

  const tabs = u?.role === 'admin' ? [...TABS, ADMIN_TAB] : TABS;
  const active = tabs.find((t) => (t.href === '/' ? path === '/' : path.startsWith(t.href)))?.href ?? null;
  const target = hover ?? active;

  // slide the pill under the hovered tab (or the current page's tab when nothing is hovered)
  const place = () => {
    const el = target && refs.current[target];
    if (!el) return setPill(null);
    const t = tabs.find((x) => x.href === target);
    setPill({ left: el.offsetLeft, width: el.offsetWidth, color: t.color });
  };
  useLayoutEffect(place, [target, u]);
  useEffect(() => {
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  });

  const out = async () => {
    await fetch('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) });
    location.href = '/';
  };

  return (
    <header className="nav">
      <div className="wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '100%' }}>

        <Link href="/" className="logo">
          <span className="logo-icon">✓</span>
          InternGuard
        </Link>

        <nav className="nav-links" ref={box} onMouseLeave={() => setHover(null)}>
          <span
            className={`nav-pill${pill ? ' show' : ''}`}
            style={pill ? { left: pill.left, width: pill.width, '--pill': pill.color } : undefined}
            aria-hidden="true"
          />
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              ref={(el) => { if (el) refs.current[t.href] = el; }}
              className={`tab${target === t.href ? ' on' : ''}`}
              aria-current={active === t.href ? 'page' : undefined}
              onMouseEnter={() => setHover(t.href)}
              onFocus={() => setHover(t.href)}
              onBlur={() => setHover(null)}
            >
              <span className="tab-ico" aria-hidden="true">{t.icon}</span>
              <span className="roll" data-text={t.label}><span>{t.label}</span></span>
            </Link>
          ))}

          {u
            ? <button className="ghost who" onClick={out}>
                👤 {u.name}
                <span style={{ color: 'var(--ink-3)', marginLeft: 6 }}>· Sign out</span>
              </button>
            : <Link href="/login" className="btn sm">Log in</Link>
          }
        </nav>
      </div>
    </header>
  );
}