import { FiMapPin } from 'react-icons/fi';

/* eslint-disable react/prop-types */
export default function PropertyMap({ address, name }) {
  const query = encodeURIComponent(address);
  return <section className="listing-extra property-map-section">
    <h2>Location</h2>
    <p>{address}</p>
    <div className="property-map-frame">
      <iframe
        title={`Map near ${name}`}
        src={`https://maps.google.com/maps?q=${query}&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
    <div className="property-map-footer">
      <p>Map searches the supplied address. Confirm the exact location with the owner before visiting.</p>
      <a className="button button-outline map-link" href={`https://www.google.com/maps/search/?api=1&query=${query}`} target="_blank" rel="noreferrer">
        <FiMapPin /> Open in Google Maps
      </a>
    </div>
  </section>;
}
