import express from 'express';
import multer from 'multer';
import { verifyToken } from '../utils/verifyUser.js';

const router = express.Router();
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    callback(null, allowedTypes.has(file.mimetype));
  },
});

router.post('/image', verifyToken, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Choose a JPG, PNG, WebP, AVIF, or GIF image under 2 MB.' });
    }

    const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
    if (!cloudName || !apiKey || !apiSecret) {
      return res.status(503).json({ success: false, message: 'Image uploads are not configured yet.' });
    }

    const form = new FormData();
    form.append('file', new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname);
    form.append('folder', 'pritam-estate');

    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}` },
      body: form,
      signal: AbortSignal.timeout(30000),
    });
    const result = await response.json();
    if (!response.ok || !result.secure_url) {
      console.error('Cloudinary image upload failed:', response.status, result.error?.message);
      return res.status(502).json({ success: false, message: 'Image upload failed. Please try again.' });
    }

    return res.status(201).json({ url: result.secure_url });
  } catch (error) {
    next(error);
  }
});

export default router;
