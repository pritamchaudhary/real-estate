import test from 'node:test';
import assert from 'node:assert/strict';
import Listing from '../models/listing.model.js';
import { createInquiry } from '../controllers/inquiry.controller.js';
import { createListing } from '../controllers/listing.controller.js';

test('demo listings cannot receive inquiries', async (t) => {
  t.mock.method(Listing, 'findById', () => ({
    select: async () => ({ _id: '000000000000000000000001', userRef: 'owner', status: 'available', isDemo: true }),
  }));
  let error;
  await createInquiry({ body: { listingId: '000000000000000000000001', message: 'I would like to arrange a viewing.' }, user: { id: 'buyer' } },
    {}, (cause) => { error = cause; });
  assert.equal(error?.statusCode, 409);
  assert.match(error.message, /demo listing/i);
});

test('ordinary users cannot mark a new listing as a demo', async (t) => {
  let created;
  t.mock.method(Listing, 'create', async (data) => { created = data; return data; });
  await createListing({ user: { id: 'owner' }, body: {
    name: 'Example', description: 'Example description', address: 'City',
    regularPrice: 100, currency: 'INR', discountPrice: 0, bathrooms: 1, bedrooms: 1,
    furnished: false, parking: false, type: 'rent', offer: false,
    imageUrls: ['https://example.com/image.jpg'], isDemo: true,
  } }, { status() { return this; }, json() {} }, (cause) => { throw cause; });
  assert.equal(created.isDemo, false);
  assert.equal(created.userRef, 'owner');
});
