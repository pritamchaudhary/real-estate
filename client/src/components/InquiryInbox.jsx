import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiMail } from 'react-icons/fi';

export default function InquiryInbox() {
  const [inquiries, setInquiries] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [updating, setUpdating] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    fetch('/api/inquiry/received', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Could not load inquiries.');
        }
        return response.json();
      })
      .then((data) => { setInquiries(data); setStatus('ready'); })
      .catch((cause) => { if (cause.name !== 'AbortError') { setError(cause.message); setStatus('error'); } });
    return () => controller.abort();
  }, [retry]);

  const markAddressed = async (id, nextStatus) => {
    setUpdating(id); setError('');
    try {
      const response = await fetch(`/api/inquiry/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: nextStatus }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not update inquiry.');
      setInquiries((current) => current.map((item) => item._id === id ? { ...item, status: nextStatus } : item));
    } catch (cause) { setError(cause.message); }
    finally { setUpdating(null); }
  };

  const newCount = inquiries.filter((item) => item.status === 'new').length;
  return <section className="account-card inquiry-inbox"><div className="account-listings-head"><div><span className="eyebrow">CONVERSATIONS</span><h2>Property inquiries</h2><p className="account-subtitle">People interested in your homes appear here. Reply using your email app.</p></div><span aria-label={`${newCount} new inquiries`}>{newCount} new</span></div>
    {status === 'loading' && <div className="account-empty">Loading inquiries...</div>}
    {status === 'error' && <div className="account-empty" role="alert"><strong>Inquiries could not be loaded</strong><p>{error}</p><button className="button button-outline" type="button" onClick={() => setRetry((count) => count + 1)}>Try again</button></div>}
    {status === 'ready' && inquiries.length === 0 && <div className="account-empty"><strong>No inquiries yet</strong><p>Messages from interested buyers and renters will appear here.</p></div>}
    {status === 'ready' && inquiries.map((item) => <article className={`inquiry-item ${item.status === 'new' ? 'is-new' : ''}`} key={item._id}><div className="inquiry-top"><div><span className="inquiry-status">{item.status === 'new' ? 'New inquiry' : 'Addressed'}</span><h3>{item.listingRef ? <Link to={`/listing/${item.listingRef._id}`}>{item.listingRef.name} <FiArrowRight /></Link> : 'Property removed'}</h3></div><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</time></div><p className="inquiry-sender">From {item.buyerRef?.username || 'Former member'}{item.buyerRef?.email && ` · ${item.buyerRef.email}`}</p><p className="inquiry-message">{item.message}</p><div className="inquiry-actions">{item.buyerRef?.email && <a className="button button-outline" href={`mailto:${item.buyerRef.email}?subject=${encodeURIComponent(`Re: ${item.listingRef?.name || 'your property inquiry'} on Pritam Estate`)}`}><FiMail /> Reply by email</a>}<button type="button" disabled={updating === item._id} onClick={() => markAddressed(item._id, item.status === 'new' ? 'addressed' : 'new')}>{updating === item._id ? 'Updating...' : item.status === 'new' ? 'Mark addressed' : 'Mark new'}</button></div></article>)}
    {status === 'ready' && error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
