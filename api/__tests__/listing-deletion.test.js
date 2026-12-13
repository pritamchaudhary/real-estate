import test from 'node:test';
import assert from 'node:assert/strict';
import Listing from '../models/listing.model.js';
import Inquiry from '../models/inquiry.model.js';
import User from '../models/user.model.js';
import AiUsage from '../models/aiUsage.model.js';
import { deleteListing } from '../controllers/listing.controller.js';
import { deleteUser } from '../controllers/user.controller.js';

const listingId = '000000000000000000000001';

test('deleting a listing removes it from saved homes', async (t) => {
  t.mock.method(Listing, 'findById', async () => ({ _id: listingId, userRef: 'owner-id' }));
  t.mock.method(Listing, 'findByIdAndDelete', async () => {});
  t.mock.method(Inquiry, 'deleteMany', async () => {});
  let cleanup;
  t.mock.method(User, 'updateMany', async (filter, change) => { cleanup = { filter, change }; });
  let status;
  await deleteListing({ params: { id: listingId }, user: { id: 'owner-id' } },
    { status(code) { status = code; return this; }, json() {} }, (error) => { throw error; });
  assert.equal(status, 200);
  assert.deepEqual(cleanup, {
    filter: { savedListingIds: listingId },
    change: { $pull: { savedListingIds: listingId } },
  });
});

test('deleting an account removes its listings from other accounts saved homes', async (t) => {
  t.mock.method(Listing, 'find', () => ({ select: () => ({ lean: async () => [{ _id: listingId }] }) }));
  t.mock.method(Listing, 'deleteMany', async () => {});
  t.mock.method(Inquiry, 'deleteMany', async () => {});
  t.mock.method(AiUsage, 'deleteMany', async () => {});
  t.mock.method(User, 'findByIdAndDelete', async () => {});
  let cleanup;
  t.mock.method(User, 'updateMany', async (filter, change) => { cleanup = { filter, change }; });
  const response = { clearCookie() { return this; }, status() { return this; }, json() {} };
  await deleteUser({ params: { id: 'owner-id' }, user: { id: 'owner-id' } }, response, (error) => { throw error; });
  assert.deepEqual(cleanup, {
    filter: { savedListingIds: { $in: [listingId] } },
    change: { $pull: { savedListingIds: { $in: [listingId] } } },
  });
});
