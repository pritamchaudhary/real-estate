import test from 'node:test';
import assert from 'node:assert/strict';
import User from '../models/user.model.js';
import Listing from '../models/listing.model.js';
import { importSavedListings, updateSavedListing } from '../controllers/user.controller.js';

const listingId = '000000000000000000000001';

function responseRecorder() {
  let result;
  return {
    res: { status(code) { this.statusCode = code; return this; }, json(value) { result = value; return this; } },
    read: () => result,
  };
}

test('guest shortlist import adds only existing listings to the signed-in account', async (t) => {
  t.mock.method(Listing, 'find', () => ({ select: () => ({ lean: async () => [{ _id: listingId }] }) }));
  let targetUser;
  let update;
  t.mock.method(User, 'findByIdAndUpdate', async (id, change) => {
    targetUser = id;
    update = change;
    return { savedListingIds: [listingId] };
  });
  const { res, read } = responseRecorder();
  await importSavedListings({ user: { id: 'account-a' }, body: { ids: [listingId] } }, res, (error) => { throw error; });
  assert.equal(targetUser, 'account-a');
  assert.deepEqual(update.$addToSet.savedListingIds.$each, [listingId]);
  assert.deepEqual(read(), [listingId]);
});

test('saving a home updates only the authenticated account', async (t) => {
  t.mock.method(Listing, 'exists', async () => ({ _id: listingId }));
  let targetUser;
  let update;
  t.mock.method(User, 'findByIdAndUpdate', async (id, change) => {
    targetUser = id;
    update = change;
    return { savedListingIds: [listingId] };
  });
  const { res, read } = responseRecorder();
  await updateSavedListing({ user: { id: 'account-b' }, params: { id: listingId }, body: { saved: true } }, res, (error) => { throw error; });
  assert.equal(targetUser, 'account-b');
  assert.deepEqual(update, { $addToSet: { savedListingIds: listingId } });
  assert.deepEqual(read(), { saved: true });
});

test('invalid shortlist IDs are rejected before changing an account', async (t) => {
  let updated = false;
  t.mock.method(User, 'findByIdAndUpdate', async () => { updated = true; });
  const { res } = responseRecorder();
  let error;
  await importSavedListings({ user: { id: 'account-a' }, body: { ids: ['invalid'] } }, res, (cause) => { error = cause; });
  assert.equal(error.statusCode, 400);
  assert.equal(updated, false);
});
