import db from '@/lib/db';
import { Listing } from '@/models/Listing';
import { DEMO, upsertMany, scoreMany, normalize } from '@/lib/listings';
import { me, json } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Resilient in-memory store initialized with rich demo listings
let MEMORY_LISTINGS = [...DEMO.map(normalize)];

function extractStipendNum(stipendStr = '') {
  const m = String(stipendStr).replace(/,/g, '').match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const q = (p.get('q') || '').trim();
  const mode = p.get('mode') || 'all';
  const domain = p.get('domain') || 'all';
  const minScore = parseInt(p.get('minScore') || '0', 10);
  const sort = p.get('sort') || 'recent';
  const page = Math.max(1, parseInt(p.get('page') || '1', 10));
  const per = Math.max(1, parseInt(p.get('per') || '12', 10));
  const isSuggestionsOnly = p.get('suggestions') === '1' || p.get('suggestions') === 'true';

  let rawListings = [];
  let dbAvailable = false;

  try {
    const conn = await Promise.race([
      db(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('DB Timeout')), 1500))
    ]);
    if (conn) {
      const count = await Listing.countDocuments();
      if (count === 0) {
        // Auto-seed DEMO listings to database
        await upsertMany(DEMO, 'seed');
      }
      rawListings = await Listing.find({}).lean();
      if (rawListings.length > 0) {
        dbAvailable = true;
      }
    }
  } catch (err) {
    // Graceful fallback to memory catalog
    dbAvailable = false;
  }

  if (!dbAvailable || !rawListings.length) {
    rawListings = [...MEMORY_LISTINGS];
  }

  // Score all listings
  const allScored = await scoreMany(rawListings);

  // Generate suggestions if requested or when q is present
  const generateSuggestions = (queryStr) => {
    if (!queryStr) {
      // Return top trending queries
      const topRoles = ['Full Stack Developer', 'Machine Learning', 'React Engineer', 'UI/UX Design', 'Data Analyst'];
      const topLocations = ['Bengaluru', 'Remote', 'Pune', 'Mumbai', 'Hyderabad'];
      return [
        ...topRoles.map((t) => ({ text: t, type: 'role' })),
        ...topLocations.map((l) => ({ text: l, type: 'location' }))
      ];
    }

    const needle = queryStr.toLowerCase();
    const suggestionsMap = new Map();

    for (const item of allScored) {
      // Role match
      if (item.title && item.title.toLowerCase().includes(needle)) {
        const key = `role:${item.title}`;
        if (!suggestionsMap.has(key)) {
          suggestionsMap.set(key, { text: item.title, type: 'role', count: 1 });
        } else {
          suggestionsMap.get(key).count++;
        }
      }

      // Company match
      if (item.company && item.company.toLowerCase().includes(needle)) {
        const key = `company:${item.company}`;
        if (!suggestionsMap.has(key)) {
          suggestionsMap.set(key, { text: item.company, type: 'company', count: 1 });
        } else {
          suggestionsMap.get(key).count++;
        }
      }

      // Location match
      if (item.location && item.location.toLowerCase().includes(needle)) {
        const key = `location:${item.location}`;
        if (!suggestionsMap.has(key)) {
          suggestionsMap.set(key, { text: item.location, type: 'location', count: 1 });
        } else {
          suggestionsMap.get(key).count++;
        }
      }

      // Skills match
      if (Array.isArray(item.skills)) {
        for (const skill of item.skills) {
          if (skill.toLowerCase().includes(needle)) {
            const key = `skill:${skill}`;
            if (!suggestionsMap.has(key)) {
              suggestionsMap.set(key, { text: skill, type: 'skill', count: 1 });
            } else {
              suggestionsMap.get(key).count++;
            }
          }
        }
      }
    }

    return Array.from(suggestionsMap.values()).slice(0, 8);
  };

  if (isSuggestionsOnly) {
    return json({ suggestions: generateSuggestions(q) });
  }

  // Filter listings
  let filtered = allScored.filter((item) => {
    // Mode filter
    if (mode !== 'all' && item.mode?.toLowerCase() !== mode.toLowerCase()) {
      return false;
    }

    // Domain filter
    if (domain !== 'all' && item.domain?.toLowerCase() !== domain.toLowerCase()) {
      return false;
    }

    // Score filter
    if (minScore > 0 && (item.score || 0) < minScore) {
      return false;
    }

    // Query filter
    if (q) {
      const needle = q.toLowerCase();
      const inTitle = item.title?.toLowerCase().includes(needle);
      const inCompany = item.company?.toLowerCase().includes(needle);
      const inLocation = item.location?.toLowerCase().includes(needle);
      const inDesc = item.description?.toLowerCase().includes(needle);
      const inSkills = Array.isArray(item.skills) && item.skills.some((s) => s.toLowerCase().includes(needle));
      if (!inTitle && !inCompany && !inLocation && !inDesc && !inSkills) {
        return false;
      }
    }

    return true;
  });

  // Sorting
  filtered.sort((a, b) => {
    if (sort === 'score_desc' || sort === 'score') {
      return (b.score || 0) - (a.score || 0);
    }
    if (sort === 'stipend_desc' || sort === 'stipend') {
      return extractStipendNum(b.stipend) - extractStipendNum(a.stipend);
    }
    if (sort === 'company_asc' || sort === 'company') {
      return (a.company || '').localeCompare(b.company || '');
    }
    // Default: newest posted
    const dateA = new Date(a.postedAt || 0).getTime();
    const dateB = new Date(b.postedAt || 0).getTime();
    return dateB - dateA;
  });

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / per));
  const startIndex = (page - 1) * per;
  const paginatedListings = filtered.slice(startIndex, startIndex + per);

  // High-level statistics
  const stats = {
    total: allScored.length,
    verifiedSafe: allScored.filter((l) => l.score >= 70).length,
    remoteCount: allScored.filter((l) => l.mode === 'Remote').length,
    paidCount: allScored.filter((l) => extractStipendNum(l.stipend) > 0).length,
  };

  return json({
    listings: paginatedListings,
    total,
    pages,
    page,
    suggestions: q ? generateSuggestions(q) : [],
    stats
  });
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { action, rows, ...newListingData } = body;

    // Direct "Add Internship" action (accessible to recruiters, students, and admins)
    if (action === 'add' || (!action && newListingData.title && newListingData.company)) {
      const normalized = normalize(newListingData.title ? newListingData : body);
      if (!normalized.title || !normalized.company) {
        return json({ error: 'Title and company name are required.' }, 400);
      }

      // Add to in-memory store
      MEMORY_LISTINGS.unshift(normalized);

      // Try persisting to DB
      try {
        await db();
        await Listing.create(normalized);
      } catch (err) {
        // Stored in memory successfully
      }

      const [scored] = await scoreMany([normalized]);
      return json({ ok: true, count: 1, listing: scored, message: 'Internship listed successfully!' });
    }

    const u = me();
    if (u?.role !== 'admin') {
      return json({ error: 'Admins only for batch operations.' }, 403);
    }

    if (action === 'demo') {
      MEMORY_LISTINGS = [...DEMO.map(normalize)];
      try {
        await db();
        const count = await upsertMany(DEMO, 'demo');
        return json({ count });
      } catch (e) {
        return json({ count: MEMORY_LISTINGS.length });
      }
    }

    if (action === 'sync') {
      if (!process.env.LISTINGS_FEED_URL) {
        return json({ error: 'No feed configured. Set LISTINGS_FEED_URL in .env.local.' }, 400);
      }
      const r = await fetch(process.env.LISTINGS_FEED_URL, {
        headers: process.env.LISTINGS_FEED_KEY ? { Authorization: `Bearer ${process.env.LISTINGS_FEED_KEY}` } : {}
      });
      if (!r.ok) return json({ error: `Feed returned ${r.status}.` }, 502);
      const d = await r.json();
      const items = Array.isArray(d) ? d : d.data || d.internships || [];
      const count = await upsertMany(items, 'feed');
      return json({ count });
    }

    if (!Array.isArray(rows) || !rows.length) {
      return json({ error: 'No rows found in the file.' }, 400);
    }

    const count = await upsertMany(rows, 'import');
    return json({ count });
  } catch (error) {
    return json({ error: error.message || 'Server error' }, 500);
  }
}
