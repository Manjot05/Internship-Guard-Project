import bcrypt from 'bcryptjs';
import db from '@/lib/db';
import { User } from '@/models';
import { sign, me, json, setCookie } from '@/lib/auth';
import { cookies } from 'next/headers';
export async function GET() { return json({ user: me() }); }
export async function POST(req) {
  await db();
  const { action, name, email, password } = await req.json();
  if (action === 'logout') { cookies().delete('t'); return json({ ok: true }); }
  if (!email || !password || password.length < 6) return json({ error: 'Enter an email and a password of 6+ characters.' }, 400);
  let u;
  if (action === 'register') {
    if (await User.findOne({ email })) return json({ error: 'This email is already registered. Log in instead.' }, 409);
    u = await User.create({ name: name || email.split('@')[0], email, password: await bcrypt.hash(password, 10) });
  } else {
    u = await User.findOne({ email });
    if (!u || !(await bcrypt.compare(password, u.password))) return json({ error: 'Email or password is incorrect.' }, 401);
  }
  setCookie(sign(u));
  return json({ user: { name: u.name, role: u.role } });
}
