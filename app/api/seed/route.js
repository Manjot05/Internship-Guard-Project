import bcrypt from 'bcryptjs';
import db from '@/lib/db';
import { User, Company, Check, Complaint } from '@/models';
import { analyze, keyOf } from '@/lib/scoring';
import { json } from '@/lib/auth';
const D = [
  ['Infosys Springboard Labs', 'U72200KA2015PTC123456', 'infosys-labs.com', 'hr@infosys-labs.com', 'Six-month internship with a named mentor and project deliverables. Selection by interview and assessment. Offer letter and completion certificate provided. Monthly stipend.', 'verified'],
  ['QuickEarn Digital', 'XX123', 'quickearn.xyz', 'quickearn99@gmail.com', 'Pay registration fee of Rs 1500 via GPay to confirm. Guaranteed job, no interview. Earn up to Rs 2000 per day. Limited seats, hurry! Join our WhatsApp group.', 'blacklisted'],
  ['BrightPath Edutech', '', 'brightpath.wixsite.com', 'brightpath@yahoo.com', 'Refundable security deposit needed for training kit. Typing job from home, refer and earn commission.', 'watchlist'],
  ['GreenGrid Energy Pvt Ltd', 'U40100MH2018PTC301122', 'greengridenergy.in', 'careers@greengridenergy.in', 'Project-based internship under a site supervisor. Learning outcomes shared upfront; shortlisting through assessment.', 'unverified'],
];
export async function POST() {
  if (process.env.NODE_ENV === 'production') return json({ error: 'Disabled in production.' }, 403);
  await db();
  const email = process.env.ADMIN_EMAIL || 'admin@aicte.local';
  const admin = await User.findOneAndUpdate({ email }, { $setOnInsert: { name: 'AICTE Admin', password: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@123', 10), role: 'admin' } }, { upsert: true, new: true });
  for (const [name, cin, website, em, description, status] of D) {
    const r = analyze({ name, cin, website, email: em, description, fee: /fee|deposit/i.test(description) }, { status });
    const co = await Company.findOneAndUpdate({ key: keyOf(name) }, { name, cin, website, email: em, status, lastScore: r.score, $inc: { checks: 1 } }, { upsert: true, new: true });
    await Check.create({ company: co._id, score: r.score, level: r.level.key, signals: r.signals });
    if (status === 'blacklisted' || status === 'watchlist')
      await Complaint.create({ company: co._id, reporter: admin._id, category: 'Asked for payment', details: 'Asked for a fee over UPI before sharing the offer letter.', status: 'verified' });
  }
  return json({ ok: true, admin: email });
}
