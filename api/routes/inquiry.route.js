import express from 'express';
import { verifyToken } from '../utils/verifyUser.js';
import { createInquiry, getReceivedInquiries, updateInquiry } from '../controllers/inquiry.controller.js';

const router = express.Router();
router.post('/', verifyToken, createInquiry);
router.get('/received', verifyToken, getReceivedInquiries);
router.patch('/:id', verifyToken, updateInquiry);
export default router;
