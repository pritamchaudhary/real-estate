import { FiHeart } from 'react-icons/fi';
import { useSavedListings } from '../utils/useSavedListings';

/* eslint-disable react/prop-types */
export default function SaveButton({ listingId, className = '' }) {
  const { savedIds, toggleSaved, pending, error } = useSavedListings();
  const saved = savedIds.includes(listingId);
  return <><button type="button" className={`saved-button ${saved ? 'is-saved' : ''} ${className}`} aria-label={saved ? 'Remove from saved homes' : 'Save this home'} aria-pressed={saved} disabled={pending} onClick={() => toggleSaved(listingId)} title={error || undefined}><FiHeart /> <span>{pending ? 'Saving...' : saved ? 'Saved' : 'Save'}</span></button>{error && <span className="save-error" role="alert">{error}</span>}</>;
}
