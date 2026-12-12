import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

import '../../pages/PublicHome.css';
import './PublicPages.css';

const navigationLinks = [
  ['Home', '/'],
  ['About', '/about'],
  ['Services', '/services'],
  ['Engineering Projects', '/engineering-projects'],
  ['Explore', '/explore'],
  ['CAD Library', '/cad-library'],
  ['Community', '/community'],
  ['Groups', '/groups'],
  ['Tutorials', '/tutorials'],
  ['Questions', '/questions'],
  ['Challenges', '/challenges'],
  ['Resources', '/resources'],
  ['News', '/news'],
  ['Contact', '/contact'],
];

const pageMetadata = {
  '/': {
    title: 'MechSpace | Engineering Beyond Boundaries',
    description:
      'A focused digital workspace for mechanical engineering ideas, calculations and projects.',
  },
  '/about': {
    title: 'About MechSpace | Engineering Beyond Boundaries',
    description:
      'Learn about MechSpace, its mission, vision and the engineering community it is designed to serve.',
  },
  '/services': {
    title: 'Engineering Services | MechSpace',
    description:
      'Explore MechSpace calculators, project workspaces, engineering project management and collaboration tools.',
  },
  '/engineering-projects': {
    title: 'Engineering Projects | MechSpace',
    description:
      'Browse clearly identified demonstration engineering project themes across mechanical disciplines.',
  },
  '/explore': {
    title: 'Explore Engineering Projects | MechSpace',
    description:
      'Search and explore engineering projects that MechSpace members have chosen to publish publicly.',
  },
  '/cad-library': {
    title: 'CAD Model Library | MechSpace',
    description:
      'Browse engineering CAD models and upload your own models to the MechSpace library.',
  },
  '/community': {
    title: 'Engineering Community | MechSpace',
    description:
      'Explore public engineering activity, join technical groups and share tutorials.',
  },
  '/groups': {
    title: 'Engineering Groups | MechSpace',
    description:
      'Browse and join engineering groups for focused technical discussion.',
  },
  '/tutorials': {
    title: 'Engineering Tutorials | MechSpace',
    description:
      'Explore member-published engineering tutorials and practical technical guides.',
  },
  '/notifications': {
    title: 'Community Notifications | MechSpace',
    description: 'Review updates from your MechSpace engineering community.',
  },
  '/community/engineers': {
    title: 'Find Engineers | MechSpace',
    description: 'Discover MechSpace engineers by name, username or technical headline.',
  },
  '/questions': {
    title: 'Engineering Community Q&A | MechSpace',
    description:
      'Ask engineering questions, share answers and learn with the MechSpace community.',
  },
  '/challenges': {
    title: 'Engineering Challenges | MechSpace',
    description:
      'Put your engineering knowledge into practice with public MechSpace design challenges.',
  },
  '/resources': {
    title: 'Engineering Resources | MechSpace',
    description:
      'Explore demonstration guides, learning topics and technical reference outlines from MechSpace.',
  },
  '/news': {
    title: 'News and Announcements | MechSpace',
    description:
      'See the MechSpace news page, with sample entries clearly identified until verified announcements are available.',
  },
  '/contact': {
    title: 'Contact MechSpace',
    description:
      'Contact MechSpace or preview a message using the non-transmitting contact form.',
  },
  '/login': {
    title: 'Login | MechSpace',
    description: 'Sign in to your private MechSpace engineering workspace.',
  },
  '/register': {
    title: 'Create an Account | MechSpace',
    description: 'Create a MechSpace account for your engineering workspace.',
  },
  '/engineers': {
    title: 'Engineer Portfolio | MechSpace',
    description:
      'Explore a MechSpace member profile and projects they have chosen to publish.',
  },
};

function BrandMark() {
  return (
    <span className="public-brand-mark" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

function userInitials(user) {
  const username = user?.username?.trim() || 'Member';
  const displayName = user?.display_name?.trim();
  const parts = (displayName || username).split(/\s+/).filter(Boolean).slice(0, 2);

  return (parts.map((part) => part[0]).join('') || username.slice(0, 2)).toUpperCase();
}

function PublicAccountActions({ checkingAuth, onNavigate, user }) {
  if (checkingAuth) {
    return null;
  }

  if (user) {
    const username = user.username || 'Member';

    return (
      <>
        <Link
          aria-label={`View @${username}'s profile`}
          className="public-account-profile"
          onClick={onNavigate}
          title={`View @${username}'s profile`}
          to="/profile"
        >
          <span aria-hidden="true" className="public-account-avatar">
            {userInitials(user)}
          </span>
          <span className="public-account-username">@{username}</span>
        </Link>
        <Link
          className="public-button public-button-primary public-workspace-link"
          onClick={onNavigate}
          to="/dashboard"
        >
          Engineering Workspace
        </Link>
      </>
    );
  }

  return (
    <>
      <Link className="public-login-link" onClick={onNavigate} to="/login">
        Login
      </Link>
      <Link
        className="public-button public-button-primary"
        onClick={onNavigate}
        to="/register"
      >
        Sign Up
      </Link>
    </>
  );
}

function PublicHeader({ checkingAuth, user }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <a className="public-skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="public-header">
        <div className="public-container public-header-inner">
          <Link
            aria-label="MechSpace home"
            className="public-brand"
            onClick={closeMenu}
            to="/"
          >
            <BrandMark />
            <span className="public-brand-copy">
              <strong>MechSpace</strong>
              <small>ENGINEERING BEYOND BOUNDARIES</small>
            </span>
          </Link>

          <button
            aria-controls="public-primary-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={`public-menu-toggle${menuOpen ? ' is-open' : ''}`}
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            <span />
            <span />
            <span />
          </button>

          <nav
            aria-label="Primary navigation"
            className={`public-navigation${menuOpen ? ' is-open' : ''}`}
            id="public-primary-navigation"
          >
            {navigationLinks.map(([label, path]) => (
              <NavLink
                end={path === '/'}
                key={path}
                onClick={closeMenu}
                to={path}
              >
                {label}
              </NavLink>
            ))}

            <div className="public-mobile-actions">
              <PublicAccountActions
                checkingAuth={checkingAuth}
                onNavigate={closeMenu}
                user={user}
              />
            </div>
          </nav>

          <div className="public-header-actions">
            <PublicAccountActions checkingAuth={checkingAuth} user={user} />
          </div>
        </div>
      </header>
    </>
  );
}

function PublicFooter({ checkingAuth, user }) {
  return (
    <footer className="public-footer">
      <div className="public-container">
        <div className="public-footer-main">
          <div className="public-footer-about">
            <Link aria-label="MechSpace home" className="public-brand" to="/">
              <BrandMark />
              <span className="public-brand-copy">
                <strong>MechSpace</strong>
                <small>ENGINEERING BEYOND BOUNDARIES</small>
              </span>
            </Link>
            <p>
              A focused digital workspace for mechanical engineering ideas,
              calculations and projects.
            </p>
          </div>

          <div className="public-footer-column">
            <h2>Explore</h2>
            {navigationLinks.slice(1).map(([label, path]) => (
              <Link key={path} to={path}>{label}</Link>
            ))}
          </div>

          <div className="public-footer-column">
            <h2>Workspace</h2>
            <Link to="/calculators">Engineering calculators</Link>
            <Link to="/projects">Private projects</Link>
            {user ? (
              <>
                <Link to="/profile">My profile</Link>
                <Link to="/dashboard">Engineering Workspace</Link>
              </>
            ) : !checkingAuth && (
              <>
                <Link to="/login">Login</Link>
                <Link to="/register">Create an account</Link>
              </>
            )}
          </div>

          <div className="public-footer-column public-footer-contact">
            <h2>Get in touch</h2>
            <p>Questions, ideas or feedback?</p>
            <Link className="public-footer-contact-link" to="/contact">
              Visit our contact page
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>

        <div className="public-footer-bottom">
          <span>© {new Date().getFullYear()} MechSpace</span>
          <span>Engineering beyond boundaries.</span>
        </div>
      </div>
    </footer>
  );
}

function PublicLayout({ checkingAuth, user }) {
  const location = useLocation();

  useEffect(() => {
    const metadata = location.pathname.startsWith('/engineers/')
      ? pageMetadata['/engineers']
      : location.pathname.startsWith('/community/engineers')
        ? pageMetadata['/community/engineers']
        : location.pathname.startsWith('/community')
          ? pageMetadata['/community']
      : location.pathname.startsWith('/cad-library')
        ? pageMetadata['/cad-library']
      : location.pathname.startsWith('/groups')
        ? pageMetadata['/groups']
        : location.pathname.startsWith('/tutorials')
          ? pageMetadata['/tutorials']
          : location.pathname.startsWith('/notifications')
            ? pageMetadata['/notifications']
      : location.pathname.startsWith('/explore/')
        ? pageMetadata['/explore']
        : location.pathname.startsWith('/questions')
          ? pageMetadata['/questions']
            : location.pathname.startsWith('/challenges')
              ? pageMetadata['/challenges']
          : pageMetadata[location.pathname] || pageMetadata['/'];
    document.title = metadata.title;

    let description = document.querySelector('meta[name="description"]');
    if (!description) {
      description = document.createElement('meta');
      description.name = 'description';
      document.head.appendChild(description);
    }

    description.content = metadata.description;
  }, [location.pathname]);

  return (
    <div className="public-site">
      <PublicHeader checkingAuth={checkingAuth} user={user} />
      <Outlet />
      <PublicFooter checkingAuth={checkingAuth} user={user} />
    </div>
  );
}

export default PublicLayout;
