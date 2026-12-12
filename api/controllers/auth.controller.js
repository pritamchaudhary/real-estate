import User from "../models/user.model.js";
import bcryptjs from "bcryptjs";
import { errorHandler } from "../utils/error.js";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

if (!getApps().length) initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || "real-estate-ccd60" });
const cookieOptions = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" };
const signToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

export const signup = async (req, res, next) => {
  const { username, email, password } = req.body;
  if (typeof username !== 'string' || typeof email !== 'string' || typeof password !== 'string' || username.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email.trim()) || password.length < 8)
    return next(errorHandler(400, "Enter a username, email, and password of at least 8 characters."));
  const hashedPassword = bcryptjs.hashSync(password, 10);
  const newUser = new User({ username: username.trim(), email: email.trim().toLowerCase(), password: hashedPassword });
  try {
    await newUser.save();
    res.status(201).json("User created successfully!");
  } catch (error) {
    next(error);
  }
};

export const signin = async (req, res, next) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) return next(errorHandler(400, "Email and password are required."));
  try {
    const validUser = await User.findOne({ email: email.trim().toLowerCase() });
    if (!validUser) return next(errorHandler(404, "User not found!"));
    const validPassword = bcryptjs.compareSync(password, validUser.password);
    if (!validPassword) return next(errorHandler(401, "Wrong credentials!"));
    const token = signToken(validUser);
    const { password: pass, ...rest } = validUser._doc;
    res
      .cookie("access_token", token, cookieOptions)
      .status(200)
      .json(rest);
  } catch (error) {
    next(error);
  }
};

export const google = async (req, res, next) => {
  try {
    if (!req.body.idToken) return next(errorHandler(400, "Google sign-in token is required."));
    let verified;
    try {
      verified = await getAuth().verifyIdToken(req.body.idToken);
    } catch {
      return next(errorHandler(401, "Google sign-in could not be verified."));
    }
    if (!verified.email || !verified.email_verified) return next(errorHandler(401, "A verified Google email is required."));
    const verifiedEmail = verified.email.toLowerCase();
    const user = await User.findOne({ email: verifiedEmail });
    if (user) {
      const token = signToken(user);
      const { password: pass, ...rest } = user._doc;
      res
        .cookie("access_token", token, cookieOptions)
        .status(200)
        .json(rest);
    } else {
      const generatedPassword = randomBytes(32).toString("hex");
      const hashedPassword = bcryptjs.hashSync(generatedPassword, 10);
      const newUser = new User({
        username:
          (verified.name || verified.email.split("@")[0]).replace(/[^a-zA-Z0-9]/g, "").toLowerCase() +
          Math.random().toString(36).slice(-4),
        email: verifiedEmail,
        password: hashedPassword,
        avatar: verified.picture,
      });
      await newUser.save();
      const token = signToken(newUser);
      const { password: pass, ...rest } = newUser._doc;
      res
        .cookie("access_token", token, cookieOptions)
        .status(200)
        .json(rest);
    }
  } catch (error) {
    next(error);
  }
};

export const signOut = async (req, res, next) => {
  try {
    res.clearCookie("access_token", cookieOptions);
    res.status(200).json("User has been logged out!");
  } catch (error) {
    next(error);
  }
};

export const session = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return next(errorHandler(401, 'Session expired. Please sign in again.'));
    const { password: _password, ...publicUser } = user._doc;
    return res.status(200).json(publicUser);
  } catch (error) { next(error); }
};
