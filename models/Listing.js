import mongoose, { Schema } from 'mongoose';
export const Listing = mongoose.models.Listing || mongoose.model('Listing', new Schema({
  key: { type: String, unique: true }, title: String, company: String, location: String,
  mode: { type: String, default: 'On-site' }, stipend: String, duration: String, description: String,
  domain: { type: String, default: 'Tech & Software' }, skills: [String],
  applyUrl: String, website: String, email: String, cin: String, postedAt: Date, source: String,
}, { timestamps: true }));
