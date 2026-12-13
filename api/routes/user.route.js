import express from "express";
import {
  deleteUser,
  test,
  updateUser,
  getUserListings,
  getMyListings,
  importSavedListings,
  updateSavedListing,
} from "../controllers/user.controller.js";
import { verifyToken } from "../utils/verifyUser.js";

const router = express.Router();

router.get("/test", test);
router.post("/update/:id", verifyToken, updateUser);
router.delete("/delete/:id", verifyToken, deleteUser);
router.get("/listings/:id", verifyToken, getUserListings);
router.get('/my-listings', verifyToken, getMyListings);
router.post('/saved/import', verifyToken, importSavedListings);
router.put('/saved/:id', verifyToken, updateSavedListing);

export default router;
