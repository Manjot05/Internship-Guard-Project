import dns from 'node:dns';
import mongoose from 'mongoose';

// Work around the Windows DNS issue locally.
// Vercel will use its own default DNS resolver.
if (process.env.NODE_ENV !== 'production') {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}

const URI = process.env.MONGODB_URI;

if (!URI) {
  throw new Error('MONGODB_URI is missing from environment variables');
}

const c = global._mg || (global._mg = { conn: null, p: null });

export default async function db() {
  if (c.conn) return c.conn;

  c.p ||= mongoose.connect(URI);
  c.conn = await c.p;

  return c.conn;
}