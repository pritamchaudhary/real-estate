import AiUsage from '../models/aiUsage.model.js';
import Listing from '../models/listing.model.js';
import { errorHandler } from '../utils/error.js';

const providerConfig = () => {
  const provider = process.env.AI_PROVIDER;
  const model = process.env.AI_MODEL;
  const key = provider === 'anthropic' ? process.env.ANTHROPIC_API_KEY : provider === 'nvidia' ? process.env.NVIDIA_API_KEY : null;
  return provider && model && key ? { provider, model, key } : null;
};

export const aiStatus = (_req, res) => res.json({ enabled: Boolean(providerConfig()) });

const reserveDraft = async (userId, day) => {
  await AiUsage.init();
  const criteria = { userRef: userId, day, count: { $lt: 3 } };
  const update = { $inc: { count: 1 } };
  let reserved = await AiUsage.findOneAndUpdate(criteria, update, { returnDocument: 'after' });
  if (reserved) return true;
  try { await AiUsage.create({ userRef: userId, day, count: 1 }); return true; }
  catch (error) {
    if (error.code !== 11000) throw error;
    reserved = await AiUsage.findOneAndUpdate(criteria, update, { returnDocument: 'after' });
    return Boolean(reserved);
  }
};

const requestModel = async (config, instruction, prompt, maxTokens) => {
  const anthropic = config.provider === 'anthropic';
  const response = await fetch(anthropic ? 'https://api.anthropic.com/v1/messages' : 'https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: anthropic
      ? { 'Content-Type': 'application/json', 'x-api-key': config.key, 'anthropic-version': '2026-10-21' }
      : { 'Content-Type': 'application/json', Authorization: `Bearer ${config.key}` },
    body: JSON.stringify(anthropic
      ? { model: config.model, max_tokens: maxTokens, system: instruction, messages: [{ role: 'user', content: prompt }] }
      : { model: config.model, max_tokens: maxTokens, temperature: 0.4, stream: false, ...(config.model === 'nvidia/nemotron-3.5-lightning-30b-a3b' ? { reasoning_budget: 0 } : {}), messages: [{ role: 'system', content: instruction }, { role: 'user', content: prompt }] }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    console.error('AI provider request failed:', config.provider, response.status);
    throw errorHandler(502, 'The AI assistant is unavailable. Please try again later.');
  }
  const result = await response.json();
  const output = anthropic
    ? result.content?.filter((part) => part.type === 'text').map((part) => part.text).join('\n')
    : result.choices?.[0]?.message?.content;
  if (typeof output !== 'string' || !output.trim() || output.length > 4000)
    throw errorHandler(502, 'The assistant could not create a usable response. Please try again.');
  return output.trim();
};

const requestDraft = async (config, facts) => {
  const instruction = 'You are a careful real estate copy editor. Rewrite the owner-provided notes into an inviting, factual property description of 70 to 120 words. Use only the supplied facts. Do not invent amenities, dimensions, views, travel times, schools, neighborhood claims, legal claims, or guarantees. Keep the address as provided. Output only the finished description, without a title or markdown.';
  const draft = await requestModel(config, instruction, JSON.stringify(facts), 400);
  if (draft.length < 40 || draft.length > 2000) throw errorHandler(502, 'The assistant could not create a usable draft. Please try again.');
  return draft;
};

export const draftDescription = async (req, res, next) => {
  try {
    const config = providerConfig();
    if (!config) return next(errorHandler(503, 'The description assistant is not configured yet.'));
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const address = typeof req.body.address === 'string' ? req.body.address.trim() : '';
    const bedrooms = Number(req.body.bedrooms);
    const bathrooms = Number(req.body.bathrooms);
    if (name.length < 6 || name.length > 100 || description.length < 20 || description.length > 2000 || address.length < 3 || address.length > 200 || !Number.isInteger(bedrooms) || bedrooms < 1 || bedrooms > 20 || !Number.isInteger(bathrooms) || bathrooms < 1 || bathrooms > 20 || !['sale', 'rent'].includes(req.body.type))
      return next(errorHandler(400, 'Add a title, address, at least 20 characters of notes, and valid room counts first.'));
    const day = new Date().toISOString().slice(0, 10);
    if (!await reserveDraft(req.user.id, day)) return next(errorHandler(429, 'You have used today\'s three AI requests. Please try again tomorrow.'));
    let draft;
    try { draft = await requestDraft(config, { name, description, address, bedrooms, bathrooms, type: req.body.type, furnished: req.body.furnished === true, parking: req.body.parking === true }); }
    catch (error) { await AiUsage.updateOne({ userRef: req.user.id, day }, { $inc: { count: -1 } }); throw error; }
    return res.json({ draft });
  } catch (error) { next(error); }
};

export const matchHomes = async (req, res, next) => {
  try {
    const config = providerConfig();
    if (!config) return next(errorHandler(503, 'AI home matching is not configured yet.'));
    const query = typeof req.body.query === 'string' ? req.body.query.trim() : '';
    if (query.length < 10 || query.length > 500) return next(errorHandler(400, 'Describe your ideal home in 10 to 500 characters.'));
    const listings = await Listing.find({ status: { $ne: 'closed' } })
      .sort({ createdAt: -1 }).limit(40)
      .select('_id name description address type bedrooms bathrooms regularPrice discountPrice offer furnished parking currency status imageUrls isIllustrative')
      .lean();
    if (!listings.length) return res.json({ listings: [], considered: 0 });
    const candidates = listings.map((listing) => ({
      id: String(listing._id), name: listing.name, address: listing.address, type: listing.type,
      bedrooms: listing.bedrooms, bathrooms: listing.bathrooms, furnished: listing.furnished,
      parking: listing.parking, status: listing.status || 'available',
      currency: listing.currency || 'USD',
      price: listing.offer && Number(listing.discountPrice) > 0 ? listing.discountPrice : listing.regularPrice,
      description: String(listing.description || '').slice(0, 200),
    }));
    const day = new Date().toISOString().slice(0, 10);
    if (!await reserveDraft(req.user.id, day)) return next(errorHandler(429, 'You have used today\'s three AI requests. Please try again tomorrow.'));
    const instruction = 'You are a real estate search assistant. Choose up to six IDs from the provided candidate listings that best fit the buyer request. Use only the supplied listing facts. Never invent property features or locations. Do not convert currencies; compare a stated budget only against listings with that same currency. If there are no reasonable matches, return an empty list. Respond with only a JSON object shaped like {"ids":["id1","id2"]}; no markdown or explanation.';
    let output;
    try { output = await requestModel(config, instruction, JSON.stringify({ buyerRequest: query, candidates }), 500); }
    catch (error) { await AiUsage.updateOne({ userRef: req.user.id, day }, { $inc: { count: -1 } }); throw error; }
    let ids;
    try { ids = JSON.parse(output.replace(/^```(?:json)?\s*|\s*```$/g, '')).ids; }
    catch { ids = null; }
    if (!Array.isArray(ids)) {
      await AiUsage.updateOne({ userRef: req.user.id, day }, { $inc: { count: -1 } });
      return next(errorHandler(502, 'The assistant could not match homes. Please try again.'));
    }
    const byId = new Map(listings.map((listing) => [String(listing._id), listing]));
    const selected = [...new Set(ids)].slice(0, 6).map((id) => byId.get(id)).filter(Boolean);
    return res.json({ listings: selected, considered: listings.length });
  } catch (error) { next(error); }
};
