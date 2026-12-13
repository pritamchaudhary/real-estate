import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiArrowRight, FiSearch, FiZap } from 'react-icons/fi';
import ListingItem from '../components/ListingItem';
import { signOutUserSuccess } from '../redux/user/userSlice';

const examples = [
  'A furnished two-bedroom rental in Noida with parking',
  'A home for sale with at least three bedrooms in Gurgaon',
  'A quiet rental in Delhi under 2500 USD with two bathrooms',
];

export default function AiMatch() {
  const currentUser = useSelector((state) => state.user.currentUser);
  const userId = currentUser?._id;
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [query, setQuery] = useState(() => { try { return sessionStorage.getItem('pritam-ai-home-request') || ''; } catch { return ''; } });
  const [enabled, setEnabled] = useState(null);
  const [allowance, setAllowance] = useState({ dailyLimit: 10, remaining: null, resetsAt: null });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/ai/status', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : { enabled: false })
      .then((data) => { setEnabled(data.enabled === true); if (data.dailyLimit) setAllowance((current) => ({ ...current, dailyLimit: data.dailyLimit })); })
      .catch(() => setEnabled(false));
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!userId) { setAllowance((current) => ({ ...current, remaining: null })); return; }
    const controller = new AbortController();
    fetch('/api/ai/usage', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { if (data) setAllowance(data); })
      .catch(() => {});
    return () => controller.abort();
  }, [userId]);
  useEffect(() => { try { sessionStorage.setItem('pritam-ai-home-request', query); } catch { /* Storage may be unavailable. */ } }, [query]);

  const submit = async (event) => {
    event.preventDefault();
    if (!currentUser) { navigate('/sign-in', { state: { from: '/ai-match' } }); return; }
    const request = query.trim();
    if (!request) { setError('Write a message to start.'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const response = await fetch('/api/ai/match', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: request }) });
      if (response.status === 401 || response.status === 403) {
        navigate('/sign-in', { state: { from: '/ai-match', sessionExpired: true }, replace: true });
        dispatch(signOutUserSuccess());
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'AI matching is unavailable right now.');
      setResult(data);
      if (typeof data.remaining === 'number') setAllowance((current) => ({ ...current, remaining: data.remaining }));
    } catch (cause) {
      setError(cause.message);
      if (cause.message.includes('used today')) setAllowance((current) => ({ ...current, remaining: 0 }));
    } finally { setLoading(false); }
  };

  return <main className="ai-match-page">
    <section className="ai-match-hero"><div className="container ai-match-hero-inner"><div className="ai-match-intro">
      <span className="ai-match-kicker"><FiZap /> PRITAM AI HOME MATCH</span>
      <h1>Tell us what home<br /><em>feels like to you.</em></h1>
      <p>Describe the place you want in your own words. We will look through current Pritam Estate listings and bring the closest matches together.</p>
      <div className="ai-match-points"><span>Matches current listings</span><span>No invented property details</span><span>Always review the listing</span></div>
    </div><div className="ai-match-glow" aria-hidden="true"><span>01</span><span>02</span><span>03</span></div></div></section>
    <section className="container ai-match-workspace">
      <form className="ai-match-form" onSubmit={submit}>
        <div className="ai-match-form-head"><div><span className="eyebrow">START WITH A FEW DETAILS</span><h2>What are you looking for?</h2></div><FiZap aria-hidden="true" /></div>
        <label htmlFor="ai-home-request">Your ideal home</label>
        <textarea id="ai-home-request" rows="4" maxLength="500" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="For example: A furnished two-bedroom apartment to rent in Noida with parking, around 25,000 INR per month" />
        <p className="ai-match-help">Include a location, budget with currency, bedrooms, or features that matter to you. You can say hello if you need help getting started.</p>
        <div className="ai-match-examples"><span>Try an example</span>{examples.map((example) => <button type="button" key={example} onClick={() => { setQuery(example); setResult(null); setError(''); }}>{example}</button>)}</div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {enabled === false && <p className="ai-match-notice" role="status">AI matching is not configured on this server yet. You can still browse homes with the regular search.</p>}
        <div className="ai-match-submit"><button className="button button-primary" type="submit" disabled={loading || enabled !== true || Boolean(currentUser && !query.trim())}><FiSearch /> {loading ? 'Finding your matches...' : currentUser ? 'Ask Pritam AI' : 'Sign in to start'}</button>
          <span>{currentUser ? `${allowance.remaining === null ? `Up to ${allowance.dailyLimit}` : `${allowance.remaining} of ${allowance.dailyLimit}`} AI requests available today. Guidance messages are free.` : 'Sign in to use AI matching.'}</span>
        </div>
        {currentUser && allowance.remaining === 0 && allowance.resetsAt && <p className="ai-match-reset">Resets {new Date(allowance.resetsAt).toLocaleString()}.</p>}
      </form>
      {result?.kind === 'guidance' && <section className="ai-match-guidance" aria-live="polite"><span className="eyebrow">PRITAM AI</span><h2>Let&apos;s find your place.</h2><p>{result.message}</p><div className="ai-match-guidance-actions"><button type="button" onClick={() => { setQuery(examples[0]); setResult(null); }}>Use an example</button><Link to="/search">Browse homes <FiArrowRight /></Link></div></section>}
      {result && result.kind !== 'guidance' && <section className="ai-match-results" aria-live="polite"><div className="ai-match-results-head"><div><span className="eyebrow">YOUR MATCHES</span><h2>{result.listings.length ? 'Places worth exploring' : 'No close match yet'}</h2><p>{result.listings.length ? `Selected from ${result.considered} listings. Properties marked Demo are fictional examples; check any real listing's details with its owner.` : 'No listings fit those details right now. Try a broader request, or explore all available properties.'}</p></div><Link className="text-link" to="/search">Browse all homes <FiArrowRight /></Link></div>{result.listings.length > 0 && <div className="property-grid">{result.listings.map((listing) => <ListingItem key={listing._id} listing={listing} />)}</div>}</section>}
      <div className="ai-match-fallback"><div><span className="eyebrow">PREFER TO EXPLORE?</span><h2>Search at your own pace.</h2><p>Use filters for location, property type, price, and features.</p></div><Link className="button button-outline" to="/search">Open property search <FiArrowRight /></Link></div>
    </section>
  </main>;
}
