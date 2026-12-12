import { Link } from 'react-router-dom';
import { FiMapPin } from 'react-icons/fi';
import { FaBed, FaBath } from 'react-icons/fa';
import { formatPrice } from '../utils/formatPrice';

/* eslint-disable react/prop-types */

const fallbackImage = '/property-placeholder.svg';

export default function ListingItem({ listing }) {
  return <article className="property-card"><Link to={ '/listing/' + listing._id } className="property-card-link" aria-label={'View ' + listing.name}>
    <div className="property-image-wrap"><img src={listing.imageUrls?.[0] || fallbackImage} onError={(e) => { e.currentTarget.src = fallbackImage; }} alt={listing.name} loading="lazy" /><span className="property-tag">For {listing.type === 'rent' ? 'rent' : 'sale'}</span>{listing.offer && <span className="offer-tag">Special offer</span>}</div>
    <div className="property-card-body"><div className="property-price">{formatPrice(listing)}{listing.type === 'rent' && <small> / month</small>}</div><h3>{listing.name}</h3><p className="property-address"><FiMapPin aria-hidden="true" />{listing.address}</p><div className="property-facts"><span><FaBed aria-hidden="true" /> {listing.bedrooms} beds</span><span><FaBath aria-hidden="true" /> {listing.bathrooms} baths</span><span>{listing.furnished ? 'Furnished' : 'Unfurnished'}</span></div></div>
  </Link></article>;
}
