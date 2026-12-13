import express from 'express';
import { verifyToken } from '../utils/verifyUser.js';
import { aiStatus, aiUsage, draftDescription, matchHomes } from '../controllers/ai.controller.js';

const router = express.Router();
router.get('/status', aiStatus);
router.get('/usage', verifyToken, aiUsage);
router.post('/listing-description', verifyToken, draftDescription);
router.post('/match', verifyToken, matchHomes);
export default router;
