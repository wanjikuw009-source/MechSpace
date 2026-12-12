import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { getApiErrorMessage, getEngineeringTutorials } from '../../api/axios';
import {
  CommunityFrame,
  CommunityHero,
  CommunityPagination,
  CommunityState,
} from './CommunityPrimitives';
import { formatCommunityDate, tutorialCategories } from './communityData';
import './Community.css';

function TutorialLibrary({ currentUser }) {
  const [filters, setFilters] = useState({ search: '', category: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      getEngineeringTutorials({ ...filters, page }, controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) {
            setResult(data);
          }
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) {
            setError(getApiErrorMessage(requestError, 'Could not load tutorials.'));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 140);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filters, page]);

  const tutorials = result?.results || [];

  return (
    <CommunityFrame current="tutorials">
      <CommunityHero
        aside={(
          <div className="community-hero-note">
            <span>Practical engineering knowledge</span>
            <strong>Learn from clear, technically focused walkthroughs.</strong>
            <p>Only tutorials their authors have published are visible to everyone.</p>
          </div>
        )}
        description="Browse member-authored learning materials in CAD, design, calculations, manufacturing and related fields."
        title="Engineering tutorials"
      />
      <section className="community-content community-shell">
        <div className="community-heading-row">
          <div>
            <p className="community-eyebrow">Technical learning library</p>
            <h2>Explore tutorials</h2>
          </div>
          {currentUser ? (
            <Link className="community-button community-button-primary" to="/tutorials/create">
              Write a tutorial
            </Link>
          ) : (
            <Link className="community-button community-button-outline" to="/login">
              Sign in to publish
            </Link>
          )}
        </div>
        <form className="community-filters" onSubmit={(event) => event.preventDefault()}>
          <label className="community-search-field">
            <span className="community-visually-hidden">Search tutorials</span>
            <span aria-hidden="true">⌕</span>
            <input
              maxLength={100}
              onChange={(event) => {
                setFilters((current) => ({ ...current, search: event.target.value }));
                setPage(1);
              }}
              placeholder="Search tutorial titles, descriptions or authors"
              type="search"
              value={filters.search}
            />
          </label>
          <label>
            <span className="community-visually-hidden">Filter by tutorial category</span>
            <select
              onChange={(event) => {
                setFilters((current) => ({ ...current, category: event.target.value }));
                setPage(1);
              }}
              value={filters.category}
            >
              <option value="">All tutorial categories</option>
              {tutorialCategories.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        </form>
        <CommunityState
          empty={!loading && !error && tutorials.length === 0}
          error={error}
          loading={loading}
        />
        {!loading && !error && tutorials.length > 0 && (
          <div className="community-tutorial-grid">
            {tutorials.map((tutorial) => (
              <article className="community-tutorial-card" key={tutorial.id}>
                {tutorial.cover_url && (
                  <img alt="" className="community-card-cover" loading="lazy" src={tutorial.cover_url} />
                )}
                <div className="community-tutorial-card-topline">
                  <span className="community-category">{tutorial.category_label}</span>
                  {tutorial.publication_status === 'draft' && (
                    <span className="community-draft-label">Your draft</span>
                  )}
                </div>
                <h3><Link to={`/tutorials/${tutorial.id}`}>{tutorial.title}</Link></h3>
                <p>{tutorial.description}</p>
                <div className="community-tutorial-byline">
                  <Link to={`/engineers/${encodeURIComponent(tutorial.author_username)}`}>
                    {tutorial.author_display_name}
                  </Link>
                  <time dateTime={tutorial.created_at}>{formatCommunityDate(tutorial.created_at)}</time>
                </div>
                <div className="community-tutorial-footer">
                  <span>{tutorial.like_count} useful votes</span>
                  <Link className="community-card-link" to={`/tutorials/${tutorial.id}`}>Read tutorial →</Link>
                </div>
              </article>
            ))}
          </div>
        )}
        <CommunityPagination count={result?.count} onChange={setPage} page={page} />
      </section>
    </CommunityFrame>
  );
}

export default TutorialLibrary;
