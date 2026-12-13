import 'dotenv/config';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import Listing from '../api/models/listing.model.js';
import User from '../api/models/user.model.js';

const args = process.argv.slice(2);
const account = args.includes('--account') ? args[args.indexOf('--account') + 1]?.trim().toLowerCase() : null;
const apply = args.includes('--apply');
if (!account || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account))
  throw new Error('Pass the owner email with --account email@example.com.');
if (!process.env.MONGO) throw new Error('Set MONGO in the root .env file.');

const root = path.resolve(import.meta.dirname, '..');
const listings = JSON.parse(await readFile(path.join(root, 'assets/portfolio/listings.json'), 'utf8'));
const images = JSON.parse(await readFile(path.join(root, 'assets/portfolio/cloudinary.json'), 'utf8'));
if (listings.length !== 15 || new Set(listings.map((item) => item.name)).size !== 15)
  throw new Error('Expected exactly 15 distinct portfolio listings.');

await mongoose.connect(process.env.MONGO);
try {
  const owner = await User.findOne({ email: account }).select('_id').lean();
  if (!owner) throw new Error(`Account not found: ${account}`);
  const ownerId = String(owner._id);
  const records = await Listing.collection.find({ userRef: ownerId, name: { $in: listings.map((item) => item.name) } }).toArray();
  if (records.length !== 15) throw new Error(`Expected 15 matching listings in the account; found ${records.length}.`);

  const changes = [];
  for (const item of listings) {
    const record = records.find((candidate) => candidate.name === item.name);
    if (!record || record.imageUrls?.[0] !== images[item.imageKey] || record.regularPrice !== item.regularPrice || record.currency !== 'INR')
      throw new Error(`Listing differs from portfolio source: ${item.name}. Review before applying.`);
    if (record.description === item.description && record.isDemo === undefined) continue;
    if (!record.description?.startsWith('Demo example.'))
      throw new Error(`Listing description was edited independently: ${item.name}. Review before applying.`);
    changes.push({ id: record._id, name: item.name, description: item.description });
  }

  console.log(JSON.stringify({ account, matched: records.length, toUpdate: changes.length, apply }, null, 2));
  if (!apply || !changes.length) {
    if (!apply) console.log('Dry run only. Pass --apply to update the listings.');
  } else {
    const backupDir = path.join(root, '.local');
    await mkdir(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, `portfolio-activation-${new Date().toISOString().replaceAll(':', '-')}.json`);
    await writeFile(backupPath, JSON.stringify(records, null, 2));
    console.log(`Backup saved to ${backupPath}`);
    for (const change of changes) {
      const result = await Listing.collection.updateOne({ _id: change.id, userRef: ownerId },
        { $set: { description: change.description }, $unset: { isDemo: '' } });
      if (result.matchedCount !== 1) throw new Error(`Could not update ${change.name}.`);
    }
    console.log(`Updated ${changes.length} listings; inquiries are now available.`);
  }
} finally {
  await mongoose.disconnect();
}
