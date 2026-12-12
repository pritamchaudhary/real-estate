import Listing from "../models/listing.model.js";
import { errorHandler } from "../utils/error.js";

export const createListing = async (req, res, next) => {
  try {
    const listing = await Listing.create({ ...req.body, userRef: req.user.id });
    return res.status(201).json(listing);
  } catch (error) {
    next(error);
  }
};

export const deleteListing = async (req, res, next) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) {
    return next(errorHandler(404, "Listing not found!"));
  }
  if (req.user.id !== listing.userRef) {
    return next(errorHandler(401, "You can only delete your own listings!"));
  }

  try {
    await Listing.findByIdAndDelete(req.params.id);
    res.status(200).json("Listing has been deleted!");
  } catch (error) {
    next(error);
  }
};

export const updateListing = async (req, res, next) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) {
    return next(errorHandler(404, "Listing not found!"));
  }
  if (req.user.id !== listing.userRef) {
    return next(errorHandler(401, "You can only update your own listings!"));
  }

  try {
    const updatedListing = await Listing.findByIdAndUpdate(
      req.params.id,
      { $set: {
        name: req.body.name,
        description: req.body.description,
        address: req.body.address,
        regularPrice: req.body.regularPrice,
        discountPrice: req.body.discountPrice,
        bedrooms: req.body.bedrooms,
        bathrooms: req.body.bathrooms,
        furnished: req.body.furnished,
        parking: req.body.parking,
        type: req.body.type,
        offer: req.body.offer,
        imageUrls: req.body.imageUrls,
        isIllustrative: listing.isIllustrative && Array.isArray(req.body.imageUrls) && req.body.imageUrls.some((url) => listing.imageUrls.includes(url)),
      } },
      { new: true, runValidators: true }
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
    let offer = req.query.offer;

    if (offer === undefined || offer === "false") {
      offer = { $in: [false, true] };
    }

    let furnished = req.query.furnished;

    if (furnished === undefined || furnished === "false") {
      furnished = { $in: [false, true] };
    }

    let parking = req.query.parking;

    if (parking === undefined || parking === "false") {
      parking = { $in: [false, true] };
    }

    let type = req.query.type;

    if (type === undefined || type === "all") {
      type = { $in: ["sale", "rent"] };
    }

    const searchTerm = String(req.query.searchTerm || "").slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const sort = ["createdAt", "regularPrice"].includes(req.query.sort) ? req.query.sort : "createdAt";
    const order = req.query.order === "asc" ? 1 : -1;
    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);
    const priceFilter = {};
    if (req.query.minPrice !== undefined && Number.isFinite(minPrice) && minPrice >= 0) priceFilter.$gte = minPrice;
    if (req.query.maxPrice !== undefined && Number.isFinite(maxPrice) && maxPrice >= 0) priceFilter.$lte = maxPrice;

    const filter = {
      $or: [
        { name: { $regex: searchTerm, $options: "i" } },
        { address: { $regex: searchTerm, $options: "i" } },
      ],
      offer,
      furnished,
      parking,
      type,
    };
    if (Object.keys(priceFilter).length) filter.regularPrice = priceFilter;
    const listings = await Listing.find(filter)
      .sort({
        [sort]: order,
      })
      .limit(limit)
      .skip(startIndex);

    return res.status(200).json(listings);
  } catch (error) {
    next(error);
  }
};
