import { Link } from 'react-router-dom';
import { FiMapPin } from 'react-icons/fi';
import { FaBed, FaBath } from 'react-icons/fa';
import { formatPrice } from '../utils/formatPrice';

/* eslint-disable react/prop-types */

const fallbackImage = '/property-placeholder.svg';

export default function ListingItem({ listing }) {
  return <article className="property-card"><Link to={ '/listing/' + listing._id } className="property-card-link" aria-label={'View ' + listing.name}>
    <div className="property-image-wrap"><img src={listing.imageUrls?.[0] || fallbackImage} onError={(e) => { e.currentTarget.src = fallbackImage; }} alt={listing.isIllustrative ? `Illustrative image for ${listing.name}` : listing.name} loading="lazy" /><span className="property-tag">For {listing.type === 'rent' ? 'rent' : 'sale'}</span>{listing.offer && <span className="offer-tag">Special offer</span>}{listing.isIllustrative && <span className="absolute bottom-3 left-3 rounded bg-white/95 px-2 py-1 text-xs font-semibold text-slate-700">Illustrative image</span>}</div>
    <div className="property-card-body"><div className="property-price">{formatPrice(listing)}{listing.type === 'rent' && <small> / month</small>}</div><h3>{listing.name}</h3><p className="property-address"><FiMapPin aria-hidden="true" />{listing.address}</p><div className="property-facts"><span><FaBed aria-hidden="true" /> {listing.bedrooms} beds</span><span><FaBath aria-hidden="true" /> {listing.bathrooms} baths</span><span>{listing.furnished ? 'Furnished' : 'Unfurnished'}</span></div></div>
  </Link></article>;
}
