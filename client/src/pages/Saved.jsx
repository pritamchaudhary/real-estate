import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiHeart } from 'react-icons/fi';
import ListingItem from '../components/ListingItem';
import { useSavedListings } from '../utils/useSavedListings';

export default function Saved() {
  const { savedIds, isGuest } = useSavedListings();
  const [listings, setListings] = useState([]);
  const [status, setStatus] = useState('ready');
  useEffect(() => {
    if (!savedIds.length) { setListings([]); setStatus('ready'); return; }
    const controller = new AbortController();
    setStatus('loading');
    fetch('/api/listing/saved?ids=' + savedIds.join(','), { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error('Could not load saved homes.'); return response.json(); })
      .then((data) => { const byId = new Map(data.map((listing) => [listing._id, listing])); setListings(savedIds.map((id) => byId.get(id)).filter(Boolean)); setStatus('ready'); })
      .catch((error) => { if (error.name !== 'AbortError') setStatus('error'); });
    return () => controller.abort();
  }, [savedIds]);
  return <main className="search-page container"><div className="search-intro"><span className="eyebrow">YOUR SHORTLIST</span><h1>Homes worth another look.</h1><p>Keep the places that caught your eye together while you compare your options.</p></div>
    {isGuest ? <div className="saved-context"><FiHeart aria-hidden="true" /><p><strong>Saved on this device.</strong> These homes stay in this browser. <Link to="/sign-in" state={{ from: '/saved' }}>Sign in</Link> to keep them with your account across devices.</p></div> : <div className="saved-context"><FiHeart aria-hidden="true" /><p><strong>Saved to your account.</strong> Your shortlist is available when you sign in on another device.</p></div>}
    {status === 'loading' && <div className="state-panel">Loading your saved homes...</div>}
    {status === 'error' && <div className="state-panel">Saved homes could not be loaded right now. Please try again later.</div>}
    {status === 'ready' && (listings.length ? <div className="property-grid">{listings.map((listing) => <ListingItem key={listing._id} listing={listing} />)}</div> : <div className="state-panel saved-empty"><FiHeart /><h2>Your shortlist starts here.</h2><p>Tap the heart on any home to save it for later.</p><Link className="button button-primary" to="/search">Explore homes <FiArrowRight /></Link></div>)}
  </main>;
}
