import Listing from "../models/listing.model.js";
import { errorHandler } from "../utils/error.js";
import mongoose from 'mongoose';
import Inquiry from '../models/inquiry.model.js';
import User from '../models/user.model.js';

export const getSavedListings = async (req, res, next) => {
  try {
    const ids = String(req.query.ids || '').split(',').filter((id) => mongoose.isValidObjectId(id)).slice(0, 100);
    if (!ids.length) return res.status(200).json([]);
    const listings = await Listing.find({ _id: { $in: ids } }).lean();
    return res.status(200).json(listings);
  } catch (error) { next(error); }
};

const validateListing = (body) => {
  if (!Array.isArray(body.imageUrls) || body.imageUrls.length < 1 || body.imageUrls.length > 6)
    return 'Add between one and six property images.';
  if (!Number.isFinite(Number(body.regularPrice)) || Number(body.regularPrice) <= 0)
    return 'Enter a price greater than zero.';
  if (body.currency !== undefined && !['USD', 'INR', 'GBP', 'EUR'].includes(body.currency))
    return 'Choose a valid currency.';
  if (body.offer && (!Number.isFinite(Number(body.discountPrice)) || Number(body.discountPrice) <= 0 || Number(body.discountPrice) >= Number(body.regularPrice)))
    return 'The offer price must be greater than zero and lower than the regular price.';
  if (body.status !== undefined && !['available', 'pending', 'closed'].includes(body.status))
    return 'Choose a valid availability status.';
  if (body.floorPlanUrl && (typeof body.floorPlanUrl !== 'string' || !/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(body.floorPlanUrl)))
    return 'Upload a valid floor plan image.';
  return null;
};

export const createListing = async (req, res, next) => {
  try {
    const problem = validateListing(req.body);
    if (problem) return next(errorHandler(400, problem));
    const listing = await Listing.create({ ...req.body, isIllustrative: false, isDemo: false, userRef: req.user.id });
    return res.status(201).json(listing);
  } catch (error) {
    next(error);
  }
};

export const deleteListing = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return next(errorHandler(404, 'Listing not found.'));
    if (req.user.id !== listing.userRef) return next(errorHandler(403, 'You can only delete your own listings.'));
    await Listing.findByIdAndDelete(req.params.id);
    await Inquiry.deleteMany({ listingRef: listing._id });
    await User.updateMany({ savedListingIds: listing._id }, { $pull: { savedListingIds: listing._id } });
    res.status(200).json("Listing has been deleted!");
  } catch (error) {
    next(error);
  }
};

export const updateListing = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return next(errorHandler(404, 'Listing not found.'));
    if (req.user.id !== listing.userRef) return next(errorHandler(403, 'You can only edit your own listings.'));
    const problem = validateListing(req.body);
    if (problem) return next(errorHandler(400, problem));
    const updatedListing = await Listing.findByIdAndUpdate(
      req.params.id,
      { $set: {
        name: req.body.name,
        description: req.body.description,
        address: req.body.address,
        regularPrice: req.body.regularPrice,
        currency: req.body.currency || 'USD',
        discountPrice: req.body.discountPrice,
        bedrooms: req.body.bedrooms,
        bathrooms: req.body.bathrooms,
        furnished: req.body.furnished,
        parking: req.body.parking,
        type: req.body.type,
        offer: req.body.offer,
        imageUrls: req.body.imageUrls,
        status: req.body.status || 'available',
        floorPlanUrl: req.body.floorPlanUrl || '',
        isIllustrative: listing.isIllustrative && Array.isArray(req.body.imageUrls) && req.body.imageUrls.some((url) => listing.imageUrls.includes(url)),
      } },
      { returnDocument: 'after', runValidators: true }
    );
    res.status(200).json(updatedListing);
  } catch (error) {
    next(error);
  }
};

export const getListing = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      return next(errorHandler(404, "Listing not found!"));
    }
    res.status(200).json(listing);
  } catch (error) {
    next(error);
  }
};

export const getListings = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 9, 1), 30);
    const startIndex = Math.max(parseInt(req.query.startIndex, 10) || 0, 0);
    const searchTerm = String(req.query.searchTerm || "").slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const sort = ["createdAt", "regularPrice"].includes(req.query.sort) ? req.query.sort : "createdAt";
    const order = req.query.order === "asc" ? 1 : -1;
    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);
    const currency = ['USD', 'INR', 'GBP', 'EUR'].includes(req.query.currency) ? req.query.currency : null;
    if (req.query.currency && !currency) return next(errorHandler(400, 'Choose a valid currency.'));
    const priceFilter = {};
    if (req.query.minPrice !== undefined && Number.isFinite(minPrice) && minPrice >= 0) priceFilter.$gte = minPrice;
    if (req.query.maxPrice !== undefined && Number.isFinite(maxPrice) && maxPrice >= 0) priceFilter.$lte = maxPrice;

    if (priceFilter.$gte !== undefined && priceFilter.$lte !== undefined && priceFilter.$gte > priceFilter.$lte)
      return next(errorHandler(400, 'Maximum price must be higher than minimum price.'));
    if (!currency && (Object.keys(priceFilter).length || sort === 'regularPrice'))
      return next(errorHandler(400, 'Choose a currency before filtering or sorting by price.'));
    const filter = {};
    if (req.query.availability !== 'all') filter.status = { $ne: 'closed' };
    if (searchTerm) filter.$or = [{ name: { $regex: searchTerm, $options: 'i' } }, { address: { $regex: searchTerm, $options: 'i' } }];
    for (const feature of ['offer', 'furnished', 'parking']) if (req.query[feature] === 'true') filter[feature] = true;
    if (['sale', 'rent'].includes(req.query.type)) filter.type = req.query.type;
    if (currency === 'USD') filter.$and = [{ $or: [{ currency: 'USD' }, { currency: { $exists: false } }] }];
    else if (currency) filter.currency = currency;
    const pipeline = [
      { $match: filter },
      { $addFields: { displayPrice: { $cond: [{ $and: ['$offer', { $gt: ['$discountPrice', 0] }] }, '$discountPrice', '$regularPrice'] } } },
      ...(Object.keys(priceFilter).length ? [{ $match: { displayPrice: priceFilter } }] : []),
      { $sort: { [sort === 'regularPrice' ? 'displayPrice' : sort]: order, _id: -1 } },
      { $skip: startIndex },
      { $limit: limit },
      { $project: { displayPrice: 0 } },
    ];
    const listings = await Listing.aggregate(pipeline);

    return res.status(200).json(listings);
  } catch (error) {
    next(error);
  }
};
