import db from '@/lib/db';
import { Company, Check, Complaint } from '@/models';
import { json } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function GET() {
  await db();
  const g = (M, f) => M.aggregate([{ $group: { _id: '$' + f, n: { $sum: 1 } } }]);
  const [companies, checks, complaints, levels, cats, status, recent] = await Promise.all([
    Company.countDocuments(), Check.countDocuments(), Complaint.countDocuments(), g(Check, 'level'), g(Complaint, 'category'), g(Company, 'status'),
    Check.find().sort({ createdAt: -1 }).limit(6).populate('company', 'name').lean()]);
  return json({ companies, checks, complaints, levels, cats, status, recent });
}
