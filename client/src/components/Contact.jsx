import { useEffect, useState } from 'react';
import { FiCopy, FiMail } from 'react-icons/fi';

/* eslint-disable react/prop-types */
export default function Contact({ listing }) {
  const [owner, setOwner] = useState(null);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/user/${listing.userRef}`, { signal: controller.signal })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Owner unavailable'); return data; })
      .then((data) => { setOwner(data); setStatus('ready'); })
      .catch((error) => { if (error.name !== 'AbortError') setStatus('error'); });
    return () => controller.abort();
  }, [listing.userRef]);
  const copyEmail = async () => {
    try { await navigator.clipboard.writeText(owner.email); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { setCopied(false); }
  };
  if (status === 'loading') return <p>Finding the listing owner...</p>;
  if (status === 'error') return <p role="alert">Owner contact details could not be loaded. Please try again.</p>;
  const mailto = `mailto:${owner.email}?subject=${encodeURIComponent('Regarding ' + listing.name)}&body=${encodeURIComponent(message.trim())}`;
  return <div className="contact-form"><h3>Ask {owner.username} about this home</h3><p>Share a little about your interest. Your email app will open with this message ready to send.</p><label htmlFor="owner-message">Your message</label><textarea id="owner-message" rows="4" maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Hello, I would love to learn more about this property..." /><a href={message.trim() ? mailto : undefined} aria-disabled={!message.trim()} onClick={(event) => { if (!message.trim()) event.preventDefault(); }} className={`button button-primary contact-button ${!message.trim() ? 'is-disabled' : ''}`}><FiMail /> Open email app</a><button type="button" className="contact-copy" onClick={copyEmail}><FiCopy /> {copied ? 'Email copied' : 'Copy owner email'}</button></div>;
}
