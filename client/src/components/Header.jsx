import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiMenu, FiSearch, FiX } from 'react-icons/fi';
import { useSavedListings } from '../utils/useSavedListings';

export default function Header() {
  const { currentUser } = useSelector((state) => state.user);
  const { savedIds } = useSavedListings();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const activeType = new URLSearchParams(location.search).get('type');
  useEffect(() => { setMenuOpen(false); }, [location.pathname, location.search]);
  const search = (event) => {
    event.preventDefault();
    navigate('/search?searchTerm=' + encodeURIComponent(searchTerm.trim()));
    setMenuOpen(false);
  };
  return <header className="site-header"><div className="site-header-inner container">
    <Link to="/" className="brand" onClick={() => setMenuOpen(false)} aria-label="Pritam Estate home"><span className="brand-mark">P<span>.</span></span><span className="brand-copy"><span className="brand-title">Pritam <span className="brand-accent">Estate</span></span><small>FIND YOUR PLACE</small></span></Link>
    <nav className={'main-nav ' + (menuOpen ? 'is-open' : '')} aria-label="Main navigation">
      <NavLink to="/" end onClick={() => setMenuOpen(false)}>Home</NavLink>
      <Link to="/search?type=sale" className={location.pathname === '/search' && activeType === 'sale' ? 'active' : ''} onClick={() => setMenuOpen(false)}>Buy</Link>
      <Link to="/search?type=rent" className={location.pathname === '/search' && activeType === 'rent' ? 'active' : ''} onClick={() => setMenuOpen(false)}>Rent</Link>
      <NavLink to="/ai-match" onClick={() => setMenuOpen(false)}>AI Match</NavLink>
      <NavLink to="/saved" onClick={() => setMenuOpen(false)}>Saved {savedIds.length > 0 && <span className="saved-count" aria-label={`${savedIds.length} saved homes`}>{savedIds.length}</span>}</NavLink>
      <NavLink to="/about" onClick={() => setMenuOpen(false)}>About</NavLink>
      <form className="mobile-search" onSubmit={search}><input aria-label="Search properties" placeholder="Search properties" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /><button aria-label="Submit search"><FiSearch /></button></form>
      <Link className="mobile-account" to={currentUser ? '/profile' : '/sign-in'} onClick={() => setMenuOpen(false)}>{currentUser ? 'My account' : 'Sign in'}</Link>
    </nav>
    <div className="header-actions"><form className="header-search" onSubmit={search}><FiSearch aria-hidden="true" /><input aria-label="Search properties" placeholder="Search properties..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /></form><Link className="account-link" to={currentUser ? '/profile' : '/sign-in'}>{currentUser ? <><img src={currentUser.avatar || '/profile-placeholder.svg'} alt="" onError={(event) => { event.currentTarget.src = '/profile-placeholder.svg'; }} /> <span>My account</span></> : 'Sign in'}</Link><button className="menu-toggle" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <FiX /> : <FiMenu />}</button></div>
  </div></header>;
}
