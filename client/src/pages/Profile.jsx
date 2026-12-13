import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiArrowRight, FiEdit2, FiLogOut, FiPlus, FiTrash2, FiUploadCloud } from 'react-icons/fi';
import { updateUserStart, updateUserSuccess, updateUserFailure, deleteUserSuccess, signOutUserSuccess, setSavedListing } from '../redux/user/userSlice';
import { uploadImage } from '../utils/uploadImage';
import { formatPrice } from '../utils/formatPrice';
import InquiryInbox from '../components/InquiryInbox';
import { listingStatusLabel } from '../utils/listingStatus';

export default function Profile() {
  const { currentUser, loading } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [form, setForm] = useState({ username: currentUser.username, email: currentUser.email, password: '', avatar: currentUser.avatar });
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [listings, setListings] = useState([]);
  const [listingsStatus, setListingsStatus] = useState('loading');
  const [listingsError, setListingsError] = useState('');
  const [retryListings, setRetryListings] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setListingsStatus('loading');
    setListingsError('');
    fetch('/api/user/my-listings', { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401 || response.status === 403) {
          navigate('/sign-in', { state: { from: '/profile', sessionExpired: true }, replace: true });
          dispatch(signOutUserSuccess());
          return null;
        }
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Could not load listings. Please try again.');
        }
        return response.json();
      })
      .then((data) => { if (data) { setListings(data); setListingsStatus('ready'); } })
      .catch((cause) => { if (cause.name !== 'AbortError') { setListingsError(cause.message || 'Could not load listings.'); setListingsStatus('error'); } });
    return () => controller.abort();
  }, [currentUser._id, dispatch, navigate, retryListings]);

  const changeAvatar = async (file) => {
    if (!file) return;
    setError(''); setMessage(''); setUploading(true);
    try { const avatar = await uploadImage(file); setForm((current) => ({ ...current, avatar })); setMessage('Photo ready. Save changes to update your profile.'); }
    catch (cause) { setError(cause.message); }
    finally { setUploading(false); }
  };

  const save = async (event) => {
    event.preventDefault(); setError(''); setMessage('');
    if (form.password && form.password.length < 8) return setError('Password must be at least 8 characters.');
    dispatch(updateUserStart());
    try {
      const payload = { username: form.username.trim(), email: form.email.trim(), avatar: form.avatar };
      if (form.password) payload.password = form.password;
      const response = await fetch(`/api/user/update/${currentUser._id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not save your profile.');
      dispatch(updateUserSuccess(data));
      setForm((current) => ({ ...current, password: '' }));
      setMessage('Your profile has been updated.');
    } catch (cause) { dispatch(updateUserFailure(cause.message)); setError(cause.message); }
  };

  const signOut = async () => {
    setError('');
    try {
      const response = await fetch('/api/auth/signout');
      if (!response.ok) throw new Error('Could not sign out. Please try again.');
      dispatch(signOutUserSuccess()); navigate('/');
    } catch (cause) { setError(cause.message); }
  };

  const deleteAccount = async () => {
    if (!window.confirm('Delete your account and all its listings? This cannot be undone.')) return;
    setError('');
    try {
      const response = await fetch(`/api/user/delete/${currentUser._id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not delete your account.');
      dispatch(deleteUserSuccess()); navigate('/');
    } catch (cause) { setError(cause.message); }
  };

  const deleteListing = async (listing) => {
    if (!window.confirm(`Delete “${listing.name}”? This cannot be undone.`)) return;
    setError('');
    try {
      const response = await fetch(`/api/listing/delete/${listing._id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not delete the listing.');
      setListings((current) => current.filter((item) => item._id !== listing._id));
      dispatch(setSavedListing({ id: listing._id, saved: false }));
    } catch (cause) { setError(cause.message); }
  };

  return <main className="account-page container">
    <div className="account-heading"><div><span className="eyebrow">YOUR SPACE AT PRITAM ESTATE</span><h1>Welcome back, {currentUser.username}.</h1><p>Keep your profile current and your property listings ready to explore.</p></div><Link className="button button-primary" to="/create-listing"><FiPlus /> List a property</Link></div>
    <div className="account-grid"><section className="account-card"><h2>Profile details</h2><p className="account-subtitle">The information tied to your account.</p>
      <form onSubmit={save} className="account-form"><div className="avatar-row"><img src={form.avatar || '/profile-placeholder.svg'} alt="Your profile" onError={(event) => { event.currentTarget.src = '/profile-placeholder.svg'; }} /><div><strong>Profile photo</strong><p>JPG, PNG, WebP, AVIF, or GIF under 2 MB</p><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" hidden onChange={(event) => changeAvatar(event.target.files?.[0])} /><button type="button" className="avatar-upload" disabled={uploading} onClick={() => fileRef.current?.click()}><FiUploadCloud /> {uploading ? 'Uploading...' : 'Change photo'}</button></div></div>
        <label className="form-field">Name<input type="text" value={form.username} onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))} required minLength={2} /></label>
        <label className="form-field">Email address<input type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} required /></label>
        <label className="form-field">New password <small>Leave blank to keep your current password</small><input type="password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} autoComplete="new-password" minLength={8} placeholder="At least 8 characters" /></label>
        {message && <p className="form-success" role="status">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary" disabled={loading || uploading}>{loading ? 'Saving...' : 'Save profile'}</button>
      </form><div className="account-secondary"><button type="button" onClick={signOut}><FiLogOut /> Sign out</button><button type="button" className="danger" onClick={deleteAccount}><FiTrash2 /> Delete account</button></div>
    </section><section className="account-card account-listings"><div className="account-listings-head"><div><h2>Your listings</h2><p className="account-subtitle">Manage the homes you have shared.</p></div><span>{listings.length}</span></div>
      {listingsStatus === 'loading' && <div className="account-empty">Loading your listings...</div>}
      {listingsStatus === 'error' && <div className="account-empty" role="alert"><strong>Listings could not be loaded</strong><p>{listingsError}</p><button className="button button-outline" type="button" onClick={() => setRetryListings((count) => count + 1)}>Try again</button></div>}
      {listingsStatus === 'ready' && !listings.length && <div className="account-empty"><strong>No properties yet</strong><p>Your first listing is just a few details away.</p><Link className="button button-outline" to="/create-listing">Create a listing <FiArrowRight /></Link></div>}
      {listingsStatus === 'ready' && listings.map((listing) => <article className="account-listing" key={listing._id}><Link to={`/listing/${listing._id}`} className="account-listing-image"><img src={listing.imageUrls?.[0] || '/property-placeholder.svg'} alt={listing.name} onError={(event) => { event.currentTarget.src = '/property-placeholder.svg'; }} /></Link><div><span className="account-listing-type">For {listing.type === 'sale' ? 'sale' : 'rent'} · {listingStatusLabel(listing)}</span><Link to={`/listing/${listing._id}`} className="account-listing-name">{listing.name}</Link><p>{formatPrice(listing)}{listing.type === 'rent' ? ' / month' : ''}</p>{listing.isDemo && <p className="account-photo-reminder">Demo example: details and images are illustrative.</p>}{listing.isIllustrative && !listing.isDemo && <p className="account-photo-reminder">Add real property photos to replace the illustration.</p>}{!listing.currency && <p className="account-photo-reminder">Confirm the currency shown for this listing.</p>}<div className="account-listing-actions"><Link to={`/update-listing/${listing._id}`}><FiEdit2 /> Edit or change status</Link><button type="button" onClick={() => deleteListing(listing)}><FiTrash2 /> Delete</button></div></div></article>)}
    </section><InquiryInbox /></div>
  </main>;
}
