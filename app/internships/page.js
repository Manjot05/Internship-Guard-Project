'use client';

import Link from 'next/link';
import { useEffect, useState, useRef, useMemo } from 'react';
import { analyze } from '@/lib/scoring';
import './listings.css';

const MODE_ICON = { Remote: '🌐', Hybrid: '🔀', 'On-site': '🏢' };
const DOMAINS = [
  'All Domains',
  'Tech & Software',
  'AI & Data Science',
  'Design & Creative',
  'Product & Management',
  'Finance & Business',
  'Marketing & Media',
  'Core Engineering'
];

const POPULAR_TAGS = ['Remote', 'React', 'AI / ML', 'UI/UX', 'Bengaluru', '₹20,000+'];

function csv(t) {
  const rows = [];
  let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"' && t[i + 1] === '"') { c += '"'; i++; }
      else if (ch === '"') q = false;
      else c += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      r.push(c); rows.push(r); r = []; c = '';
    } else c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  const [h, ...b] = rows;
  return b.filter((x) => x.length > 1).map((x) => Object.fromEntries(h.map((k, idx) => [k.trim(), x[idx] || ''])));
}

export default function Internships() {
  // Query & Filter states
  const [q, setQ] = useState('');
  const [mode, setMode] = useState('all');
  const [domain, setDomain] = useState('All Domains');
  const [minScore, setMinScore] = useState(0);
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [onlySaved, setOnlySaved] = useState(false);

  // Data states
  const [data, setData] = useState(null);
  const [user, setUser] = useState(null);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  // Suggestions state
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const searchContainerRef = useRef(null);

  // Bookmarking / Shortlist
  const [savedIds, setSavedIds] = useState([]);

  // Modals state
  const [selectedListing, setSelectedListing] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Internship Form state
  const [newForm, setNewForm] = useState({
    title: '',
    company: '',
    domain: 'Tech & Software',
    mode: 'Remote',
    location: '',
    stipend: '₹15,000/month',
    duration: '3 months',
    website: '',
    applyUrl: '',
    email: '',
    cin: '',
    skills: 'React, JavaScript',
    description: 'Structured internship with a dedicated technical supervisor and project milestones. Offer letter and completion certificate provided upon completion.'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Live score preview for modal form
  const liveFormAnalysis = useMemo(() => {
    return analyze({
      name: newForm.company,
      website: newForm.website,
      email: newForm.email,
      cin: newForm.cin,
      description: newForm.description
    });
  }, [newForm]);

  // Load Saved IDs from LocalStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('internguard_saved');
      if (stored) setSavedIds(JSON.parse(stored));
    } catch (e) {}
  }, []);

  const toggleSave = (id, e) => {
    if (e) e.stopPropagation();
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('internguard_saved', JSON.stringify(next));
      } catch (err) {}
      return next;
    });
  };

  // Fetch listings from API
  const loadListings = () => {
    setLoading(true);
    const domainParam = domain === 'All Domains' ? 'all' : domain;
    const url = `/api/internships?q=${encodeURIComponent(q)}&mode=${mode}&domain=${encodeURIComponent(domainParam)}&minScore=${minScore}&sort=${sort}&page=${page}&per=12`;

    fetch(url)
      .then((r) => r.json())
      .then((res) => {
        setData(res);
        if (res.suggestions) {
          setSuggestions(res.suggestions);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  // Debounced fetch on filter changes
  useEffect(() => {
    const t = setTimeout(loadListings, 220);
    return () => clearTimeout(t);
  }, [q, mode, domain, minScore, sort, page]);

  // Fetch user session
  useEffect(() => {
    fetch('/api/auth')
      .then((r) => r.json())
      .then((x) => setUser(x.user))
      .catch(() => {});
  }, []);

  // Fetch search suggestions as user types
  useEffect(() => {
    if (!q.trim()) {
      setSuggestions([]);
      return;
    }
    fetch(`/api/internships?q=${encodeURIComponent(q)}&suggestions=1`)
      .then((r) => r.json())
      .then((res) => {
        if (res.suggestions) {
          setSuggestions(res.suggestions);
        }
      })
      .catch(() => {});
  }, [q]);

  // Close suggestions popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search input keyboard navigation
  const handleKeyDown = (e) => {
    if (!showSuggestions || !suggestions.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      if (activeSuggestionIdx >= 0 && activeSuggestionIdx < suggestions.length) {
        e.preventDefault();
        selectSuggestion(suggestions[activeSuggestionIdx].text);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const selectSuggestion = (text) => {
    setQ(text);
    setShowSuggestions(false);
    setPage(1);
  };

  // Admin and batch actions
  const act = async (body) => {
    const r = await fetch('/api/internships', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const x = await r.json();
    setMsg(r.ok ? `✅ ${x.count || 1} listing(s) updated.` : `❌ ${x.error || 'Failed'}`);
    if (r.ok) {
      setPage(1);
      loadListings();
    }
  };

  // File import for admin
  const handleFileUpload = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const t = await f.text();
    try {
      act({ action: 'import', rows: f.name.endsWith('.json') ? JSON.parse(t) : csv(t) });
    } catch {
      setMsg('That file could not be read. Use a CSV or a JSON array.');
    }
  };

  // Submit new internship modal
  const handleCreateInternship = async (e) => {
    e.preventDefault();
    if (!newForm.title.trim() || !newForm.company.trim()) {
      alert('Please provide both internship title and company name.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/internships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add', ...newForm })
      });
      const resData = await res.json();
      setIsSubmitting(false);
      if (res.ok) {
        setShowAddModal(false);
        setMsg('🎉 Internship opportunity posted successfully!');
        setPage(1);
        loadListings();
      } else {
        alert(resData.error || 'Failed to add internship.');
      }
    } catch (err) {
      setIsSubmitting(false);
      alert('Network error while saving internship.');
    }
  };

  // Highlight matching substring helper
  const highlightMatch = (text, query) => {
    if (!query) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.substring(0, idx)}
        <span className="suggestion-highlight">{text.substring(idx, idx + query.length)}</span>
        {text.substring(idx + query.length)}
      </>
    );
  };

  // Color helper based on score
  const getScoreTheme = (score = 50) => {
    if (score >= 75) return { color: '#059669', bg: 'rgba(5,150,105,0.12)', label: 'Safe & Verified' };
    if (score >= 55) return { color: '#D97706', bg: 'rgba(217,119,6,0.12)', label: 'Check Details' };
    if (score >= 35) return { color: '#EA580C', bg: 'rgba(234,88,12,0.12)', label: 'Caution Required' };
    return { color: '#E11D48', bg: 'rgba(225,29,72,0.12)', label: 'High Scam Risk' };
  };

  // Filter listings by saved tab if enabled
  const displayedListings = useMemo(() => {
    if (!data?.listings) return [];
    if (onlySaved) {
      return data.listings.filter((l) => savedIds.includes(l._id));
    }
    return data.listings;
  }, [data, onlySaved, savedIds]);

  return (
    <>
      {/* ── Hero Banner ── */}
      <section className="board-hero animate-up">
        <div className="hero-badge">🛡️ AI-Verified Opportunity Portal</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 className="pg" style={{ margin: '4px 0 10px' }}>Available Internships</h1>
            <p className="muted" style={{ maxWidth: 640 }}>
              Discover genuine internship openings across top tech companies, research labs, and startups.
              Every listing is evaluated by our AI fraud detection engine for supervisor validation, registration records, and scam signals.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button className="btn" onClick={() => setShowAddModal(true)}>
              ➕ Post Internship
            </button>
            <button
              className={`btn outline ${onlySaved ? 'saved' : ''}`}
              onClick={() => setOnlySaved(!onlySaved)}
              style={onlySaved ? { borderColor: '#E11D48', color: '#E11D48' } : {}}
            >
              🔖 Saved ({savedIds.length})
            </button>
          </div>
        </div>

        {/* Quick Stats Strip */}
        <div className="hero-stats-row">
          <div className="hero-stat-pill">
            <div className="stat-icon-wrap" style={{ color: 'var(--brand-lt)' }}>💼</div>
            <div className="stat-content">
              <b>{data?.stats?.total || 26}+</b>
              <span>Active Roles</span>
            </div>
          </div>
          <div className="hero-stat-pill">
            <div className="stat-icon-wrap" style={{ color: 'var(--safe)' }}>✓</div>
            <div className="stat-content">
              <b>{data?.stats?.verifiedSafe || 22}</b>
              <span>Scam-Free Verified</span>
            </div>
          </div>
          <div className="hero-stat-pill">
            <div className="stat-icon-wrap" style={{ color: '#0284C7' }}>🌐</div>
            <div className="stat-content">
              <b>{data?.stats?.remoteCount || 8}</b>
              <span>Remote / WFH</span>
            </div>
          </div>
          <div className="hero-stat-pill">
            <div className="stat-icon-wrap" style={{ color: '#D97706' }}>💰</div>
            <div className="stat-content">
              <b>100%</b>
              <span>Stipend Tracked</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Search Bar with Live Suggestions Dropdown ── */}
      <div className="toolbar-wrap animate-up" style={{ animationDelay: '.1s' }}>
        <div className="toolbar-primary">
          {/* Search Box with Suggestions */}
          <div className="search-container" ref={searchContainerRef}>
            <div className="search-input-wrapper">
              <span className="search-icon-prefix">🔍</span>
              <input
                className="search-box-field"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setShowSuggestions(true);
                  setPage(1);
                  setActiveSuggestionIdx(-1);
                }}
                onFocus={() => setShowSuggestions(true)}
                onKeyDown={handleKeyDown}
                placeholder="Search by role, company, location or skill (e.g. React, Bengaluru)…"
              />
              {q && (
                <button
                  className="clear-search-btn"
                  onClick={() => {
                    setQ('');
                    setShowSuggestions(false);
                    setPage(1);
                  }}
                  title="Clear search"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Suggestions Popover */}
            {showSuggestions && (
              <div className="suggestions-popover">
                <div className="suggestions-header">
                  <span>{q.trim() ? `Search Suggestions for "${q}"` : 'Popular Searches'}</span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--ink-3)' }}>Press ↑↓ to navigate</span>
                </div>

                {suggestions.length > 0 ? (
                  suggestions.map((item, idx) => (
                    <div
                      key={idx}
                      className={`suggestion-item ${idx === activeSuggestionIdx ? 'active' : ''}`}
                      onClick={() => selectSuggestion(item.text)}
                    >
                      <div className="suggestion-left">
                        <span className={`suggestion-type-badge type-${item.type}`}>
                          {item.type}
                        </span>
                        <span className="suggestion-text">
                          {highlightMatch(item.text, q)}
                        </span>
                      </div>
                      {item.count && (
                        <span className="suggestion-count">{item.count} match{item.count > 1 ? 'es' : ''}</span>
                      )}
                    </div>
                  ))
                ) : (
                  <div style={{ padding: '12px 16px', fontSize: '0.85rem', color: 'var(--ink-3)' }}>
                    {q ? 'No direct matches found. Press enter to search all fields.' : 'Type to see matching suggestions.'}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Work Mode Chips */}
          <div className="mode-chips-group">
            {['all', 'Remote', 'Hybrid', 'On-site'].map((m) => (
              <button
                key={m}
                className={`chip ${mode === m ? 'on' : ''}`}
                onClick={() => {
                  setMode(m);
                  setPage(1);
                }}
              >
                {m === 'all' ? '✨ All Modes' : `${MODE_ICON[m]} ${m}`}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Trending Searches */}
        <div className="trending-strip">
          <span className="trending-label">Trending:</span>
          {POPULAR_TAGS.map((tag) => (
            <button
              key={tag}
              className="trend-pill"
              onClick={() => {
                if (tag === 'Remote') {
                  setMode('Remote');
                } else if (tag === '₹20,000+') {
                  setSort('stipend_desc');
                } else {
                  setQ(tag);
                }
                setPage(1);
              }}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Secondary Filter & Sort Toolbar */}
        <div className="toolbar-secondary">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Domain Dropdown */}
            <select
              className="filter-select"
              value={domain}
              onChange={(e) => {
                setDomain(e.target.value);
                setPage(1);
              }}
            >
              {DOMAINS.map((d) => (
                <option key={d} value={d}>
                  📂 {d}
                </option>
              ))}
            </select>

            {/* Minimum Trust Score Filter */}
            <select
              className="filter-select"
              value={minScore}
              onChange={(e) => {
                setMinScore(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={0}>🛡️ All Trust Scores</option>
              <option value={75}>✓ Safe & Verified (75+)</option>
              <option value={85}>⭐ Top Rated (85+)</option>
            </select>

            {/* Sort Dropdown */}
            <select
              className="filter-select"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              <option value="recent">⏱️ Newest Posted</option>
              <option value="score_desc">🛡️ Highest Safety Score</option>
              <option value="stipend_desc">💰 Highest Stipend</option>
              <option value="company_asc">🏢 Company (A–Z)</option>
            </select>
          </div>

          {/* View Mode Toggle */}
          <div className="view-mode-toggle">
            <button
              className={`view-mode-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Grid View"
            >
              🔲 Grid
            </button>
            <button
              className={`view-mode-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="List View"
            >
              ☰ List
            </button>
          </div>
        </div>
      </div>

      {/* Admin Panel (if logged in as admin) */}
      {user?.role === 'admin' && (
        <div className="card admin-card animate-in" style={{ marginBottom: 24 }}>
          <h2>⚙️ Admin Control Panel — Import & Sync Listings</h2>
          <div className="row" style={{ marginTop: 14, gap: 12 }}>
            <input
              type="file"
              accept=".csv,.json"
              onChange={handleFileUpload}
              style={{ width: 'auto', background: 'none', border: 'none', padding: 0 }}
            />
            <button className="btn sm" onClick={() => act({ action: 'demo' })}>
              ⚡ Reload Sample Catalog
            </button>
            <button className="btn sm outline" onClick={() => act({ action: 'sync' })}>
              🔄 Sync from External Feed
            </button>
          </div>
          {msg && <p className={msg.startsWith('✅') ? 'ok' : 'err'} style={{ marginTop: 8 }}>{msg}</p>}
        </div>
      )}

      {/* Status banner message */}
      {msg && !user?.role && (
        <div className="card" style={{ padding: '12px 18px', marginBottom: 20, borderColor: 'var(--brand)' }}>
          <p style={{ margin: 0, color: 'var(--ink)' }}>{msg}</p>
        </div>
      )}

      {/* ── Internship Listings ── */}
      {loading && !data ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>⏳</div>
          <p className="muted">Fetching verified opportunities…</p>
        </div>
      ) : displayedListings.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '54px 24px' }}>
          <div style={{ fontSize: '3rem', marginBottom: 14 }}>🔍</div>
          <h3 style={{ marginBottom: 8 }}>No internships match your current filters</h3>
          <p className="muted" style={{ maxWidth: 440, margin: '0 auto 20px' }}>
            {onlySaved
              ? 'You have not saved any internships yet. Click the bookmark icon on any card to save it here.'
              : 'Try clearing your search keyword, adjusting your work mode filter, or reset all filters to view all available roles.'}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button
              className="btn"
              onClick={() => {
                setQ('');
                setMode('all');
                setDomain('All Domains');
                setMinScore(0);
                setOnlySaved(false);
                setPage(1);
              }}
            >
              Reset All Filters
            </button>
            <button className="btn outline" onClick={() => setShowAddModal(true)}>
              ➕ Post New Role
            </button>
          </div>
        </div>
      ) : (
        <div className={viewMode === 'grid' ? 'cards-grid animate-in' : 'cards-list animate-in'}>
          {displayedListings.map((item) => {
            const scoreTheme = getScoreTheme(item.score);
            const isSaved = savedIds.includes(item._id);

            return (
              <article
                key={item._id}
                className="modern-icard"
                style={{ '--card-accent': scoreTheme.color }}
                onClick={() => setSelectedListing(item)}
              >
                {/* Top Row: Company & Trust Score */}
                <div className="card-top-row">
                  <div className="company-meta-group">
                    <div className="company-avatar">
                      {item.company ? item.company.charAt(0).toUpperCase() : '💼'}
                    </div>
                    <div className="company-names">
                      <div className="company-names-row">
                        <span className="company-title-link">{item.company}</span>
                        {item.score >= 70 && (
                          <span className="verified-shield-icon" title="Scam-Screened Company">
                            ✓
                          </span>
                        )}
                      </div>
                      <h3>{item.title}</h3>
                    </div>
                  </div>

                  {/* Trust Score Badge */}
                  <div
                    className="trust-score-badge"
                    style={{ '--trust-color': scoreTheme.color }}
                    title={`Safety evaluation score: ${item.score}/100 (${scoreTheme.label})`}
                  >
                    <span className="trust-num">{item.score}</span>
                    <span className="trust-label">{item.level?.label || 'Score'}</span>
                  </div>
                </div>

                {/* Meta Pills: Location, Mode, Stipend, Duration */}
                <div className="meta-pills-strip">
                  {item.domain && (
                    <span className="meta-pill domain-pill">📂 {item.domain}</span>
                  )}
                  <span className="meta-pill">
                    {MODE_ICON[item.mode] || '📋'} {item.mode}
                  </span>
                  <span className="meta-pill">📍 {item.location || 'Remote'}</span>
                  <span className="meta-pill highlight-stipend">💰 {item.stipend || 'Competitive'}</span>
                  <span className="meta-pill">⏱️ {item.duration || '3 months'}</span>
                </div>

                {/* Job Description Snippet */}
                <p className="card-desc">
                  {item.description || 'Structured internship opportunity with learning milestones and mentorship.'}
                </p>

                {/* Skill Pills */}
                {Array.isArray(item.skills) && item.skills.length > 0 && (
                  <div className="skills-tags-row">
                    {item.skills.slice(0, 4).map((skill, sIdx) => (
                      <span key={sIdx} className="skill-tag">
                        #{skill}
                      </span>
                    ))}
                    {item.skills.length > 4 && (
                      <span className="skill-tag" style={{ color: 'var(--brand-lt)' }}>
                        +{item.skills.length - 4} more
                      </span>
                    )}
                  </div>
                )}

                {/* Card Action Footer */}
                <div className="card-action-footer" onClick={(e) => e.stopPropagation()}>
                  <div className="action-buttons-group">
                    <button
                      className={`icon-btn ${isSaved ? 'saved' : ''}`}
                      onClick={(e) => toggleSave(item._id, e)}
                      title={isSaved ? 'Remove from Saved' : 'Save / Bookmark'}
                    >
                      {isSaved ? '❤️' : '🤍'}
                    </button>
                    <button
                      className="btn sm outline"
                      onClick={() => setSelectedListing(item)}
                      style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                    >
                      👁️ Details
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {item.score < 55 && (
                      <Link
                        href={`/report?company=${encodeURIComponent(item.company)}`}
                        style={{ fontSize: '0.76rem', color: 'var(--critical)' }}
                      >
                        🚨 Report
                      </Link>
                    )}
                    {item.applyUrl ? (
                      <a
                        href={item.applyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn sm"
                        style={{ fontSize: '0.82rem', padding: '7px 16px' }}
                      >
                        Apply Now ↗
                      </a>
                    ) : (
                      <button
                        className="btn sm"
                        onClick={() => setSelectedListing(item)}
                        style={{ fontSize: '0.82rem', padding: '7px 16px' }}
                      >
                        View & Apply
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── Pagination ── */}
      {data && data.pages > 1 && !onlySaved && (
        <div className="pager animate-in">
          <button className="chip" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← Previous
          </button>
          <span style={{ color: 'var(--ink-2)', fontSize: '0.9rem' }}>
            Page <strong>{page}</strong> of <strong>{data.pages}</strong> ({data.total} total openings)
          </span>
          <button className="chip" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
            Next →
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL 1: View Details & Safety Breakdown
         ══════════════════════════════════════════════════════════════ */}
      {selectedListing && (
        <div className="modal-overlay" onClick={() => setSelectedListing(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="company-avatar" style={{ width: 42, height: 42, fontSize: '1.1rem' }}>
                  {selectedListing.company?.charAt(0) || '💼'}
                </div>
                <div>
                  <h2>{selectedListing.title}</h2>
                  <div style={{ color: 'var(--brand-lt)', fontWeight: 600, fontSize: '0.92rem' }}>
                    {selectedListing.company}
                  </div>
                </div>
              </div>
              <button className="modal-close-btn" onClick={() => setSelectedListing(null)}>
                ✕
              </button>
            </div>

            {/* Quick Meta Grid */}
            <div className="detail-meta-grid">
              <div className="detail-meta-item">
                <span>Stipend</span>
                <strong>💰 {selectedListing.stipend || 'Competitive'}</strong>
              </div>
              <div className="detail-meta-item">
                <span>Work Location</span>
                <strong>📍 {selectedListing.location || 'Remote'} ({selectedListing.mode})</strong>
              </div>
              <div className="detail-meta-item">
                <span>Duration</span>
                <strong>⏱️ {selectedListing.duration || '3 months'}</strong>
              </div>
              <div className="detail-meta-item">
                <span>Domain</span>
                <strong>📂 {selectedListing.domain || 'Tech & Software'}</strong>
              </div>
            </div>

            {/* AI Fraud & Trust Analysis Summary */}
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid var(--glass-border)',
                borderRadius: 14,
                padding: '16px',
                marginBottom: 20
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h4 style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink)' }}>
                  🛡️ InternGuard Safety Evaluation
                </h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      fontSize: '1.15rem',
                      fontWeight: 800,
                      color: getScoreTheme(selectedListing.score).color
                    }}
                  >
                    {selectedListing.score}/100
                  </span>
                  <span
                    className="badge"
                    style={{
                      background: getScoreTheme(selectedListing.score).bg,
                      color: getScoreTheme(selectedListing.score).color
                    }}
                  >
                    {selectedListing.level?.label || 'Score'}
                  </span>
                </div>
              </div>

              {/* Signals */}
              {Array.isArray(selectedListing.signals) && selectedListing.signals.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  {selectedListing.signals.map((sig, sIdx) => (
                    <span key={sIdx} className={`flag ${sig.type}`}>
                      {sig.type === 'good' ? '✓ ' : '⚠️ '}
                      {sig.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Job Description */}
            <h4 style={{ fontSize: '0.95rem', marginBottom: 8, color: 'var(--ink)' }}>
              Detailed Role Description
            </h4>
            <div
              style={{
                fontSize: '0.92rem',
                lineHeight: 1.7,
                color: 'var(--ink-2)',
                background: 'rgba(255,255,255,0.02)',
                padding: 16,
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.05)',
                marginBottom: 20
              }}
            >
              {selectedListing.description}
            </div>

            {/* Skills & Requirements */}
            {Array.isArray(selectedListing.skills) && selectedListing.skills.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <h4 style={{ fontSize: '0.9rem', marginBottom: 8, color: 'var(--ink)' }}>Skills & Tech Stack</h4>
                <div className="skills-tags-row">
                  {selectedListing.skills.map((s, idx) => (
                    <span key={idx} className="skill-tag" style={{ padding: '4px 10px', fontSize: '0.82rem' }}>
                      #{s}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Company Credentials */}
            {(selectedListing.website || selectedListing.cin || selectedListing.email) && (
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-3)', marginBottom: 20 }}>
                {selectedListing.website && <div>🌐 Website: <a href={`https://${selectedListing.website.replace(/^https?:\/\//, '')}`} target="_blank" rel="noreferrer">{selectedListing.website}</a></div>}
                {selectedListing.cin && <div>🏢 Registration CIN: <code>{selectedListing.cin}</code></div>}
                {selectedListing.email && <div>✉️ Recruiter Email: {selectedListing.email}</div>}
              </div>
            )}

            {/* Modal Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <button
                className={`btn outline ${savedIds.includes(selectedListing._id) ? 'saved' : ''}`}
                onClick={() => toggleSave(selectedListing._id)}
              >
                {savedIds.includes(selectedListing._id) ? '❤️ Saved in Shortlist' : '🤍 Save for Later'}
              </button>

              <div style={{ display: 'flex', gap: 10 }}>
                {selectedListing.score < 55 && (
                  <Link
                    href={`/report?company=${encodeURIComponent(selectedListing.company)}`}
                    className="btn danger"
                    style={{ margin: 0 }}
                  >
                    🚨 Report Offer
                  </Link>
                )}
                {selectedListing.applyUrl && (
                  <a
                    href={selectedListing.applyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn"
                  >
                    Apply on Company Website ↗
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL 2: Add / Post an Internship
         ══════════════════════════════════════════════════════════════ */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Post an Internship Opportunity</h2>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
                  List an available opening. Our scoring algorithm checks the details in real time.
                </p>
              </div>
              <button className="modal-close-btn" onClick={() => setShowAddModal(false)}>
                ✕
              </button>
            </div>

            {/* Real-time Safety Score Preview */}
            <div className="score-preview-box">
              <div>
                <span style={{ fontSize: '0.76rem', color: 'var(--ink-3)', textTransform: 'uppercase', display: 'block' }}>
                  Live Safety Score Preview
                </span>
                <strong style={{ fontSize: '1.25rem', color: getScoreTheme(liveFormAnalysis.score).color }}>
                  {liveFormAnalysis.score}/100 — {getScoreTheme(liveFormAnalysis.score).label}
                </strong>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-2)', textAlign: 'right' }}>
                {liveFormAnalysis.signals.filter((s) => s.type === 'good').length} positive signal(s) detected
              </div>
            </div>

            <form onSubmit={handleCreateInternship}>
              <div className="two">
                <label>
                  Role Title *
                  <input
                    required
                    value={newForm.title}
                    onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
                    placeholder="e.g. Frontend Developer Intern"
                  />
                </label>
                <label>
                  Company Name *
                  <input
                    required
                    value={newForm.company}
                    onChange={(e) => setNewForm({ ...newForm, company: e.target.value })}
                    placeholder="e.g. Razorpay Software Pvt Ltd"
                  />
                </label>
              </div>

              <div className="two">
                <label>
                  Domain / Category
                  <select
                    value={newForm.domain}
                    onChange={(e) => setNewForm({ ...newForm, domain: e.target.value })}
                  >
                    {DOMAINS.filter((d) => d !== 'All Domains').map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Work Mode
                  <select
                    value={newForm.mode}
                    onChange={(e) => setNewForm({ ...newForm, mode: e.target.value })}
                  >
                    <option value="Remote">🌐 Remote</option>
                    <option value="Hybrid">🔀 Hybrid</option>
                    <option value="On-site">🏢 On-site</option>
                  </select>
                </label>
              </div>

              <div className="two">
                <label>
                  Location / City
                  <input
                    value={newForm.location}
                    onChange={(e) => setNewForm({ ...newForm, location: e.target.value })}
                    placeholder="e.g. Bengaluru / Work from home"
                  />
                </label>
                <label>
                  Monthly Stipend
                  <input
                    value={newForm.stipend}
                    onChange={(e) => setNewForm({ ...newForm, stipend: e.target.value })}
                    placeholder="e.g. ₹20,000/month"
                  />
                </label>
              </div>

              <div className="two">
                <label>
                  Duration
                  <input
                    value={newForm.duration}
                    onChange={(e) => setNewForm({ ...newForm, duration: e.target.value })}
                    placeholder="e.g. 3 months"
                  />
                </label>
                <label>
                  Company Website
                  <input
                    value={newForm.website}
                    onChange={(e) => setNewForm({ ...newForm, website: e.target.value })}
                    placeholder="e.g. company.com"
                  />
                </label>
              </div>

              <div className="two">
                <label>
                  Application URL
                  <input
                    value={newForm.applyUrl}
                    onChange={(e) => setNewForm({ ...newForm, applyUrl: e.target.value })}
                    placeholder="https://company.com/careers"
                  />
                </label>
                <label>
                  Recruiter Contact Email
                  <input
                    type="email"
                    value={newForm.email}
                    onChange={(e) => setNewForm({ ...newForm, email: e.target.value })}
                    placeholder="careers@company.com"
                  />
                </label>
              </div>

              <label>
                CIN (Company Registration Number - 21 characters)
                <input
                  value={newForm.cin}
                  onChange={(e) => setNewForm({ ...newForm, cin: e.target.value })}
                  placeholder="e.g. U72200KA2015PTC123456"
                />
              </label>

              <label>
                Required Skills (comma separated)
                <input
                  value={newForm.skills}
                  onChange={(e) => setNewForm({ ...newForm, skills: e.target.value })}
                  placeholder="e.g. React, TypeScript, Next.js"
                />
              </label>

              <label>
                Internship Description & Deliverables *
                <textarea
                  rows={4}
                  required
                  value={newForm.description}
                  onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                  placeholder="Describe the project scope, mentorship, deliverables, and learning outcomes."
                />
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Posting Opportunity…' : '🚀 Publish Internship'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}