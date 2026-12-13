import { formatCurrency } from './formatCurrency';

export const formatPrice = (listing) => formatCurrency(listing.offer && Number(listing.discountPrice) > 0 ? listing.discountPrice : listing.regularPrice, listing.currency);
