import 'dotenv/config';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import Listing from '../api/models/listing.model.js';
import Inquiry from '../api/models/inquiry.model.js';
import User from '../api/models/user.model.js';

const args = process.argv.slice(2);
const accountIndex = args.indexOf('--account');
const account = accountIndex >= 0 ? args[accountIndex + 1]?.trim().toLowerCase() : null;
const apply = args.includes('--apply');
if (!account || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account)) {
  throw new Error('Pass the target email with --account email@example.com.');
}
if (!process.env.MONGO) throw new Error('Set MONGO in the root .env file.');

const root = path.resolve(import.meta.dirname, '..');
const readJson = async (name) => JSON.parse(await readFile(path.join(root, 'assets/demo', name), 'utf8'));
const [specs, images, oldIds] = await Promise.all([
  readJson('listings.json'), readJson('cloudinary.json'), readJson('replaced-listing-ids.json'),
]);
if (specs.length !== 15 || new Set(specs.map((item) => item.name)).size !== 15)
  throw new Error('Expected exactly 15 uniquely named demo listings.');
if (oldIds.length !== 13 || oldIds.some((id) => !mongoose.isValidObjectId(id)))
  throw new Error('Expected 13 valid old listing IDs.');
for (const item of specs) {
  if (!item.name || !item.description.startsWith('Demo example.') || !item.address ||
      !['sale', 'rent'].includes(item.type) || !Number.isFinite(item.regularPrice) ||
      item.regularPrice <= 0 || !Number.isInteger(item.bedrooms) || !Number.isInteger(item.bathrooms) ||
      typeof item.furnished !== 'boolean' || typeof item.parking !== 'boolean' ||
      !/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/v\d+\/real-estate\/.+\.webp$/.test(images[item.imageKey] || '')) {
    throw new Error(`Invalid demo listing or Cloudinary image: ${item.name}`);
  }
}

await mongoose.connect(process.env.MONGO);
try {
  const owner = await User.findOne({ email: account }).select('_id username').lean();
  if (!owner) throw new Error(`Account not found: ${account}`);
  const oldListings = await Listing.find({ _id: { $in: oldIds } }).lean();
  const existingDemos = await Listing.find({ userRef: String(owner._id), isDemo: true }).select('_id name').lean();
  const unexpectedDemos = existingDemos.filter((item) => !specs.some((spec) => spec.name === item.name));
  if (unexpectedDemos.length) throw new Error('Account already has unrelated demo listings; review before applying.');
  if (oldListings.length !== 13 && oldListings.length !== 0)
    throw new Error(`Expected all 13 old listings or none, found ${oldListings.length}. Review before applying.`);
  if (oldListings.length === 0 && existingDemos.length !== 15)
    throw new Error('Old listings are gone but the demo set is incomplete. Review before applying.');

  console.log(JSON.stringify({ account, ownerId: String(owner._id), oldListings: oldListings.length,
    existingDemos: existingDemos.length, newDemos: 15 - existingDemos.length, apply }, null, 2));
  if (!apply) {
    console.log('Dry run only. Pass --apply to replace the 13 listed IDs.');
  } else if (oldListings.length === 0 && existingDemos.length === 15) {
    console.log('Already complete; no changes made.');
  } else {
    const inquiries = await Inquiry.find({ listingRef: { $in: oldIds } }).lean();
    const savedUsers = await User.find({ savedListingIds: { $in: oldIds } })
      .select('_id savedListingIds').lean();
    const backupDir = path.join(root, '.local');
    await mkdir(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, `demo-replacement-${new Date().toISOString().replaceAll(':', '-')}.json`);
    await writeFile(backupPath, JSON.stringify({ oldListings, inquiries, savedUsers }, null, 2));
    console.log(`Backed up existing records to ${backupPath}`);

    for (const item of specs) {
      const { imageKey, ...fields } = item;
      await Listing.updateOne(
        { userRef: String(owner._id), isDemo: true, name: item.name },
        { $setOnInsert: { ...fields, currency: 'INR', discountPrice: 0, offer: false,
          imageUrls: [images[imageKey]], isIllustrative: true, isDemo: true,
          status: 'available', floorPlanUrl: '', userRef: String(owner._id) } },
        { upsert: true, runValidators: true },
      );
    }
    const demoCount = await Listing.countDocuments({ userRef: String(owner._id), isDemo: true });
    if (demoCount !== 15) throw new Error(`Expected 15 demos after insertion; found ${demoCount}. Old listings were kept.`);

    const removed = await Listing.deleteMany({ _id: { $in: oldIds } });
    await Inquiry.deleteMany({ listingRef: { $in: oldIds } });
    await User.updateMany({ savedListingIds: { $in: oldIds } },
      { $pull: { savedListingIds: { $in: oldIds } } });
    console.log(`Created or verified ${demoCount} demo listings; removed ${removed.deletedCount} old listings.`);
  }
} finally {
  await mongoose.disconnect();
}
