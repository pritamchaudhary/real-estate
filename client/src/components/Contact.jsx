import { useState } from 'react';
import { FiSend } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { signOutUserSuccess } from '../redux/user/userSlice';

/* eslint-disable react/prop-types */
export default function Contact({ listing }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const send = async (event) => {
    event.preventDefault();
    setSending(true); setError('');
    try {
      const response = await fetch('/api/inquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ listingId: listing._id, message }) });
      if (response.status === 401 || response.status === 403) {
        navigate('/sign-in', { state: { from: `/listing/${listing._id}`, sessionExpired: true }, replace: true });
        dispatch(signOutUserSuccess());
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Your inquiry could not be sent.');
      setSent(true);
    } catch (cause) { setError(cause.message); }
    finally { setSending(false); }
  };
  if (sent) return <div className="contact-form"><h3>Inquiry sent</h3><p role="status">The owner can now read your message in their Pritam Estate inbox. They may reply using your account email.</p></div>;
  return <form className="contact-form" onSubmit={send}><h3>Ask about this home</h3><p>Your message goes to the owner&apos;s Pritam Estate inbox. They can reply to your account email.</p><label htmlFor="owner-message">Your message</label><textarea id="owner-message" rows="4" minLength={20} maxLength={2000} required value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Hello, I would like to arrange a viewing. Is this property still available?" /><small>{message.trim().length}/2000 characters · minimum 20</small>{error && <p className="form-error" role="alert">{error}</p>}<button type="submit" className="button button-primary contact-button" disabled={sending || message.trim().length < 20}><FiSend /> {sending ? 'Sending...' : 'Send inquiry'}</button></form>;
}
