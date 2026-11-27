import db from '@/lib/db';
import { Company, Check, Complaint } from '@/models';
import { analyze, keyOf, hostOf } from '@/lib/scoring';
import { json } from '@/lib/auth';
export async function POST(req) {
  await db();
  const b = await req.json();
  if (!b.name?.trim()) return json({ error: 'Enter the company name.' }, 400);
  let co = await Company.findOne({ key: keyOf(b.name) });
  const h = { status: co?.status };
  if (co) {
    h.verifiedComplaints = await Complaint.countDocuments({ company: co._id, status: 'verified' });
    h.pendingComplaints = await Complaint.countDocuments({ company: co._id, status: 'pending' });
  }
  const r = analyze(b, h);
  co = await Company.findOneAndUpdate({ key: keyOf(b.name) },
    { $set: { name: b.name.trim(), cin: b.cin || co?.cin, website: hostOf(b.website) || co?.website, email: b.email || co?.email, lastScore: r.score }, $inc: { checks: 1 } },
    { upsert: true, new: true });
  await Check.create({ company: co._id, score: r.score, level: r.level.key, signals: r.signals });
  return json({ ...r, companyId: co._id, status: co.status, history: h });
}
