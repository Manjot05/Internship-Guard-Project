import mongoose, { Schema } from 'mongoose';
const m = (n, s) => mongoose.models[n] || mongoose.model(n, s);
const ref = (r) => ({ type: Schema.Types.ObjectId, ref: r });
export const User = m('User', new Schema({
  name: String, email: { type: String, unique: true, lowercase: true }, password: String,
  role: { type: String, enum: ['student', 'admin'], default: 'student' } }, { timestamps: true }));
export const Company = m('Company', new Schema({
  name: String, key: { type: String, unique: true }, cin: String, website: String, email: String,
  status: { type: String, enum: ['unverified', 'verified', 'watchlist', 'blacklisted'], default: 'unverified' },
  lastScore: Number, checks: { type: Number, default: 0 } }, { timestamps: true }));
export const Check = m('Check', new Schema({
  company: ref('Company'), score: Number, level: String, signals: [Schema.Types.Mixed] }, { timestamps: true }));
export const Complaint = m('Complaint', new Schema({
  company: ref('Company'), reporter: ref('User'), category: String, details: String, evidenceUrl: String,
  status: { type: String, enum: ['pending', 'verified', 'dismissed'], default: 'pending' } }, { timestamps: true }));
