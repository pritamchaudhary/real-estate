import mongoose from 'mongoose';
import Inquiry from '../models/inquiry.model.js';
import Listing from '../models/listing.model.js';
import User from '../models/user.model.js';
import { errorHandler } from '../utils/error.js';

export const createInquiry = async (req, res, next) => {
  try {
    const listingId = req.body.listingId;
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    if (!mongoose.isValidObjectId(listingId) || message.length < 20 || message.length > 2000)
      return next(errorHandler(400, 'Enter a message between 20 and 2000 characters.'));
    const listing = await Listing.findById(listingId).select('userRef status isDemo');
    if (!listing) return next(errorHandler(404, 'Listing not found.'));
    if (listing.isDemo) return next(errorHandler(409, 'This is a demo listing and cannot receive inquiries.'));
    if (listing.status === 'closed') return next(errorHandler(409, 'This property is no longer available.'));
    if (listing.userRef === req.user.id) return next(errorHandler(400, 'You cannot inquire about your own listing.'));
    const buyer = await User.findById(req.user.id).select('_id');
    if (!buyer) return next(errorHandler(401, 'Sign in again to send an inquiry.'));
    const recent = await Inquiry.exists({ buyerRef: buyer._id, listingRef: listing._id, createdAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) } });
    if (recent) return next(errorHandler(429, 'You recently sent an inquiry about this property. Please wait a few minutes.'));
    const inquiry = await Inquiry.create({ listingRef: listing._id, ownerRef: listing.userRef, buyerRef: buyer._id, message });
    return res.status(201).json({ _id: inquiry._id, message: 'Your inquiry was sent to the listing owner.' });
  } catch (error) { next(error); }
};

export const getReceivedInquiries = async (req, res, next) => {
  try {
    const inquiries = await Inquiry.find({ ownerRef: req.user.id })
      .sort({ createdAt: -1 }).limit(100)
      .populate('listingRef', 'name status type')
      .populate('buyerRef', 'username email')
      .lean();
    return res.status(200).json(inquiries);
  } catch (error) { next(error); }
};

export const updateInquiry = async (req, res, next) => {
  try {
    if (!['new', 'addressed'].includes(req.body.status)) return next(errorHandler(400, 'Choose a valid inquiry status.'));
    const inquiry = await Inquiry.findOneAndUpdate(
      { _id: req.params.id, ownerRef: req.user.id },
      { $set: { status: req.body.status } },
      { returnDocument: 'after', runValidators: true }
    );
    if (!inquiry) return next(errorHandler(404, 'Inquiry not found.'));
    return res.status(200).json({ _id: inquiry._id, status: inquiry.status });
  } catch (error) { next(error); }
};
