import express from 'express';
import { verifyToken } from '../utils/verifyUser.js';
import { aiStatus, draftDescription } from '../controllers/ai.controller.js';

const router = express.Router();
router.get('/status', verifyToken, aiStatus);
router.post('/listing-description', verifyToken, draftDescription);
export default router;
