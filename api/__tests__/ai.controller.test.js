import test from 'node:test';
import assert from 'node:assert/strict';
import AiUsage from '../models/aiUsage.model.js';
import Listing from '../models/listing.model.js';
import { aiStatus, draftDescription, matchHomes } from '../controllers/ai.controller.js';

const facts = {
  name: 'Sunlit garden apartment',
  description: 'Bright rooms, two bedrooms, and a furnished living space near the garden.',
  address: '45 Garden Lane, Noida',
  bedrooms: 2,
  bathrooms: 1,
  type: 'rent',
  furnished: true,
  parking: false,
};
const draft = 'A furnished two-bedroom apartment with bright rooms and a comfortable living space near the garden. The home is located at 45 Garden Lane, Noida and includes one bathroom.';
const envNames = ['AI_PROVIDER', 'AI_MODEL', 'NVIDIA_API_KEY', 'ANTHROPIC_API_KEY'];

function configure(t, values) {
  const previous = Object.fromEntries(envNames.map((name) => [name, process.env[name]]));
  for (const name of envNames) delete process.env[name];
  Object.assign(process.env, values);
  t.after(() => { for (const name of envNames) { if (previous[name] === undefined) delete process.env[name]; else process.env[name] = previous[name]; } });
}

function responseRecorder() {
  let result;
  return { res: { json(value) { result = value; return value; } }, read: () => result };
}

test('AI assistant stays disabled without a server key', (t) => {
  configure(t, {});
  const { res, read } = responseRecorder();
  aiStatus({}, res);
  assert.deepEqual(read(), { enabled: false });
});

for (const provider of ['nvidia', 'anthropic']) {
  test(`${provider} draft uses server credentials and returns reviewable text`, async (t) => {
    configure(t, { AI_PROVIDER: provider, AI_MODEL: 'test-model', [provider === 'nvidia' ? 'NVIDIA_API_KEY' : 'ANTHROPIC_API_KEY']: 'test-key' });
    t.mock.method(AiUsage, 'init', async () => {});
    t.mock.method(AiUsage, 'findOneAndUpdate', async () => ({ count: 1 }));
    let request;
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => provider === 'nvidia' ? { choices: [{ message: { content: draft } }] } : { content: [{ type: 'text', text: draft }] } };
    });
    const { res, read } = responseRecorder();
    await draftDescription({ user: { id: 'owner-id' }, body: facts }, res, (error) => { throw error; });
    assert.deepEqual(read(), { draft });
    assert.equal(request.options.headers[provider === 'nvidia' ? 'Authorization' : 'x-api-key'], provider === 'nvidia' ? 'Bearer test-key' : 'test-key');
    assert.equal(JSON.parse(request.options.body).model, 'test-model');
    assert.match(request.options.body, /Sunlit garden apartment/);
  });
}

test('AI provider failures refund the daily draft allowance', async (t) => {
  configure(t, { AI_PROVIDER: 'nvidia', AI_MODEL: 'test-model', NVIDIA_API_KEY: 'test-key' });
  t.mock.method(console, 'error', () => {});
  t.mock.method(AiUsage, 'init', async () => {});
  t.mock.method(AiUsage, 'findOneAndUpdate', async () => ({ count: 1 }));
  let refunded = false;
  t.mock.method(AiUsage, 'updateOne', async () => { refunded = true; });
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 503 }));
  const { res } = responseRecorder();
  let error;
  await draftDescription({ user: { id: 'owner-id' }, body: facts }, res, (cause) => { error = cause; });
  assert.equal(error.statusCode, 502);
  assert.equal(refunded, true);
});

test('AI draft allowance blocks a fourth request before calling the provider', async (t) => {
  configure(t, { AI_PROVIDER: 'nvidia', AI_MODEL: 'test-model', NVIDIA_API_KEY: 'test-key' });
  t.mock.method(AiUsage, 'init', async () => {});
  t.mock.method(AiUsage, 'findOneAndUpdate', async () => null);
  t.mock.method(AiUsage, 'create', async () => { throw Object.assign(new Error('duplicate'), { code: 11000 }); });
  let called = false;
  t.mock.method(globalThis, 'fetch', async () => { called = true; throw new Error('Provider should not be called'); });
  const { res } = responseRecorder();
  let error;
  await draftDescription({ user: { id: 'owner-id' }, body: facts }, res, (cause) => { error = cause; });
  assert.equal(error.statusCode, 429);
  assert.equal(called, false);
});

test('AI home matching returns only IDs from current listings in model order', async (t) => {
  configure(t, { AI_PROVIDER: 'nvidia', AI_MODEL: 'nvidia/nemotron-3.5-lightning-30b-a3b', NVIDIA_API_KEY: 'test-key' });
  const listings = [
    { _id: '000000000000000000000001', name: 'Garden apartment', address: 'Noida', type: 'rent', bedrooms: 2, bathrooms: 1, regularPrice: 20000, currency: 'INR', description: 'Furnished home', userRef: 'private-owner' },
    { _id: '000000000000000000000002', name: 'City apartment', address: 'Gurgaon', type: 'rent', bedrooms: 3, bathrooms: 2, regularPrice: 30000, currency: 'INR', description: 'Near shops', userRef: 'private-owner' },
  ];
  const chain = { sort() { return this; }, limit() { return this; }, select() { return this; }, lean: async () => listings };
  t.mock.method(Listing, 'find', () => chain);
  t.mock.method(AiUsage, 'init', async () => {});
  t.mock.method(AiUsage, 'findOneAndUpdate', async () => ({ count: 1 }));
  let body;
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    body = JSON.parse(options.body);
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"ids":["000000000000000000000002","000000000000000000000001","invented-id"]}' } }] }) };
  });
  const { res, read } = responseRecorder();
  await matchHomes({ user: { id: 'buyer-id' }, body: { query: 'A three-bedroom rental in Gurgaon' } }, res, (error) => { throw error; });
  assert.deepEqual(read().listings.map((listing) => listing.name), ['City apartment', 'Garden apartment']);
  assert.equal(read().considered, 2);
  assert.equal(body.reasoning_budget, 0);
  assert.equal(body.stream, false);
  assert.doesNotMatch(body.messages[1].content, /private-owner/);
});
