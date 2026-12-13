import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowRight, FiMapPin, FiSearch, FiShield, FiKey, FiZap } from 'react-icons/fi';
import ListingItem from '../components/ListingItem';

const listingQuality = (listing) => {
  const title = String(listing.name || '').trim();
  const address = String(listing.address || '').trim();
  const description = String(listing.description || '').trim();
  return (title.split(/\s+/).length >= 2 ? 1 : 0)
    + (title.length >= 12 ? 1 : 0)
    + (address.length >= 30 ? 2 : 0)
    + (description.length >= 100 ? 3 : description.length >= 60 ? 1 : 0)
    + (!listing.isIllustrative ? 3 : 0);
};

export default function Home() {
  const [listings, setListings] = useState([]);
  const [status, setStatus] = useState('loading');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const navigate = useNavigate();
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/listing/get?limit=30', { signal: controller.signal })
      .then((res) => { if (!res.ok) throw new Error('Unable to load listings'); return res.json(); })
      .then((data) => { setListings([...data].sort((a, b) => listingQuality(b) - listingQuality(a)).slice(0, 6)); setStatus('ready'); })
      .catch((error) => { if (error.name !== 'AbortError') setStatus('error'); });
    return () => controller.abort();
  }, []);
  const handleSearch = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('searchTerm', query.trim());
    if (type !== 'all') params.set('type', type);
    navigate('/search?' + params.toString());
  };
  return <main>
    <section className="hero"><div className="hero-shade" /><div className="container hero-content"><div className="hero-copy"><span className="eyebrow hero-eyebrow">A better way to find home</span><h1>Find a place<br />to call <em>yours.</em></h1><p>Explore homes for sale and rent, compare the details that matter, and connect directly with the people behind each listing.</p><form className="hero-search" onSubmit={handleSearch}><label className="search-field"><span>Location or keyword</span><div><FiMapPin aria-hidden="true" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="City, neighborhood, or property" /></div></label><label className="search-field search-type"><span>I&apos;m looking to</span><select value={type} onChange={(e) => setType(e.target.value)}><option value="all">Buy or rent</option><option value="sale">Buy a home</option><option value="rent">Rent a home</option></select></label><button className="button button-primary hero-search-button"><FiSearch aria-hidden="true" /> Search homes</button></form><div className="hero-quick-links"><span>Explore:</span><Link to="/search?type=sale">Homes for sale <FiArrowRight /></Link><Link to="/search?type=rent">Places to rent <FiArrowRight /></Link></div></div></div></section>
    <section className="intro-strip"><div className="container intro-grid"><div><span className="eyebrow">WELCOME TO PRITAM ESTATE</span><h2>Good places. Better beginnings.</h2></div><p>Whether you are looking for your first apartment or your next family home, start with clear listings and a search designed around you.</p></div></section>
    <section className="container home-ai-wrap"><div className="home-ai-card"><div className="home-ai-icon"><FiZap /></div><div><span className="eyebrow">NEW · PRITAM AI</span><h2>Describe your dream home. Explore matching listings.</h2><p>Tell us what matters in your own words. AI Home Match looks through current Pritam Estate listings and brings the closest together.</p></div><Link className="button button-primary" to="/ai-match">Try AI Home Match <FiArrowRight /></Link></div></section>
    <section className="section container"><div className="section-heading"><div><span className="eyebrow">EXPLORE THE COLLECTION</span><h2>{listings.length && listings.every((listing) => listing.isDemo) ? 'Explore sample homes' : 'Explore featured homes'}</h2><p>Listings with more details to help you picture what comes next.</p></div><Link className="text-link" to="/search">View all properties <FiArrowRight /></Link></div>{status === 'ready' && listings.some((listing) => listing.isDemo) && <p className="demo-collection-note"><strong>Preview collection:</strong> Properties marked Demo are fictional examples with illustrative photos, locations, features, and prices. They cannot receive inquiries.</p>}{status === 'loading' && <div className="state-panel">Finding featured homes...</div>}{status === 'error' && <div className="state-panel">Listings could not be loaded right now. <Link to="/search">Try searching</Link>.</div>}{status === 'ready' && (listings.length ? <div className="property-grid">{listings.map((listing) => <ListingItem listing={listing} key={listing._id} />)}</div> : <div className="state-panel"><h3>New homes are on their way</h3><p>There are no listings yet. Have a property to share?</p><Link className="button button-primary" to="/create-listing">Create a listing</Link></div>)}</section>
    <section className="pathways"><div className="container pathway-grid"><div className="pathway-card pathway-buy"><span className="eyebrow">FIND YOUR NEXT ADDRESS</span><h2>Make room for<br />what’s next.</h2><p>Browse places for sale, with the details you need in one place.</p><Link className="button button-light" to="/search?type=sale">Explore homes for sale <FiArrowRight /></Link></div><div className="pathway-card pathway-rent"><span className="eyebrow">FLEXIBILITY FEELS GOOD</span><h2>Settle in on<br />your terms.</h2><p>Find rentals that fit the way you live today.</p><Link className="button button-light" to="/search?type=rent">Explore rentals <FiArrowRight /></Link></div></div></section>
    <section className="section container why-section"><div className="section-heading"><div><span className="eyebrow">SIMPLE FROM THE START</span><h2>Everything you need to move forward</h2></div></div><div className="feature-grid"><div><span className="feature-icon"><FiSearch /></span><h3>Search with purpose</h3><p>Filter by price, property type, and features to focus on homes that fit.</p></div><div><span className="feature-icon"><FiShield /></span><h3>See the full picture</h3><p>Review photos, location, and practical details before you reach out.</p></div><div><span className="feature-icon"><FiKey /></span><h3>Connect directly</h3><p>Message the person behind a listing when you are ready to take the next step.</p></div></div></section>
    <section className="cta-section"><div className="container cta-inner"><div><span className="eyebrow">HAVE A PLACE TO SHARE?</span><h2>Your next tenant or buyer is looking.</h2><p>Create a listing and give your property the attention it deserves.</p></div><Link className="button button-primary" to="/create-listing">List your property <FiArrowRight /></Link></div></section>
  </main>;
}
