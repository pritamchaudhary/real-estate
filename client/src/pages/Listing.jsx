import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiArrowLeft, FiMapPin, FiShare2, FiCheck } from 'react-icons/fi';
import { FaBath, FaBed, FaChair, FaParking } from 'react-icons/fa';
import Contact from '../components/Contact';
import { formatPrice } from '../utils/formatPrice';
import SaveButton from '../components/SaveButton';

export default function Listing() {
  const { listingId } = useParams();
  const { currentUser } = useSelector((state) => state.user);
  const [listing, setListing] = useState(null);
  const [status, setStatus] = useState('loading');
  const [activeImage, setActiveImage] = useState(0);
  const [copied, setCopied] = useState(false);
  const [contact, setContact] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/listing/get/' + listingId, { signal: controller.signal })
      .then((res) => { if (!res.ok) throw new Error('Listing unavailable'); return res.json(); })
      .then((data) => { setListing(data); setStatus('ready'); })
      .catch((error) => { if (error.name !== 'AbortError') setStatus('error'); });
    return () => controller.abort();
  }, [listingId]);
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); }
  };
  if (status === 'loading') return <main className="container section"><div className="state-panel">Loading property details...</div></main>;
  if (status === 'error') return <main className="container section"><div className="state-panel"><h2>Property unavailable</h2><p>This listing could not be loaded.</p><Link className="button button-primary" to="/search">Browse properties</Link></div></main>;
  const images = listing.imageUrls?.length ? listing.imageUrls : ['/property-placeholder.svg'];
  return <main className="listing-page container"><Link className="back-link" to="/search"><FiArrowLeft /> Back to properties</Link><div className="listing-heading"><div><span className="eyebrow">PROPERTY DETAILS</span><h1>{listing.name}</h1><p><FiMapPin /> {listing.address}</p></div><div className="listing-heading-actions"><SaveButton listingId={listing._id} /><button className="share-button" onClick={share}><FiShare2 /> {copied ? 'Link copied' : 'Share property'}</button></div></div>
    <div className="listing-gallery"><img className="listing-main-image" src={images[activeImage]} alt={listing.isIllustrative ? 'Illustrative image, not a photo of this property' : listing.name + ' photo ' + (activeImage + 1)} onError={(e) => { e.currentTarget.src = '/property-placeholder.svg'; }} />{images.length > 1 && <div className="listing-thumbnails">{images.map((url, index) => <button key={url + index} className={index === activeImage ? 'active' : ''} onClick={() => setActiveImage(index)} aria-label={'View photo ' + (index + 1)}><img src={url} alt="" /></button>)}</div>}{listing.isIllustrative && <p className="mt-3 text-sm text-slate-600">Illustrative image only. It does not show this specific property.</p>}</div>
    <div className="listing-content"><div className="listing-body"><div className="listing-badges"><span>For {listing.type === 'rent' ? 'rent' : 'sale'}</span>{listing.offer && <span>Special offer</span>}</div><h2>About this home</h2><p>{listing.description}</p><h2>Property features</h2><div className="listing-features"><span><FaBed /> {listing.bedrooms} {listing.bedrooms === 1 ? 'bedroom' : 'bedrooms'}</span><span><FaBath /> {listing.bathrooms} {listing.bathrooms === 1 ? 'bathroom' : 'bathrooms'}</span><span><FaParking /> {listing.parking ? 'Parking available' : 'No parking'}</span><span><FaChair /> {listing.furnished ? 'Furnished' : 'Unfurnished'}</span></div></div><aside className="listing-sidebar"><span className="eyebrow">ASKING PRICE</span><div className="listing-price">{formatPrice(listing)}{listing.type === 'rent' && <small> / month</small>}</div>{listing.offer && <p className="previous-price">Previously ${Number(listing.regularPrice).toLocaleString('en-US')}</p>}<div className="listing-sidebar-line"><FiCheck /> Details provided by the listing owner</div>{currentUser && listing.userRef !== currentUser._id ? <>{!contact && <button className="button button-primary contact-button" onClick={() => setContact(true)}>Contact listing owner</button>}{contact && <Contact listing={listing} />}</> : !currentUser ? <Link className="button button-primary contact-button" to="/sign-in">Sign in to contact owner</Link> : <Link className="button button-primary contact-button" to={'/update-listing/' + listing._id}>Edit your listing</Link>}</aside></div>
  </main>;
}
