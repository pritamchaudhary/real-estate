export function listingStatusLabel(listing) {
  if (listing.isDemo) return 'Example only';
  if (listing.status === 'pending') return listing.type === 'rent' ? 'Application pending' : 'Under offer';
  if (listing.status === 'closed') return listing.type === 'rent' ? 'Rented' : 'Sold';
  return 'Available';
}
