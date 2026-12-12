import express from "express";
import { google, signOut, signin, signup, session } from "../controllers/auth.controller.js";
import { verifyToken } from '../utils/verifyUser.js';

const router = express.Router();

router.post('/signup', signup);
router.post('/signin', signin);
router.post('/google', google);
router.get('/signout', signOut);
router.get('/session', verifyToken, session);

export default router;
