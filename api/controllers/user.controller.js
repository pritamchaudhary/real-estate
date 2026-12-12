import Listing from "../models/listing.model.js";
import User from "../models/user.model.js";
import { errorHandler } from "../utils/error.js";
import bcryptjs from "bcryptjs";

export const test = (req, res) => {
  res.json({
    message: "Api route is working ",
  });
};

export const updateUser = async (req, res, next) => {
  if (req.user.id !== req.params.id)
    return next(errorHandler(401, "You can only update your own account!"));
  try {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    if (username.length < 2 || !/^\S+@\S+\.\S+$/.test(email))
      return next(errorHandler(400, 'Enter a valid name and email address.'));
    if (req.body.password && (typeof req.body.password !== 'string' || req.body.password.length < 8))
      return next(errorHandler(400, 'Password must be at least 8 characters.'));
    const updates = { username, email };
    if (req.body.password) updates.password = bcryptjs.hashSync(req.body.password, 10);
    if (req.body.avatar) updates.avatar = req.body.avatar;
    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!updatedUser) return next(errorHandler(404, 'Account not found.'));
    const { password: _password, ...rest } = updatedUser._doc;
    res.status(200).json(rest);
  } catch (error) {
    next(error);
  }
};

export const deleteUser = async (req, res, next) => {
  if (req.user.id !== req.params.id)
    return next(errorHandler(401, "You can only delete your own account!"));
  try {
    await Listing.deleteMany({ userRef: req.params.id });
    await User.findByIdAndDelete(req.params.id);
    res.clearCookie("access_token");
    res.status(200).json("User has been deleted!");
  } catch (error) {
    next(error);
  }
};

export const getUserListings = async (req, res, next) => {
  if (req.user.id !== req.params.id) {
    return next(errorHandler(401, "You can only view your own listings!"));
  }
  return getMyListings(req, res, next);
};

export const getMyListings = async (req, res, next) => {
  try {
    const listings = await Listing.find({ userRef: req.user.id }).sort({ createdAt: -1 });
    return res.status(200).json(listings);
  } catch (error) {
    next(error);
  }
};

export const getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) return next(errorHandler(404, "User not found!"));

    const { password: pass, ...rest } = user._doc;

    res.status(200).json(rest);
  } catch (error) {
    next(error);
  }
};
