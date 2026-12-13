import { Link } from 'react-router-dom';

export default function Footer() {
  return <footer className="site-footer"><div className="container">
    <div className="footer-top"><div className="footer-brand"><Link to="/" className="brand"><span className="brand-mark">P<span>.</span></span><span className="brand-copy"><span className="brand-title">Pritam <span className="brand-accent">Estate</span></span><small>FIND YOUR PLACE</small></span></Link><p>Thoughtful spaces for your next chapter. Browse, compare, and connect with confidence.</p></div>
      <nav className="footer-links" aria-label="Footer navigation"><Link to="/search">Explore homes</Link><Link to="/search?type=sale">Buy</Link><Link to="/search?type=rent">Rent</Link><Link to="/ai-match">AI Match</Link><Link to="/saved">Saved homes</Link><Link to="/about">Our story</Link><Link to="/create-listing">List a property</Link></nav>
    </div>
    <div className="footer-bottom">© {new Date().getFullYear()} Pritam Estate. Find where you belong. <span>Portfolio showcase; property details and imagery are representative.</span></div>
  </div></footer>;
}
