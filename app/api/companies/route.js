import db from '@/lib/db';
import { Company, Complaint } from '@/models';
import { me, json } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  await db();
  const p = new URL(req.url).searchParams, q = p.get('q'), status = p.get('status');
  const f = {};
  if (q) f.name = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (status && status !== 'all') f.status = status;
  const list = await Company.find(f).sort({ lastScore: 1 }).limit(60).lean();
  const agg = await Complaint.aggregate([{ $match: { company: { $in: list.map((c) => c._id) } } }, { $group: { _id: { c: '$company', s: '$status' }, n: { $sum: 1 } } }]);
  list.forEach((c) => { c.verifiedComplaints = c.pendingComplaints = 0;
    agg.filter((a) => String(a._id.c) === String(c._id)).forEach((a) => { if (a._id.s === 'verified') c.verifiedComplaints = a.n; if (a._id.s === 'pending') c.pendingComplaints = a.n; }); });
  return json({ companies: list });
}
export async function PATCH(req) {
  const u = me(); if (u?.role !== 'admin') return json({ error: 'Admins only.' }, 403);
  await db();
  const { id, status } = await req.json();
  return json({ company: await Company.findByIdAndUpdate(id, { status }, { new: true }) });
}
