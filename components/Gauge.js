export default function Gauge({ score, level }) {
  const L = Math.PI * 80;
  const fill = (L * Math.min(100, Math.max(0, score))) / 100;

  return (
    <div className="gauge" data-l={level.key} style={{ padding: '12px 0 6px' }}>
      <svg viewBox="0 0 200 118" aria-label={`Trust score ${score} out of 100`}>
        {/* glow filter */}
        <defs>
          <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {/* track */}
        <path d="M20 100 A80 80 0 0 1 180 100" className="track" />
        {/* fill arc with glow */}
        <path
          d="M20 100 A80 80 0 0 1 180 100"
          className="fill"
          filter="url(#glow)"
          style={{ strokeDasharray: `${fill} ${L}` }}
        />
        {/* score number */}
        <text x="100" y="88" textAnchor="middle" className="num">{score}</text>
        {/* label below number */}
        <text x="100" y="108" textAnchor="middle"
          style={{ fontSize: '11px', fill: 'var(--ink-3)', fontFamily: 'var(--body, sans-serif)' }}>
          out of 100
        </text>
      </svg>
      <span key={level.key} className="stamp">{level.label}</span>
    </div>
  );
}
