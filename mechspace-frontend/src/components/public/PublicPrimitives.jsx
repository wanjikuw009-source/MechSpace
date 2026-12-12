import { Link } from 'react-router-dom';

export function PageHero({ eyebrow, title, description, actions, aside, variant = '' }) {
  return (
    <section className={`public-page-hero${variant ? ` public-page-hero-${variant}` : ''}`}>
      <div className={`public-container public-page-hero-grid${aside ? ' has-aside' : ''}`}>
        <div className="public-page-hero-copy">
          <p className="public-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="public-page-hero-description">{description}</p>
          {actions && <div className="public-page-hero-actions">{actions}</div>}
        </div>
        {aside && <div className="public-page-hero-aside">{aside}</div>}
      </div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="public-page-section-heading">
      <div>
        {eyebrow && <p className="public-eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {description && <p className="public-page-section-description">{description}</p>}
      </div>
      {action && <div className="public-page-section-action">{action}</div>}
    </div>
  );
}

export function PageCallout({ eyebrow, title, description, linkTo, linkText }) {
  return (
    <section className="public-page-callout">
      <div className="public-container public-page-callout-inner">
        <div>
          <p className="public-eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <Link className="public-button public-button-light" to={linkTo}>
          {linkText}
          <span aria-hidden="true">↗</span>
        </Link>
      </div>
      <span className="public-page-callout-mark" aria-hidden="true">M.</span>
    </section>
  );
}

export function ServiceIcon({ name }) {
  const iconContent = {
    calculator: (
      <>
        <rect x="4" y="2.75" width="16" height="18.5" rx="2" />
        <path d="M8 7h8M8 11h1m3 0h1m3 0h.01M8 15h1m3 0h1m3 0h.01M8 18.5h1m3 0h1m3 0h.01" />
      </>
    ),
    workspace: (
      <>
        <path d="m3 17 6-6 4 4 8-9" />
        <path d="M15 6h6v6M4 21h16" />
        <circle cx="9" cy="11" r="1.25" />
        <circle cx="13" cy="15" r="1.25" />
      </>
    ),
    projects: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M3 9h18M8 4v5m8-5v5M7 13h3m4 0h3m-10 4h3m4 0h3" />
      </>
    ),
    collaboration: (
      <>
        <circle cx="8" cy="8" r="3" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M2.75 20c.5-3.1 2.45-4.75 5.25-4.75S12.75 16.9 13.25 20m1.1-4.45c2.6-.7 5.8.65 6.9 3.9" />
      </>
    ),
  }[name];

  return (
    <svg
      aria-hidden="true"
      className="public-service-icon"
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
      viewBox="0 0 24 24"
    >
      {iconContent}
    </svg>
  );
}

export function EngineeringPhoto({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fetchPriority,
}) {
  return (
    <img
      alt={alt}
      className={`public-engineering-photo ${className}`}
      decoding="async"
      fetchPriority={fetchPriority}
      loading={loading}
      src={src}
    />
  );
}
