import mongoose from 'mongoose';

const inquirySchema = new mongoose.Schema({
  listingRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
  ownerRef: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  buyerRef: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, required: true, minlength: 20, maxlength: 2000 },
  status: { type: String, enum: ['new', 'addressed'], default: 'new' },
}, { timestamps: true });

inquirySchema.index({ buyerRef: 1, listingRef: 1, createdAt: -1 });

export default mongoose.model('Inquiry', inquirySchema);
