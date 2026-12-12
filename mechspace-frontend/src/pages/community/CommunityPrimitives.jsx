import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

import { getApiErrorMessage, reportEngineeringCommunityContent } from '../../api/axios';

export function CommunityNavigation({ current }) {
  const links = [
    ['Activity', '/community', 'feed'],
    ['Engineers', '/community/engineers', 'engineers'],
    ['Groups', '/groups', 'groups'],
    ['Tutorials', '/tutorials', 'tutorials'],
    ['Notifications', '/notifications', 'notifications'],
  ];

  return (
    <nav aria-label="Community navigation" className="community-subnav">
      {links.map(([label, path, key]) => (
        <NavLink
          aria-current={current === key ? 'page' : undefined}
          className={current === key ? 'is-current' : ''}
          key={key}
          to={path}
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export function CommunityHero({ eyebrow = 'MechSpace Community', title, description, aside }) {
  return (
    <header className="community-hero">
      <div className="community-shell community-hero-inner">
        <div>
          <p className="community-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {aside && <div className="community-hero-aside">{aside}</div>}
      </div>
    </header>
  );
}

export function CommunityFrame({ current, children }) {
  return (
    <main className="engineering-community-page" id="main-content">
      <CommunityNavigation current={current} />
      {children}
    </main>
  );
}

export function CommunityPagination({ count, page, pageSize = 20, onChange }) {
  const pageCount = Math.ceil((count || 0) / pageSize);
  if (pageCount <= 1) {
    return null;
  }
  return (
    <nav aria-label="Community pages" className="community-pagination">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)} type="button">
        Previous
      </button>
      <span>Page {page} of {pageCount}</span>
      <button
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
        type="button"
      >
        Next
      </button>
    </nav>
  );
}

export function CommunityState({ error, loading, empty, retry }) {
  if (loading) {
    return (
      <div aria-live="polite" className="community-state">
        <span aria-hidden="true" className="community-loader" />
        Loading community content…
      </div>
    );
  }
  if (error) {
    return (
      <div className="community-state community-state-error" role="alert">
        <strong>We could not load this page.</strong>
        <span>{error}</span>
        {retry && <button onClick={retry} type="button">Try again</button>}
      </div>
    );
  }
  if (empty) {
    return (
      <div className="community-state community-state-empty">
        <span aria-hidden="true" className="community-empty-mark">M</span>
        <h2>Nothing to show yet</h2>
        <p>Try changing your search or explore another part of the community.</p>
      </div>
    );
  }
  return null;
}

export function EngineerCard({ engineer }) {
  return (
    <article className="community-engineer-card">
      <span className="community-engineer-avatar" aria-hidden="true">
        {(engineer.display_name || engineer.username).slice(0, 1).toUpperCase()}
      </span>
      <div className="community-engineer-copy">
        <h3>
          <Link to={`/engineers/${encodeURIComponent(engineer.username)}`}>
            {engineer.display_name || engineer.username}
          </Link>
        </h3>
        <p>@{engineer.username}</p>
        {engineer.headline && <small>{engineer.headline}</small>}
      </div>
    </article>
  );
}

export function ReportForm({ targetId, targetType, onClose }) {
  const [reason, setReason] = useState('other');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await reportEngineeringCommunityContent({
        target_type: targetType,
        target_id: targetId,
        reason,
        details,
      });
      setSent(true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not submit this report.'));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return <p className="community-success" role="status">Thank you. This content has been sent for review.</p>;
  }

  return (
    <form className="community-report-form" onSubmit={submit}>
      <label>
        Reason
        <select onChange={(event) => setReason(event.target.value)} value={reason}>
          <option value="spam">Spam</option>
          <option value="abuse">Abusive or harmful content</option>
          <option value="unsafe">Unsafe engineering content</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label>
        Details
        <textarea
          maxLength={1000}
          onChange={(event) => setDetails(event.target.value)}
          rows={3}
          value={details}
        />
      </label>
      {error && <p className="community-inline-error" role="alert">{error}</p>}
      <div className="community-inline-actions">
        {onClose && (
          <button className="community-text-button" onClick={onClose} type="button">
            Cancel
          </button>
        )}
        <button className="community-button community-button-primary" disabled={busy} type="submit">
          {busy ? 'Sending…' : 'Send report'}
        </button>
      </div>
    </form>
  );
}

