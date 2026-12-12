import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiMenu, FiSearch, FiX } from 'react-icons/fi';

export default function Header() {
  const { currentUser } = useSelector((state) => state.user);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();
  const search = (event) => {
    event.preventDefault();
    navigate('/search?searchTerm=' + encodeURIComponent(searchTerm.trim()));
    setMenuOpen(false);
  };
  return <header className="site-header"><div className="site-header-inner container">
    <Link to="/" className="brand" onClick={() => setMenuOpen(false)} aria-label="Pritam Estate home"><span className="brand-mark">P<span>.</span></span><span>pritam<span className="brand-accent">estate</span></span></Link>
    <nav className={'main-nav ' + (menuOpen ? 'is-open' : '')} aria-label="Main navigation">
      <NavLink to="/" end onClick={() => setMenuOpen(false)}>Home</NavLink>
      <NavLink to="/search?type=sale" onClick={() => setMenuOpen(false)}>Buy</NavLink>
      <NavLink to="/search?type=rent" onClick={() => setMenuOpen(false)}>Rent</NavLink>
      <NavLink to="/about" onClick={() => setMenuOpen(false)}>About</NavLink>
      <form className="mobile-search" onSubmit={search}><input aria-label="Search properties" placeholder="Search properties" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /><button aria-label="Submit search"><FiSearch /></button></form>
      <Link className="mobile-account" to={currentUser ? '/profile' : '/sign-in'} onClick={() => setMenuOpen(false)}>{currentUser ? 'My account' : 'Sign in'}</Link>
    </nav>
    <div className="header-actions"><form className="header-search" onSubmit={search}><FiSearch aria-hidden="true" /><input aria-label="Search properties" placeholder="Search properties..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /></form><Link className="account-link" to={currentUser ? '/profile' : '/sign-in'}>{currentUser ? <><img src={currentUser.avatar} alt="" /> <span>My account</span></> : 'Sign in'}</Link><button className="menu-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <FiX /> : <FiMenu />}</button></div>
  </div></header>;
}
