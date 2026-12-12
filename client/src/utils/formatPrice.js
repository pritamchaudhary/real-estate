export const formatPrice = (listing) => '$' + Number(listing.offer ? listing.discountPrice : listing.regularPrice).toLocaleString('en-US');
