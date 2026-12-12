import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiArrowRight, FiSearch, FiZap } from 'react-icons/fi';
import ListingItem from '../components/ListingItem';
import { signOutUserSuccess } from '../redux/user/userSlice';

const examples = [
  'A furnished two-bedroom rental in Noida with parking',
  'A home for sale with at least three bedrooms',
  'A quiet rental under 2500 USD with two bathrooms',
];

export default function AiMatch() {
  const currentUser = useSelector((state) => state.user.currentUser);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [query, setQuery] = useState(() => { try { return sessionStorage.getItem('pritam-ai-home-request') || ''; } catch { return ''; } });
  const [enabled, setEnabled] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/ai/status', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : { enabled: false })
      .then((data) => setEnabled(data.enabled === true))
      .catch(() => setEnabled(false));
    return () => controller.abort();
  }, []);
  useEffect(() => { try { sessionStorage.setItem('pritam-ai-home-request', query); } catch { /* Storage may be unavailable. */ } }, [query]);

  const submit = async (event) => {
    event.preventDefault();
    if (!currentUser) { navigate('/sign-in', { state: { from: '/ai-match' } }); return; }
    const request = query.trim();
    if (request.length < 10) { setError('Tell us a little more about the home you want.'); return; }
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
    } catch (cause) { setError(cause.message); }
    finally { setLoading(false); }
  };

  return <main className="ai-match-page"><section className="ai-match-hero"><div className="container ai-match-hero-inner"><div className="ai-match-intro"><span className="ai-match-kicker"><FiZap /> PRITAM AI HOME MATCH</span><h1>Tell us what home<br /><em>feels like to you.</em></h1><p>Describe the place you want in your own words. We’ll look through current Pritam Estate listings and bring the closest matches together.</p><div className="ai-match-points"><span>Matches current listings</span><span>No invented property details</span><span>Always review the listing</span></div></div><div className="ai-match-glow" aria-hidden="true"><span>01</span><span>02</span><span>03</span></div></div></section>
    <section className="container ai-match-workspace"><form className="ai-match-form" onSubmit={submit}><div className="ai-match-form-head"><div><span className="eyebrow">START WITH A FEW DETAILS</span><h2>What are you looking for?</h2></div><FiZap aria-hidden="true" /></div><label htmlFor="ai-home-request">Your ideal home</label><textarea id="ai-home-request" rows="4" maxLength="500" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="For example: A furnished two-bedroom apartment to rent in Noida with parking, around 25,000 INR per month" /><p className="ai-match-help">Include a location, budget with currency, bedrooms, or features that matter to you.</p><div className="ai-match-examples"><span>Try an example</span>{examples.map((example) => <button type="button" key={example} onClick={() => { setQuery(example); setResult(null); setError(''); }}>{example}</button>)}</div>{error && <p className="form-error" role="alert">{error}</p>}{enabled === false && <p className="ai-match-notice" role="status">AI matching is not configured on this server yet. You can still browse homes with the regular search.</p>}<div className="ai-match-submit"><button className="button button-primary" type="submit" disabled={loading || enabled !== true || Boolean(currentUser && query.trim().length < 10)}><FiSearch /> {loading ? 'Finding your matches...' : currentUser ? 'Find matching homes' : 'Sign in to find matches'}</button><span>{currentUser ? 'Three AI requests per account each day.' : 'Sign in to use AI matching.'}</span></div></form>
      {result && <section className="ai-match-results" aria-live="polite"><div className="ai-match-results-head"><div><span className="eyebrow">YOUR MATCHES</span><h2>{result.listings.length ? 'Places worth exploring' : 'No close match yet'}</h2><p>{result.listings.length ? `Selected from ${result.considered} current listings. Check each property’s details with its owner.` : 'Try a broader request, or explore all available properties.'}</p></div><Link className="text-link" to="/search">Browse all homes <FiArrowRight /></Link></div>{result.listings.length > 0 && <div className="property-grid">{result.listings.map((listing) => <ListingItem key={listing._id} listing={listing} />)}</div>}</section>}
      <div className="ai-match-fallback"><div><span className="eyebrow">PREFER TO EXPLORE?</span><h2>Search at your own pace.</h2><p>Use filters for location, property type, price, and features.</p></div><Link className="button button-outline" to="/search">Open property search <FiArrowRight /></Link></div>
    </section>
  </main>;
}
