import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getApiErrorMessage,
  getPublicProjects,
} from '../api/axios';

const pageSize = 12;

const statusLabels = {
  planning: 'Planning',
  in_progress: 'In progress',
  completed: 'Completed',
  on_hold: 'On hold',
};

function formatDate(value) {
  if (!value) {
    return 'Date unavailable';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
}

function ProjectLibrary() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [ordering, setOrdering] = useState('newest');
  const [page, setPage] = useState(1);
  const [projects, setProjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [count, setCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');

      try {
        const response = await getPublicProjects({
          search,
          category,
          status,
          ordering,
          page,
          page_size: pageSize,
        }, controller.signal);

        if (!controller.signal.aborted) {
          setProjects(response.results || []);
          setCategories(response.categories || []);
          setCount(response.count || 0);
          setHasNext(Boolean(response.next));
          setHasPrevious(Boolean(response.previous));
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            getApiErrorMessage(
              requestError,
              'Could not load public engineering projects.'
            )
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, category, status, ordering, page, retry]);

  const updateFilter = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch('');
    setCategory('');
    setStatus('');
    setOrdering('newest');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  return (
    <main className="public-project-library">
      <section className="public-explore-hero">
        <div className="public-container public-explore-hero-inner">
          <div>
            <p className="public-eyebrow">MechSpace project library</p>
            <h1>Explore engineering projects</h1>
            <p>
              Discover project work shared publicly by MechSpace members.
              Every project shown here has been deliberately published by its owner.
            </p>
          </div>
          <div className="public-explore-hero-note">
            <span aria-hidden="true">MS</span>
            <p>
              Public summaries only. Private workspace records and project
              sharing permissions remain separate.
            </p>
          </div>
        </div>
      </section>

      <section className="public-container public-explore-content">
        <div className="public-explore-toolbar">
          <label className="public-explore-search">
            <span>Search projects and engineers</span>
            <input
              onChange={updateFilter(setSearch)}
              placeholder="Try a project, topic, or engineer"
              type="search"
              value={search}
            />
          </label>

          <label className="public-explore-filter">
            <span>Engineering category</span>
            <select onChange={updateFilter(setCategory)} value={category}>
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>

          <label className="public-explore-filter">
            <span>Project status</span>
            <select onChange={updateFilter(setStatus)} value={status}>
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label className="public-explore-filter">
            <span>Sort by</span>
            <select onChange={updateFilter(setOrdering)} value={ordering}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
        </div>

        <div className="public-explore-results-heading">
          <div>
            <p className="public-eyebrow">Published by the community</p>
            <h2>Engineering work</h2>
          </div>
          <span aria-live="polite">
            {loading ? 'Updating projects…' : `${count} ${count === 1 ? 'project' : 'projects'}`}
          </span>
        </div>

        {error && (
          <div className="public-explore-message public-explore-error" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setRetry((value) => value + 1)}>
              Try again
            </button>
          </div>
        )}

        {loading && !projects.length ? (
          <div className="public-explore-message" aria-live="polite">
            Loading public projects…
          </div>
        ) : !error && !projects.length ? (
          <div className="public-explore-empty">
            <span aria-hidden="true">01</span>
            <h3>No matching public projects</h3>
            <p>
              Try a different search or remove one or more filters. Only
              projects their owners have published are included.
            </p>
            <button type="button" onClick={clearFilters}>Clear filters</button>
          </div>
        ) : (
          <div className={`public-explore-grid${loading ? ' is-refreshing' : ''}`}>
            {projects.map((project) => (
              <article className="public-explore-card" key={project.id}>
                <div className="public-explore-card-visual" aria-hidden="true">
                  <span>MECHSPACE / PROJECT</span>
                  <strong>{project.project_type || 'Engineering'}</strong>
                  <i />
                </div>
                <div className="public-explore-card-body">
                  <div className="public-explore-card-meta">
                    <span className="public-explore-category">
                      {project.project_type || 'Engineering'}
                    </span>
                    <span className={`public-explore-status status-${project.status}`}>
                      {statusLabels[project.status] || project.status}
                    </span>
                  </div>
                  <h3>
                    <Link to={`/explore/${project.id}`}>{project.name}</Link>
                  </h3>
                  <p className="public-explore-card-description">
                    {project.description || 'The project owner has not added a public summary.'}
                  </p>
                  <div className="public-explore-card-footer">
                    <Link
                      className="public-explore-creator"
                      to={`/engineers/${encodeURIComponent(project.creator_username)}`}
                    >
                      <span className="public-explore-creator-mark" aria-hidden="true">
                        {(project.creator_display_name || project.creator_username)
                          .slice(0, 1)
                          .toUpperCase()}
                      </span>
                      <span>
                        <strong>{project.creator_display_name}</strong>
                        <small>@{project.creator_username}</small>
                      </span>
                    </Link>
                    <time dateTime={project.created_at}>
                      {formatDate(project.created_at)}
                    </time>
                  </div>
                  <Link className="public-explore-card-link" to={`/explore/${project.id}`}>
                    View project <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        {!error && count > 0 && (
          <nav className="public-explore-pagination" aria-label="Project pages">
            <button
              disabled={!hasPrevious || loading}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              type="button"
            >
              Previous
            </button>
            <span>Page {page} of {totalPages}</span>
            <button
              disabled={!hasNext || loading}
              onClick={() => setPage((value) => value + 1)}
              type="button"
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}

export default ProjectLibrary;
