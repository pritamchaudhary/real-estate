import { Link } from 'react-router-dom';
import { FiMapPin } from 'react-icons/fi';
import { FaBed, FaBath } from 'react-icons/fa';
import { formatPrice } from '../utils/formatPrice';
import SaveButton from './SaveButton';
import { listingStatusLabel } from '../utils/listingStatus';

/* eslint-disable react/prop-types */
export default function ListingItem({ listing }) {
  return <article className="property-card">
    <div className="property-image-wrap"><Link to={`/listing/${listing._id}`} aria-label={`View ${listing.name}`}><img src={listing.imageUrls?.[0] || '/property-placeholder.svg'} onError={(event) => { event.currentTarget.src = '/property-placeholder.svg'; }} alt={listing.isIllustrative ? `Illustrative image for ${listing.name}` : listing.name} loading="lazy" /></Link><span className="property-tag">For {listing.type === 'rent' ? 'rent' : 'sale'}</span>{listing.isDemo && <span className="demo-tag">Demo listing</span>}{['pending', 'closed'].includes(listing.status) && <span className="offer-tag">{listingStatusLabel(listing)}</span>}{listing.offer && !['pending', 'closed'].includes(listing.status) && <span className="offer-tag">Special offer</span>}{listing.isIllustrative && <span className="illustrative-tag">Illustrative image</span>}<SaveButton listingId={listing._id} className="card-save" /></div>
    <Link to={`/listing/${listing._id}`} className="property-card-link"><div className="property-card-body"><div className="property-price">{formatPrice(listing)}{listing.type === 'rent' && <small> / month</small>}</div><h3>{listing.name}</h3><p className="property-address"><FiMapPin aria-hidden="true" />{listing.address}</p><div className="property-facts"><span><FaBed aria-hidden="true" /> {listing.bedrooms} beds</span><span><FaBath aria-hidden="true" /> {listing.bathrooms} baths</span><span>{listing.furnished ? 'Furnished' : 'Unfurnished'}</span></div></div></Link>
  </article>;
}
