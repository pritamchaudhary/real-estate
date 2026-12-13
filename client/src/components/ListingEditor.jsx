import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiImage, FiMapPin, FiUploadCloud, FiX } from 'react-icons/fi';
import { FiZap } from 'react-icons/fi';
import { uploadImage } from '../utils/uploadImage';
import { formatCurrency } from '../utils/formatCurrency';

const initial = { imageUrls: [], floorPlanUrl: '', status: 'available', currency: 'USD', name: '', description: '', address: '', type: 'sale', bedrooms: 1, bathrooms: 1, regularPrice: '', discountPrice: '', offer: false, parking: false, furnished: false, isIllustrative: false };

/* eslint-disable react/prop-types */
export default function ListingEditor({ mode, listingId }) {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const floorPlanRef = useRef(null);
  const [form, setForm] = useState(initial);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(mode === 'edit');
  const [uploading, setUploading] = useState(false);
  const [floorPlanUploading, setFloorPlanUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [imageError, setImageError] = useState('');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiDailyLimit, setAiDailyLimit] = useState(10);
  const [aiDraft, setAiDraft] = useState('');
  const [aiError, setAiError] = useState('');
  const [drafting, setDrafting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/ai/status', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : { enabled: false })
      .then((data) => { setAiEnabled(data.enabled === true); if (data.dailyLimit) setAiDailyLimit(data.dailyLimit); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (mode !== 'edit') return;
    const controller = new AbortController();
    fetch(`/api/listing/get/${listingId}`, { signal: controller.signal })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Listing could not be loaded.'); return data; })
      .then(setForm)
      .catch((cause) => { if (cause.name !== 'AbortError') setError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [listingId, mode]);

  const setField = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const setCurrency = (currency) => setForm((current) => ({ ...current, currency, regularPrice: '', discountPrice: '' }));
  const uploadSelected = async () => {
    setImageError('');
    const incoming = Array.from(files);
    const existingCount = form.isIllustrative ? 0 : form.imageUrls.length;
    if (!incoming.length) return setImageError('Choose at least one image first.');
    if (incoming.length + existingCount > 6) return setImageError('A listing can have up to six images.');
    setUploading(true);
    const results = await Promise.allSettled(incoming.map(uploadImage));
    const uploaded = results.filter((result) => result.status === 'fulfilled').map((result) => result.value);
    const failed = results.find((result) => result.status === 'rejected');
    if (uploaded.length) setForm((current) => ({ ...current, imageUrls: current.isIllustrative ? uploaded : [...current.imageUrls, ...uploaded], isIllustrative: false }));
    if (failed) setImageError(failed.reason?.message || 'Some images could not be uploaded.');
    setFiles([]);
    if (fileRef.current) fileRef.current.value = '';
    setUploading(false);
  };

  const uploadFloorPlan = async (file) => {
    if (!file) return;
    setImageError('');
    setFloorPlanUploading(true);
    try { setField('floorPlanUrl', await uploadImage(file)); }
    catch (cause) { setImageError(cause.message); }
    finally { setFloorPlanUploading(false); if (floorPlanRef.current) floorPlanRef.current.value = ''; }
  };

  const draftWithAi = async () => {
    setAiError(''); setAiDraft(''); setDrafting(true);
    try {
      const response = await fetch('/api/ai/listing-description', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not draft a description.');
      setAiDraft(data.draft);
    } catch (cause) { setAiError(cause.message); }
    finally { setDrafting(false); }
  };

  const save = async (event) => {
    event.preventDefault();
    setError('');
    if (!form.imageUrls.length) return setError('Add at least one property image.');
    if (Number(form.regularPrice) <= 0) return setError('Enter a price greater than zero.');
    if (form.offer && (Number(form.discountPrice) <= 0 || Number(form.discountPrice) >= Number(form.regularPrice))) return setError('The offer price must be greater than zero and lower than the regular price.');
    setSaving(true);
    try {
      const endpoint = mode === 'edit' ? `/api/listing/update/${listingId}` : '/api/listing/create';
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, discountPrice: form.offer ? form.discountPrice : 0 }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not save the listing.');
      navigate(`/listing/${data._id}`);
    } catch (cause) { setError(cause.message); setSaving(false); }
  };

  if (loading) return <main className="container section"><div className="state-panel">Loading your listing...</div></main>;
  if (mode === 'edit' && error && !form._id) return <main className="container section"><div className="state-panel"><h2>Listing unavailable</h2><p>{error}</p><Link className="button button-primary" to="/profile">Back to my account</Link></div></main>;

  return <main className="editor-page container">
    <Link className="back-link" to={mode === 'edit' ? `/listing/${listingId}` : '/profile'}><FiArrowLeft /> Back</Link>
    <div className="editor-heading"><span className="eyebrow">PRITAM ESTATE / YOUR PROPERTY</span><h1>{mode === 'edit' ? 'Make your listing shine.' : 'Showcase your property.'}</h1><p>Share the details buyers and renters need to picture their next move.</p></div>
    <form className="editor-grid" onSubmit={save}>
      <div className="editor-main">
        <section className="editor-card"><div className="editor-card-title"><span className="editor-step">01</span><div><h2>The essentials</h2><p>Start with a clear name and a helpful description.</p></div></div>
          <label className="form-field">Property title<input value={form.name} onChange={(e) => setField('name', e.target.value)} required minLength={6} maxLength={62} placeholder="e.g. Sunlit garden apartment" /></label>
          <label className="form-field">Description<textarea value={form.description} onChange={(e) => setField('description', e.target.value)} required rows={5} placeholder="Describe the rooms, light, surroundings, and what makes this place special." /></label>
          {aiEnabled && <div className="ai-editor"><div className="ai-editor-head"><FiZap /><div><strong>Writing assistant</strong><p>Draft a polished description from the facts you enter. Your details are sent to the selected AI provider.</p></div></div><button className="button button-outline" type="button" onClick={draftWithAi} disabled={drafting || form.name.trim().length < 6 || form.description.trim().length < 20 || form.address.trim().length < 3}>{drafting ? 'Drafting...' : 'Improve description with AI'}</button><p className="form-help">Add a title, address, and at least 20 characters of notes first. Up to {aiDailyLimit} AI requests per account each day, shared with Home Match.</p>{aiError && <p className="form-error" role="alert">{aiError}</p>}{aiDraft && <div className="ai-draft" role="region" aria-label="Suggested description"><strong>Suggested draft</strong><p>{aiDraft}</p><p className="form-help">Review every claim. The draft is not published until you accept it and save the listing.</p><div><button type="button" className="button button-primary" onClick={() => { setField('description', aiDraft); setAiDraft(''); }}>Use this draft</button><button type="button" className="button button-outline" onClick={() => setAiDraft('')}>Discard</button></div></div>}</div>}
          <label className="form-field">Address<span className="field-with-icon"><FiMapPin /><input value={form.address} onChange={(e) => setField('address', e.target.value)} required placeholder="Street, city, and neighborhood" /></span></label>
        </section>
        <section className="editor-card"><div className="editor-card-title"><span className="editor-step">02</span><div><h2>Property details</h2><p>Help people find the right fit.</p></div></div>
          <fieldset className="editor-fieldset"><legend>Listing type</legend><div className="segmented-control"><label className={form.type === 'sale' ? 'selected' : ''}><input type="radio" name="type" checked={form.type === 'sale'} onChange={() => setField('type', 'sale')} /> For sale</label><label className={form.type === 'rent' ? 'selected' : ''}><input type="radio" name="type" checked={form.type === 'rent'} onChange={() => setField('type', 'rent')} /> For rent</label></div></fieldset>
          <div className="form-pair"><label className="form-field">Bedrooms<input type="number" min="1" max="20" value={form.bedrooms} onChange={(e) => setField('bedrooms', e.target.value)} required /></label><label className="form-field">Bathrooms<input type="number" min="1" max="20" value={form.bathrooms} onChange={(e) => setField('bathrooms', e.target.value)} required /></label></div>
          <div className="editor-options"><label><input type="checkbox" checked={form.parking} onChange={(e) => setField('parking', e.target.checked)} /> Parking available</label><label><input type="checkbox" checked={form.furnished} onChange={(e) => setField('furnished', e.target.checked)} /> Furnished</label></div>
          <label className="form-field listing-status-field">Availability<select value={form.status || 'available'} onChange={(e) => setField('status', e.target.value)}><option value="available">Available for inquiries</option><option value="pending">Offer or application pending</option><option value="closed">Sold or rented</option></select></label>
        </section>
        <section className="editor-card"><div className="editor-card-title"><span className="editor-step">03</span><div><h2>Pricing</h2><p>Set an asking price that fits your property.</p></div></div>
          <label className="form-field">Currency<select value={form.currency || 'USD'} onChange={(e) => setCurrency(e.target.value)}><option value="USD">US dollar (USD)</option><option value="INR">Indian rupee (INR)</option><option value="GBP">British pound (GBP)</option><option value="EUR">Euro (EUR)</option></select></label>
          <p className="form-help">Changing currency clears the price fields. Enter amounts in the selected currency.</p>
          <label className="form-field">{form.type === 'rent' ? 'Monthly rent' : 'Asking price'} ({form.currency || 'USD'})<input type="number" min="1" max="1000000000" value={form.regularPrice} onChange={(e) => setField('regularPrice', e.target.value)} required placeholder={form.currency === 'INR' ? 'e.g. 25000' : 'e.g. 2500'} /></label>
          <label className="editor-check"><input type="checkbox" checked={form.offer} onChange={(e) => setField('offer', e.target.checked)} /> Add a special offer</label>
          {form.offer && <label className="form-field">Offer price ({form.currency || 'USD'})<input type="number" min="1" max="1000000000" value={form.discountPrice} onChange={(e) => setField('discountPrice', e.target.value)} required placeholder="Lower than the asking price" /></label>}
          {mode === 'edit' && form.currency === undefined && <p className="form-help">This listing previously displayed prices in USD. Confirm its currency before saving.</p>}
          {form.regularPrice > 0 && <p className="form-help">Visitors will see {formatCurrency(form.regularPrice, form.currency)}{form.type === 'rent' ? ' per month' : ''}.</p>}
        </section>
      </div>
      <aside className="editor-side"><section className="editor-card"><div className="editor-card-title"><span className="editor-step">04</span><div><h2>Photos</h2><p>The first photo becomes the cover.</p></div></div>
        <div className="upload-zone"><FiUploadCloud /><strong>Add up to six photos</strong><span>JPG, PNG, WebP, AVIF, or GIF · 2 MB each</span><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" multiple onChange={(e) => setFiles(e.target.files)} aria-label="Choose property photos" /><button className="button button-outline" type="button" disabled={uploading || !files.length} onClick={uploadSelected}>{uploading ? 'Uploading photos...' : `Upload ${files.length || ''} ${files.length === 1 ? 'photo' : 'photos'}`}</button></div>
        {form.isIllustrative && <p className="form-help">The current image is illustrative. Your new photos will replace it.</p>}
        {imageError && <p className="form-error" role="alert">{imageError}</p>}
        <div className="uploaded-grid">{form.imageUrls.map((url, index) => <div className="uploaded-image" key={`${url}-${index}`}><img src={url} alt={`Property photo ${index + 1}`} onError={(e) => { e.currentTarget.src = '/property-placeholder.svg'; }} />{index === 0 && <span>Cover</span>}<button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => setForm((current) => ({ ...current, imageUrls: current.imageUrls.filter((_, i) => i !== index) }))}><FiX /></button></div>)}</div>
        {!form.imageUrls.length && <div className="photo-empty"><FiImage /> Your photos will appear here</div>}
      </section>
      <section className="editor-card"><div className="editor-card-title"><span className="editor-step">05</span><div><h2>Floor plan</h2><p>Help visitors understand the layout.</p></div></div><label className="form-field">Floor plan image (optional)<input ref={floorPlanRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" onChange={(e) => uploadFloorPlan(e.target.files?.[0])} /></label><p className="form-help">Upload a clear image under 2 MB. It will be stored in your Cloudinary real-estate folder.</p>{floorPlanUploading && <p role="status">Uploading floor plan...</p>}{form.floorPlanUrl && <div className="floor-plan-preview"><img src={form.floorPlanUrl} alt="Current floor plan" /><button type="button" className="button button-outline" onClick={() => setField('floorPlanUrl', '')}>Remove floor plan</button></div>}</section>
      <div className="editor-submit"><p>Review your details before publishing. You can edit them later.</p>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-primary" type="submit" disabled={saving || uploading || floorPlanUploading}>{saving ? 'Saving listing...' : mode === 'edit' ? 'Save changes' : 'Publish listing'}</button></div></aside>
    </form>
  </main>;
}
