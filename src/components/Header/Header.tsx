import { Link, useLocation } from 'react-router-dom';

const Header = () => {
  const monitor = useLocation().pathname.indexOf('/monitor') === 0;
  return (
    <header className="app-header">
      <Link className="brand" to="/" aria-label="Workflow Designer home">
        <span className="brand-mark" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="6" height="5" rx="1" /><rect x="15" y="15" width="6" height="5" rx="1" /><path d="M9 6.5h4a2 2 0 0 1 2 2v6.5" /></svg>
        </span>
        <span className="brand-name">Workflow Designer</span>
      </Link>
      <span className="spacer" />
      <nav className="app-nav" aria-label="Main">
        <Link to="/" aria-current={monitor ? undefined : 'page'}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>Templates
        </Link>
        <Link to="/monitor" aria-current={monitor ? 'page' : undefined}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h4l2.5-6 5 12 2.5-6H21" /></svg>Monitor
        </Link>
      </nav>
    </header>
  );
};

export default Header;
