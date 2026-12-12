import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import Listing from '../api/models/listing.model.js';

dotenv.config();

const { MONGO, CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
if (!MONGO || !cloudName || !apiKey || !apiSecret) {
  throw new Error('MONGO and all three CLOUDINARY_* variables must be set in the root .env file.');
}

const manifestPath = new URL('../assets/representative/cloudinary.json', import.meta.url);
const assets = {
  villa: new URL('../assets/representative/villa.png', import.meta.url),
  apartment: new URL('../assets/representative/apartment.png', import.meta.url),
  house: new URL('../assets/representative/house.png', import.meta.url),
};
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

async function uploadIllustration(name, fileUrl) {
  const form = new FormData();
  form.append('file', new Blob([await readFile(fileUrl)], { type: 'image/png' }), `${name}.png`);
  form.append('folder', 'real-estate');
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}` },
    body: form,
    signal: AbortSignal.timeout(45000),
  });
  const result = await response.json();
  if (!response.ok || result.asset_folder !== 'real-estate' || !result.secure_url) {
    throw new Error(`Cloudinary upload failed for ${name}: ${result.error?.message || response.status}`);
  }
  return result.secure_url;
}

for (const [name, fileUrl] of Object.entries(assets)) {
  if (manifest[name]) continue;
  manifest[name] = await uploadIllustration(name, fileUrl);
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Uploaded ${name} to Cloudinary real-estate folder.`);
}

for (const [name, url] of Object.entries(manifest)) {
  const response = await fetch(url, { method: 'HEAD' });
  if (!response.ok) throw new Error(`Cloudinary image ${name} is not reachable (HTTP ${response.status}).`);
}

await mongoose.connect(MONGO);
try {
  const listings = await Listing.find({ imageUrls: /^https:\/\/firebasestorage\.googleapis\.com\// }).select('_id name bedrooms type imageUrls').lean();
  const affected = listings.filter((listing) => listing.imageUrls.length && listing.imageUrls.every((url) => url.startsWith('https://firebasestorage.googleapis.com/')));
  await mkdir(new URL('../.local/', import.meta.url), { recursive: true });
  const backupPath = new URL(`../.local/firebase-listing-urls-${Date.now()}.json`, import.meta.url);
  await writeFile(backupPath, JSON.stringify(affected.map(({ _id, name, imageUrls }) => ({ _id, name, imageUrls })), null, 2));
  console.log(`Backed up ${affected.length} listing URL sets to ${backupPath.pathname}.`);

  let changed = 0;
  for (const listing of affected) {
    const image = listing.bedrooms >= 4 ? (listing.type === 'sale' ? manifest.villa : manifest.house) : manifest.apartment;
    const result = await Listing.updateOne(
      { _id: listing._id, imageUrls: listing.imageUrls },
      { $set: { imageUrls: [image], isIllustrative: true } }
    );
    if (result.modifiedCount === 1) changed++;
  }
  console.log(`Updated ${changed} of ${affected.length} listings with labeled illustrative images.`);
  if (changed !== affected.length) process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
