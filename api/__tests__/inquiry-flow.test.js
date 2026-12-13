import test from 'node:test';
import assert from 'node:assert/strict';
import Listing from '../models/listing.model.js';
import Inquiry from '../models/inquiry.model.js';
import User from '../models/user.model.js';
import { createInquiry } from '../controllers/inquiry.controller.js';

test('a signed-in buyer can inquire about an available listing', async (t) => {
  const listingId = '000000000000000000000001';
  const buyerId = '000000000000000000000002';
  const ownerId = '000000000000000000000003';
  const message = 'I would like to arrange a viewing of this property.';
  t.mock.method(Listing, 'findById', () => ({
    select: async () => ({ _id: listingId, userRef: ownerId, status: 'available' }),
  }));
  t.mock.method(User, 'findById', () => ({ select: async () => ({ _id: buyerId }) }));
  t.mock.method(Inquiry, 'exists', async () => false);
  let saved;
  t.mock.method(Inquiry, 'create', async (details) => { saved = details; return { _id: 'new-inquiry' }; });
  let status;
  await createInquiry(
    { body: { listingId, message }, user: { id: buyerId } },
    { status(code) { status = code; return this; }, json() {} },
    (error) => { throw error; },
  );
  assert.equal(status, 201);
  assert.deepEqual(saved, { listingRef: listingId, ownerRef: ownerId, buyerRef: buyerId, message });
});

test('closed listings continue to reject inquiries', async (t) => {
  t.mock.method(Listing, 'findById', () => ({
    select: async () => ({ _id: '000000000000000000000001', userRef: 'owner', status: 'closed' }),
  }));
  let error;
  await createInquiry(
    { body: { listingId: '000000000000000000000001', message: 'I would like to arrange a viewing.' }, user: { id: 'buyer' } },
    {}, (cause) => { error = cause; },
  );
  assert.equal(error?.statusCode, 409);
});
