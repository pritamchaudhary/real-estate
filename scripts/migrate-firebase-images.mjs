import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Listing from '../api/models/listing.model.js';
import User from '../api/models/user.model.js';

dotenv.config();

const { MONGO, CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
if (!MONGO || !cloudName || !apiKey || !apiSecret) {
  throw new Error('Set MONGO and all three CLOUDINARY_* variables in .env before running the migration.');
}

const isFirebaseImage = (url) => typeof url === 'string' && url.startsWith('https://firebasestorage.googleapis.com/');
const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;

async function copyImage(url) {
  // Cloudinary fetches the original directly. Firebase must allow downloads during the migration.
  const form = new FormData();
  form.append('file', url);
  form.append('folder', 'pritam-estate/migrated');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}` },
    body: form,
    signal: AbortSignal.timeout(45000),
  });
  const result = await response.json();
  if (!response.ok || !result.secure_url) {
    throw new Error(`Cloudinary rejected image (${response.status}): ${result.error?.message || 'unknown error'}`);
  }
  return result.secure_url;
}

await mongoose.connect(MONGO);
let migrated = 0;
let failed = 0;
try {
  const listings = await Listing.find({ imageUrls: /^https:\/\/firebasestorage\.googleapis\.com\// }).select('_id imageUrls');
  console.log(`Found ${listings.length} listings with Firebase images.`);
  for (const listing of listings) {
    for (const oldUrl of listing.imageUrls.filter(isFirebaseImage)) {
      try {
        const newUrl = await copyImage(oldUrl);
        const update = await Listing.updateOne(
          { _id: listing._id, imageUrls: oldUrl },
          { $set: { 'imageUrls.$': newUrl } }
        );
        if (update.modifiedCount === 1) {
          migrated++;
          console.log(`Migrated image ${migrated} for listing ${listing._id}`);
        }
      } catch (error) {
        failed++;
        console.error(`Failed image on listing ${listing._id}: ${error.message}`);
      }
    }
  }
  const users = await User.find({ avatar: /^https:\/\/firebasestorage\.googleapis\.com\// }).select('_id avatar');
  console.log(`Found ${users.length} profile photos in Firebase.`);
  for (const user of users) {
    try {
      const newUrl = await copyImage(user.avatar);
      const update = await User.updateOne({ _id: user._id, avatar: user.avatar }, { $set: { avatar: newUrl } });
      if (update.modifiedCount === 1) {
        migrated++;
        console.log(`Migrated profile photo for user ${user._id}`);
      }
    } catch (error) {
      failed++;
      console.error(`Failed profile photo for user ${user._id}: ${error.message}`);
    }
  }
} finally {
  await mongoose.disconnect();
}
console.log(`Done: ${migrated} migrated, ${failed} failed. Run again after fixing any failed images.`);
if (failed) process.exitCode = 1;
