import AiUsage from '../models/aiUsage.model.js';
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
  let reserved = await AiUsage.findOneAndUpdate(criteria, update, { new: true });
  if (reserved) return true;
  try { await AiUsage.create({ userRef: userId, day, count: 1 }); return true; }
  catch (error) {
    if (error.code !== 11000) throw error;
    reserved = await AiUsage.findOneAndUpdate(criteria, update, { new: true });
    return Boolean(reserved);
  }
};

const requestDraft = async (config, facts) => {
  const instruction = 'You are a careful real estate copy editor. Rewrite the owner-provided notes into an inviting, factual property description of 70 to 120 words. Use only the supplied facts. Do not invent amenities, dimensions, views, travel times, schools, neighborhood claims, legal claims, or guarantees. Keep the address as provided. Output only the finished description, without a title or markdown.';
  const prompt = JSON.stringify(facts);
  const anthropic = config.provider === 'anthropic';
  const response = await fetch(anthropic ? 'https://api.anthropic.com/v1/messages' : 'https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: anthropic
      ? { 'Content-Type': 'application/json', 'x-api-key': config.key, 'anthropic-version': '2026-10-21' }
      : { 'Content-Type': 'application/json', Authorization: `Bearer ${config.key}` },
    body: JSON.stringify(anthropic
      ? { model: config.model, max_tokens: 400, system: instruction, messages: [{ role: 'user', content: prompt }] }
      : { model: config.model, max_tokens: 400, temperature: 0.4, messages: [{ role: 'system', content: instruction }, { role: 'user', content: prompt }] }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    console.error('AI provider request failed:', config.provider, response.status);
    throw errorHandler(502, 'The description assistant is unavailable. Please try again later.');
  }
  const result = await response.json();
  const draft = anthropic
    ? result.content?.filter((part) => part.type === 'text').map((part) => part.text).join('\n')
    : result.choices?.[0]?.message?.content;
  if (typeof draft !== 'string' || draft.trim().length < 40 || draft.length > 2000)
    throw errorHandler(502, 'The assistant could not create a usable draft. Please try again.');
  return draft.trim();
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
    if (!await reserveDraft(req.user.id, day)) return next(errorHandler(429, 'You have used today\'s three AI drafts. Please try again tomorrow.'));
    let draft;
    try { draft = await requestDraft(config, { name, description, address, bedrooms, bathrooms, type: req.body.type, furnished: req.body.furnished === true, parking: req.body.parking === true }); }
    catch (error) { await AiUsage.updateOne({ userRef: req.user.id, day }, { $inc: { count: -1 } }); throw error; }
    return res.json({ draft });
  } catch (error) { next(error); }
};
