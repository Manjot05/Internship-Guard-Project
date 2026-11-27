// Pure rule engine: runs in the browser (live preview) and on the server (with DB history).
export const keyOf = (n = '') => n.toLowerCase().replace(/[^a-z0-9]/g, '');
const BAD = [
  [/(registration|joining|processing|training|kit|certificate)\s+(fee|charges?)|pay\s+(rs\.?|₹)?\s*\d+/gi, 'Asks for money', -25],
  [/security deposit|refundable/gi, 'Deposit demand', -20],
  [/(guaranteed|100%)\s+(job|placement)/gi, 'Guaranteed placement claim', -12],
  [/earn\s+(up to\s+)?(₹|rs\.?\s*)?\d[\d,]*\s*(\/|per)\s*(day|week)/gi, 'Per-day earning promise', -15],
  [/no interview|without interview|direct selection/gi, 'No selection process', -10],
  [/limited seats|hurry|urgent(ly)?|last date today/gi, 'Pressure tactics', -6],
  [/whatsapp|telegram/gi, 'Off-platform chat', -8],
  [/gpay|google pay|paytm|phonepe|\bupi\b/gi, 'Payment app mentioned', -12],
  [/refer(ral)? and earn|add members|commission/gi, 'Referral scheme', -14],
  [/typing job|copy[- ]?paste|form filling/gi, 'Low-skill task bait', -10],
];
const GOOD = [
  [/mentor(ship|ed)?|supervisor|reporting to/gi, 'Named supervision', 5],
  [/learning outcomes?|deliverables?|project/gi, 'Defined work', 4],
  [/interview|assessment|evaluation|shortlist/gi, 'Selection process', 5],
  [/offer letter|\bnda\b|completion certificate/gi, 'Formal paperwork', 3],
];
const FREE_HOST = /(wixsite|weebly|blogspot|wordpress\.com|github\.io|000webhostapp|netlify\.app|vercel\.app|sites\.google)/;
const BAD_TLD = /\.(xyz|top|click|work|loan|tk|ml|ga|cf|gq|buzz|icu)$/;
const FREE_MAIL = /@(gmail|yahoo|outlook|hotmail|rediffmail|proton(mail)?)\./i;
const GENERIC = ['pvt', 'ltd', 'private', 'limited', 'technologies', 'solutions', 'india', 'llp', 'inc', 'services'];
export const hostOf = (w = '') => { try { return new URL(/^https?:/.test(w) ? w : 'https://' + w).hostname.replace(/^www\./, ''); } catch { return ''; } };
export const LEVELS = [[75, 'safe', 'Likely genuine'], [55, 'caution', 'Check further'], [35, 'high', 'High risk'], [0, 'critical', 'Likely fraud']];

export function analyze(i, h = {}) {
  const signals = [], matches = [];
  const add = (type, label, weight, detail) => signals.push({ type, label, weight, detail });
  let score = 50;
  const host = hostOf(i.website), text = i.description || '';
  // Company registration (CIN: 21 chars, e.g. U72200KA2015PTC123456)
  const cin = (i.cin || '').trim().toUpperCase();
  if (!cin) add('warn', 'No CIN provided', -8, 'Ask for the Corporate Identification Number and check it on the MCA portal.');
  else if (/^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(cin)) add('good', 'CIN format is valid', 15, `Registered in ${cin.slice(6, 8)}, incorporated ${cin.slice(8, 12)}. Still confirm it on MCA.`);
  else add('bad', 'CIN format is invalid', -18, 'A real CIN has 21 characters, like U72200KA2015PTC123456.');
  // Website
  if (!host) add('warn', 'No website', -8, 'Genuine companies usually have a working website.');
  else {
    if (FREE_HOST.test(host)) add('bad', 'Free-hosted website', -12, host);
    else if (BAD_TLD.test(host)) add('bad', 'Suspicious domain ending', -10, host);
    else add('good', 'Own domain', 6, host);
    const toks = (i.name || '').toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !GENERIC.includes(t));
    if (toks.length) toks.some((t) => host.includes(t)) ? add('good', 'Domain matches company name', 8, host) : add('warn', "Domain doesn't match company name", -6, host);
  }
  // Contact email
  if (i.email) {
    if (FREE_MAIL.test(i.email)) add('bad', 'Free email address', -12, 'Recruiters from real companies use company email.');
    else if (host && i.email.toLowerCase().endsWith('@' + host)) add('good', 'Email matches website', 8, i.email);
    else add('warn', "Email domain differs from website", -6, i.email);
  }
  if (i.fee) add('bad', 'You were asked to pay', -35, 'Genuine internships never charge for selection, kits or certificates.');
  // Description
  if (text.trim().length && text.trim().length < 120) add('warn', 'Very short description', -8, 'Real offers describe tasks, duration and supervision.');
  for (const [re, label, w] of [...BAD, ...GOOD]) {
    let hit = false;
    for (const m of text.matchAll(new RegExp(re.source, re.flags))) { hit = true; matches.push({ start: m.index, end: m.index + m[0].length, type: w < 0 ? 'bad' : 'good' }); }
    if (hit) add(w < 0 ? 'bad' : 'good', label, w, w < 0 ? 'Found in the offer text.' : 'A sign of a structured programme.');
  }
  // History from the database
  if (h.verifiedComplaints) add('bad', `${h.verifiedComplaints} verified complaint(s)`, -Math.min(30, 10 * h.verifiedComplaints), 'Confirmed by an AICTE moderator.');
  if (h.pendingComplaints) add('warn', `${h.pendingComplaints} complaint(s) under review`, -Math.min(9, 3 * h.pendingComplaints), 'Awaiting moderation.');
  if (h.status === 'verified') add('good', 'Verified by AICTE moderators', 25, 'Reviewed and approved.');
  score += signals.reduce((a, s) => a + s.weight, 0);
  score = Math.max(0, Math.min(100, Math.round(score)));
  if (h.status === 'blacklisted') { score = Math.min(score, 5); add('bad', 'Blacklisted company', 0, 'Marked fraudulent by moderators.'); }
  const [, key, label] = LEVELS.find(([min]) => score >= min);
  return { score, level: { key, label }, signals, matches: matches.sort((a, b) => a.start - b.start) };
}
