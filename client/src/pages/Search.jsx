import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FiSearch, FiSliders } from 'react-icons/fi';
import ListingItem from '../components/ListingItem';

const fromParams = (params) => ({
  searchTerm: params.get('searchTerm') || '',
  type: params.get('type') || 'all',
  parking: params.get('parking') === 'true',
  furnished: params.get('furnished') === 'true',
  offer: params.get('offer') === 'true',
  minPrice: params.get('minPrice') || '',
  maxPrice: params.get('maxPrice') || '',
  sortOrder: (params.get('sort') || 'createdAt') + '_' + (params.get('order') || 'desc')
});

export default function Search() {
  const location = useLocation();
  const navigate = useNavigate();
  const [filters, setFilters] = useState(() => fromParams(new URLSearchParams(location.search)));
  const [listings, setListings] = useState([]);
  const [status, setStatus] = useState('loading');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filterError, setFilterError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setFilters(fromParams(params));
    params.set('limit', '10');
    const controller = new AbortController();
    setStatus('loading');
    setListings([]);
    setHasMore(false);
    fetch('/api/listing/get?' + params.toString(), { signal: controller.signal })
      .then((res) => { if (!res.ok) throw new Error('Search failed'); return res.json(); })
      .then((data) => { setListings(data.slice(0, 9)); setHasMore(data.length > 9); setStatus('ready'); })
      .catch((error) => { if (error.name !== 'AbortError') setStatus('error'); });
    return () => controller.abort();
  }, [location.search]);

  const update = (name, value) => setFilters((current) => ({ ...current, [name]: value }));
  const submit = (event) => {
    event.preventDefault();
    if (filters.minPrice && filters.maxPrice && Number(filters.minPrice) > Number(filters.maxPrice)) {
      setFilterError('Maximum price must be higher than minimum price.');
      return;
    }
    setFilterError('');
    setFiltersOpen(false);
    const params = new URLSearchParams();
    if (filters.searchTerm.trim()) params.set('searchTerm', filters.searchTerm.trim());
    if (filters.type !== 'all') params.set('type', filters.type);
    for (const name of ['parking', 'furnished', 'offer']) if (filters[name]) params.set(name, 'true');
    if (filters.minPrice) params.set('minPrice', filters.minPrice);
    if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
    const [sort, order] = filters.sortOrder.split('_');
    params.set('sort', sort); params.set('order', order);
    navigate('/search?' + params.toString());
  };
  const reset = () => { setFilters(fromParams(new URLSearchParams())); setFilterError(''); setFiltersOpen(false); navigate('/search'); };
  const showMore = async () => {
    setLoadingMore(true);
    const requestQuery = location.search;
    const params = new URLSearchParams(location.search);
    params.set('limit', '10'); params.set('startIndex', String(listings.length));
    try {
      const res = await fetch('/api/listing/get?' + params.toString());
      if (!res.ok) throw new Error('Could not load more properties');
      const data = await res.json();
      if (window.location.search !== requestQuery) return;
      setListings((current) => [...current, ...data.slice(0, 9)]);
      setHasMore(data.length > 9);
      setStatus('ready');
    } catch { if (window.location.search === requestQuery) setStatus('error-more'); }
    finally { setLoadingMore(false); }
  };
  return <main className="search-page"><div className="container"><div className="search-intro"><span className="eyebrow">EXPLORE PROPERTIES</span><h1>Find your next place.</h1><p>Browse available homes and narrow the search around what matters to you.</p></div><div className="search-layout">
    <aside className="filter-panel"><div className="filter-title"><FiSliders /><h2>Filters</h2><button className="mobile-filter-toggle" type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>{filtersOpen ? "Hide" : "Show"} filters</button></div><form className={filtersOpen ? "" : "is-collapsed"} onSubmit={submit}><label className="filter-label">Location or keyword<input type="search" placeholder="Address, city, or name" value={filters.searchTerm} onChange={(e) => update('searchTerm', e.target.value)} /></label><fieldset><legend>Property type</legend><div className="choice-row">{[['all','All'],['sale','For sale'],['rent','For rent']].map(([value,label]) => <label key={value}><input type="radio" name="type" checked={filters.type === value} onChange={() => update('type', value)} /> {label}</label>)}</div></fieldset><fieldset><legend>Price range</legend><div className="price-row"><input aria-label="Minimum price" type="number" min="0" placeholder="Min $" value={filters.minPrice} onChange={(e) => update('minPrice', e.target.value)} /><input aria-label="Maximum price" type="number" min="0" placeholder="Max $" value={filters.maxPrice} onChange={(e) => update('maxPrice', e.target.value)} /></div></fieldset><fieldset><legend>Features</legend><div className="choice-stack">{[['parking','Parking'],['furnished','Furnished'],['offer','Special offers']].map(([name,label]) => <label key={name}><input type="checkbox" checked={filters[name]} onChange={(e) => update(name, e.target.checked)} /> {label}</label>)}</div></fieldset><label className="filter-label">Sort by<select value={filters.sortOrder} onChange={(e) => update('sortOrder', e.target.value)}><option value="createdAt_desc">Newest first</option><option value="createdAt_asc">Oldest first</option><option value="regularPrice_asc">Price: low to high</option><option value="regularPrice_desc">Price: high to low</option></select></label>{filterError && <p className="form-error" role="alert">{filterError}</p>}<button className="button button-primary filter-submit"><FiSearch /> Show properties</button><button className="filter-reset" type="button" onClick={reset}>Clear filters</button></form></aside>
    <section className="results-panel"><div className="results-heading"><div><span className="eyebrow">YOUR RESULTS</span><h2>Available properties</h2></div>{status === 'ready' && <span>{listings.length}{hasMore ? '+' : ''} homes</span>}</div>{status === 'loading' && <div className="state-panel">Searching available homes...</div>}{status === 'error' && <div className="state-panel">We could not load properties. Please try again.</div>}{status !== 'loading' && listings.length === 0 && status !== 'error' && <div className="state-panel"><h3>No homes match these filters</h3><p>Try a broader search or remove a few filters.</p></div>}{listings.length > 0 && <div className="property-grid search-results-grid">{listings.map((listing) => <ListingItem key={listing._id} listing={listing} />)}</div>}{status === 'error-more' && <p className="results-error">Could not load more properties. Please try again.</p>}{hasMore && <button className="button more-button" disabled={loadingMore} onClick={showMore}>{loadingMore ? 'Loading...' : 'Load more properties'}</button>}</section>
  </div></div></main>;
}
