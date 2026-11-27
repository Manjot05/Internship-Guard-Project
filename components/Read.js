export default function Read({ text, matches }) {
  const out = []; let at = 0;
  matches.forEach((m, i) => { if (m.start < at) return; out.push(text.slice(at, m.start), <mark key={i} className={m.type}>{text.slice(m.start, m.end)}</mark>); at = m.end; });
  out.push(text.slice(at));
  return <p className="read">{out}</p>;
}
