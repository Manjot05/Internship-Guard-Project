import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
export const sign = (u) => jwt.sign({ id: String(u._id), role: u.role, name: u.name }, SECRET, { expiresIn: '7d' });
export const me = () => { try { return jwt.verify(cookies().get('t')?.value, SECRET); } catch { return null; } };
export const json = (d, s = 200) => Response.json(d, { status: s });
export const setCookie = (t) => cookies().set('t', t, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800 });
