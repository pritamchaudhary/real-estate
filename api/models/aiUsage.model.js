import mongoose from 'mongoose';

const aiUsageSchema = new mongoose.Schema({
  userRef: { type: String, required: true },
  day: { type: String, required: true },
  count: { type: Number, required: true, min: 0 },
}, { timestamps: true });
aiUsageSchema.index({ userRef: 1, day: 1 }, { unique: true });
aiUsageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export default mongoose.model('AiUsage', aiUsageSchema);
