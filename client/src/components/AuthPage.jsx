import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { FiArrowRight, FiEye, FiEyeOff, FiHome, FiKey, FiSearch } from 'react-icons/fi';
import { signInStart, signInSuccess, SignInFailure } from '../redux/user/userSlice';
import OAuth from './OAuth';
import { mergeGuestSaved } from '../utils/savedListings';

/* eslint-disable react/prop-types */
export default function AuthPage({ mode }) {
  const signup = mode === 'signup';
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/profile';
  const dispatch = useDispatch();
  const [params] = useSearchParams();
  const [fields, setFields] = useState({ username: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const update = (name, value) => setFields((current) => ({ ...current, [name]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    if (!signup) dispatch(signInStart());
    try {
      const response = await fetch(`/api/auth/${signup ? 'signup' : 'signin'}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(signup ? fields : { email: fields.email, password: fields.password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Please try again.');
      if (signup) navigate('/sign-in?created=1');
      else { dispatch(signInSuccess(await mergeGuestSaved(data))); navigate(redirectTo); }
    } catch (cause) {
      setError(cause.message);
      if (!signup) dispatch(SignInFailure(cause.message));
    } finally { setLoading(false); }
  };

  return <main className="auth-page container"><div className="auth-shell"><div className="auth-panel">
    <Link to="/" className="auth-back">← Back to Pritam Estate</Link>
    <span className="eyebrow">{signup ? 'JOIN THE COMMUNITY' : 'WELCOME BACK'}</span>
    <h1>{signup ? 'A new place starts here.' : 'Welcome home.'}</h1>
    <p className="auth-intro">{signup ? 'Create an account to list a property and connect with people looking for their next home.' : 'Sign in to manage your listings and reach out about homes you love.'}</p>
    {params.get('created') === '1' && !signup && <p className="form-success" role="status">Account created. You can sign in now.</p>}
    {location.state?.sessionExpired && !signup && <p className="form-error" role="alert">Your session has expired. Sign in again to continue.</p>}
    <form onSubmit={submit} className="auth-form">
      {signup && <label className="form-field">Your name<input type="text" value={fields.username} onChange={(e) => update('username', e.target.value)} autoComplete="username" required minLength={2} placeholder="How should we call you?" /></label>}
      <label className="form-field">Email address<input type="email" value={fields.email} onChange={(e) => update('email', e.target.value)} autoComplete="email" required placeholder="you@example.com" /></label>
      <label className="form-field">Password<span className="password-field"><input type={showPassword ? 'text' : 'password'} value={fields.password} onChange={(e) => update('password', e.target.value)} autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 8 : undefined} placeholder={signup ? 'At least 8 characters' : 'Enter your password'} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <FiEyeOff /> : <FiEye />}</button></span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary auth-submit" disabled={loading}>{loading ? 'Please wait...' : signup ? 'Create account' : 'Sign in'} <FiArrowRight /></button>
    </form>
    <div className="auth-divider"><span>or continue with</span></div>
    <OAuth onError={setError} redirectTo={redirectTo} />
    <p className="auth-switch">{signup ? 'Already have an account?' : 'New to Pritam Estate?'} <Link to={signup ? '/sign-in' : '/sign-up'}>{signup ? 'Sign in' : 'Create an account'}</Link></p>
  </div><aside className="auth-story"><div className="auth-story-overlay"><span className="eyebrow">PRITAM ESTATE</span><h2>Good places.<br />Better beginnings.</h2><p>Your next move begins with a place you can picture yourself in.</p><div className="auth-story-points"><span><FiSearch /> Discover homes</span><span><FiHome /> Share a property</span><span><FiKey /> Make your move</span></div></div></aside></div></main>;
}
