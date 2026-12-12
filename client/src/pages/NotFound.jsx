import { Link } from 'react-router-dom';
import { FiArrowRight, FiHome } from 'react-icons/fi';

export default function NotFound() {
  return <main className="container not-found"><span className="not-found-icon"><FiHome /></span><span className="eyebrow">PAGE NOT FOUND</span><h1>This place isn&apos;t on the map.</h1><p>The link may have moved. Let&apos;s find you a place that feels like home.</p><Link className="button button-primary" to="/search">Browse homes <FiArrowRight /></Link></main>;
}
