export const formatPrice = (listing) => '$' + Number(listing.offer && Number(listing.discountPrice) > 0 ? listing.discountPrice : listing.regularPrice).toLocaleString('en-US');
