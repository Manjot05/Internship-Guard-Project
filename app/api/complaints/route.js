import db from '@/lib/db';
import { Company, Complaint } from '@/models';
import { keyOf } from '@/lib/scoring';
import { me, json } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  const u = me(); if (!u) return json({ error: 'Log in to report a company.' }, 401);
  await db();
  const b = await req.json();
  if (!b.companyName?.trim() || !b.category || (b.details || '').trim().length < 20) return json({ error: 'Add the company, a category and at least 20 characters of details.' }, 400);
  const co = await Company.findOneAndUpdate({ key: keyOf(b.companyName) }, { $setOnInsert: { name: b.companyName.trim() } }, { upsert: true, new: true });
  const c = await Complaint.create({ company: co._id, reporter: u.id, category: b.category, details: b.details, evidenceUrl: b.evidenceUrl });
  return json({ complaint: c }, 201);
}
export async function GET(req) {
  const u = me(); if (u?.role !== 'admin') return json({ error: 'Admins only.' }, 403);
  await db();
  const s = new URL(req.url).searchParams.get('status') || 'pending';
  return json({ complaints: await Complaint.find({ status: s }).sort({ createdAt: -1 }).populate('company', 'name status').populate('reporter', 'name').lean() });
}
export async function PATCH(req) {
  const u = me(); if (u?.role !== 'admin') return json({ error: 'Admins only.' }, 403);
  await db();
  const { id, status } = await req.json();
  const c = await Complaint.findByIdAndUpdate(id, { status }, { new: true });
  const n = await Complaint.countDocuments({ company: c.company, status: 'verified' });
  if (n >= 3) await Company.updateOne({ _id: c.company, status: 'unverified' }, { status: 'watchlist' });
  return json({ complaint: c });
}
