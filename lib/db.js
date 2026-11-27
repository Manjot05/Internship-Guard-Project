import mongoose from 'mongoose';
const URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/internship-guard';
const c = global._mg || (global._mg = { conn: null, p: null });
export default async function db() {
  if (c.conn) return c.conn;
  c.p ||= mongoose.connect(URI);
  c.conn = await c.p;
  return c.conn;
}
