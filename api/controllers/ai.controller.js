import AiUsage from '../models/aiUsage.model.js';
import Listing from '../models/listing.model.js';
import { errorHandler } from '../utils/error.js';

const providerConfig = () => {
  const provider = process.env.AI_PROVIDER;
  const model = process.env.AI_MODEL;
  const key = provider === 'anthropic' ? process.env.ANTHROPIC_API_KEY : provider === 'nvidia' ? process.env.NVIDIA_API_KEY : null;
  return provider && model && key ? { provider, model, key } : null;
};

const dailyLimit = () => {
  const configured = Number.parseInt(process.env.AI_DAILY_LIMIT || '10', 10);
  return Number.isFinite(configured) ? Math.max(1, Math.min(50, configured)) : 10;
};
const today = () => new Date().toISOString().slice(0, 10);
const resetsAt = () => new Date(Date.parse(`${today()}T00:00:00.000Z`) + 86400000).toISOString();

export const aiStatus = (_req, res) => res.json({ enabled: Boolean(providerConfig()), dailyLimit: dailyLimit() });

export const aiUsage = async (req, res, next) => {
  try {
    const usage = await AiUsage.findOne({ userRef: req.user.id, day: today() }).lean();
    return res.json({ remaining: Math.max(0, dailyLimit() - (usage?.count || 0)), dailyLimit: dailyLimit(), resetsAt: resetsAt() });
  } catch (error) { next(error); }
};

const reserveDraft = async (userId, day) => {
  await AiUsage.init();
  const criteria = { userRef: userId, day, count: { $lt: dailyLimit() } };
  const update = { $inc: { count: 1 } };
  let reserved = await AiUsage.findOneAndUpdate(criteria, update, { returnDocument: 'after' });
  if (reserved) return reserved.count;
  try { await AiUsage.create({ userRef: userId, day, count: 1 }); return 1; }
  catch (error) {
    if (error.code !== 11000) throw error;
    reserved = await AiUsage.findOneAndUpdate(criteria, update, { returnDocument: 'after' });
    return reserved?.count || null;
  }
};

const hasHomeSearchIntent = (query) => {
  const housing = /\b(?:home|house|apartment|flat|condo|villa|studio|loft|property|properties|real estate|rent|rental|lease|buy|purchase|bedrooms?|beds?|bhk|plot|land|townhouse|bungalow|penthouse|duplex)\b/i.test(query);
  const detail = /\b(?:apartment|flat|condo|villa|studio|loft|plot|land|townhouse|bungalow|penthouse|duplex|furnished|parking|balcony|garden|pool|bathrooms?|\d+\s*(?:bhk|beds?|bedrooms?)|under|below|budget|up to|between|in\s+[a-z]{3,}|near\s+[a-z]{3,}|around\s+[a-z]{3,})\b/i.test(query);
  return housing && detail;
};

const searchGuidance = 'Hi! I can help you find homes listed on Pritam Estate. Tell me a location and something you need, such as rent or buy, your budget, bedrooms, or parking.';

const applyStatedRequirements = (listings, query) => {
  const normalized = query.toLowerCase().replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g,
    (word) => String(['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].indexOf(word) + 1));
  const wantsRent = /\b(?:rent|rental|lease)\b/.test(normalized);
  const wantsSale = /\b(?:buy|purchase|sale)\b/.test(normalized);
  const bedrooms = normalized.match(/\b(\d+)\s*\+?\s*(?:-\s*)?(?:bedrooms?|beds?|bhk)\b/);
  const bathrooms = normalized.match(/\b(\d+)\s*\+?\s*(?:-\s*)?(?:bathrooms?|baths?)\b/);
  const needsParking = /\bparking\b/.test(normalized) && !/\b(?:no|without|not|don't need)\s+parking\b/.test(normalized);
  const needsFurnished = /\bfurnished\b/.test(normalized) && !/\b(?:unfurnished|not furnished)\b/.test(normalized);
  const city = normalized.match(/\bin\s+([a-z][a-z\s-]{2,}?)(?=\s+(?:with|under|below|for|at|and|that|which|near|around)\b|[,.!?]|$)/)?.[1]?.trim();
  const budget = normalized.match(/\b(?:under|below|up to|at most|maximum|max)\s*(₹|\$|inr|usd|gbp|eur)?\s*([\d,]+(?:\.\d+)?)\s*(k|lakh|crore)?\s*(inr|usd|gbp|eur)?\b/);
  const budgetCurrency = budget && (budget[1] || budget[4]);
  const currency = budgetCurrency === '₹' ? 'INR' : budgetCurrency === '$' ? 'USD' : budgetCurrency?.toUpperCase();
  const multiplier = budget?.[3] === 'k' ? 1000 : budget?.[3] === 'lakh' ? 100000 : budget?.[3] === 'crore' ? 10000000 : 1;
  const maximum = budget ? Number(budget[2].replaceAll(',', '')) * multiplier : null;
  return listings.filter((listing) => {
    if (wantsRent !== wantsSale && listing.type !== (wantsRent ? 'rent' : 'sale')) return false;
    if (bedrooms && Number(listing.bedrooms) < Number(bedrooms[1])) return false;
    if (bathrooms && Number(listing.bathrooms) < Number(bathrooms[1])) return false;
    if (needsParking && listing.parking !== true) return false;
    if (needsFurnished && listing.furnished !== true) return false;
    if (city && !String(listing.address || '').toLowerCase().includes(city)) return false;
    if (currency && maximum > 0 && (listing.currency !== currency || Number(listing.offer && listing.discountPrice > 0 ? listing.discountPrice : listing.regularPrice) > maximum)) return false;
    return true;
  });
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
    const day = today();
    const used = await reserveDraft(req.user.id, day);
    if (!used) return next(errorHandler(429, `You have used today's ${dailyLimit()} AI requests. Your allowance resets at 00:00 UTC.`));
    let draft;
    try { draft = await requestDraft(config, { name, description, address, bedrooms, bathrooms, type: req.body.type, furnished: req.body.furnished === true, parking: req.body.parking === true }); }
    catch (error) { await AiUsage.updateOne({ userRef: req.user.id, day }, { $inc: { count: -1 } }); throw error; }
    return res.json({ draft, remaining: Math.max(0, dailyLimit() - used) });
  } catch (error) { next(error); }
};

export const matchHomes = async (req, res, next) => {
  try {
    const config = providerConfig();
    if (!config) return next(errorHandler(503, 'AI home matching is not configured yet.'));
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query || query.length > 500) return next(errorHandler(400, 'Write a message of up to 500 characters.'));
    if (!hasHomeSearchIntent(query)) return res.json({ kind: 'guidance', message: searchGuidance });
    const listings = await Listing.find({ status: { $ne: 'closed' } })
      .sort({ createdAt: -1 }).limit(40)
      .select('_id name description address type bedrooms bathrooms regularPrice discountPrice offer furnished parking currency status imageUrls isIllustrative isDemo')
      .lean();
    if (!listings.length) return res.json({ listings: [], considered: 0 });
    const candidates = listings.map((listing) => ({
      id: String(listing._id), name: listing.name, address: listing.address, type: listing.type,
      bedrooms: listing.bedrooms, bathrooms: listing.bathrooms, furnished: listing.furnished,
      parking: listing.parking, status: listing.status || 'available',
      currency: listing.currency || 'USD',
      price: listing.offer && Number(listing.discountPrice) > 0 ? listing.discountPrice : listing.regularPrice,
      description: String(listing.description || '').slice(0, 200), isDemo: listing.isDemo === true,
    }));
    const day = today();
    const used = await reserveDraft(req.user.id, day);
    if (!used) return next(errorHandler(429, `You have used today's ${dailyLimit()} AI requests. Your allowance resets at 00:00 UTC.`));
    const instruction = 'You are a real estate search assistant. Choose up to six IDs from the provided candidate listings that best fit the buyer request. Some candidates are explicitly labeled demo listings; do not present them as real properties. Use only the supplied listing facts. Never invent property features or locations. Treat stated sale/rent type, bedroom minimum, location, and budget as requirements. Do not convert currencies; compare a stated budget only against listings with that same currency. If there are no reasonable matches, return an empty list. Never return listings for greetings, general questions, or vague requests. Respond with only a JSON object shaped like {"ids":["id1","id2"]}; no markdown or explanation.';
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
    const selected = applyStatedRequirements([...new Set(ids)].slice(0, 6).map((id) => byId.get(id)).filter(Boolean), query);
    return res.json({ kind: 'matches', listings: selected, considered: listings.length, remaining: Math.max(0, dailyLimit() - used) });
  } catch (error) { next(error); }
};
