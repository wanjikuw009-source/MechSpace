import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getApiErrorMessage,
  getCADModels,
} from '../../api/axios';
import { PageHero } from '../../components/public/PublicPrimitives';
import {
  cadCategories,
  formatCADDate,
  isMechSpaceDemonstration,
} from './cadData';
import './CADLibrary.css';

const pageSize = 20;

function CADModelCard({ model }) {
  return (
    <article className="cad-model-card">
      <div className={`cad-model-card-plate format-${model.file_format?.toLowerCase() || 'cad'}`}>
        <span className="cad-model-plate-kicker">MECHSPACE / CAD FILE</span>
        <strong>{model.file_format || 'CAD'}</strong>
        <span className="cad-model-plate-rule" aria-hidden="true" />
        <span className="cad-model-plate-note">Technical model</span>
      </div>
      <div className="cad-model-card-content">
        <div className="cad-model-card-topline">
          <span className="cad-model-category">{model.category_label}</span>
          {isMechSpaceDemonstration(model) && (
            <span className="cad-model-demo-badge">MechSpace Demonstration</span>
          )}
          {model.visibility === 'private' && (
            <span className="cad-model-visibility">Private</span>
          )}
        </div>
        <h3>
          <Link to={`/cad-library/${model.id}`}>{model.title}</Link>
        </h3>
        <p className="cad-model-card-description">
          {model.description || 'No description provided.'}
        </p>
        <div className="cad-model-card-meta">
          <Link
            className="cad-model-creator"
            to={`/engineers/${encodeURIComponent(model.owner_username)}`}
          >
            <span className="cad-model-creator-mark" aria-hidden="true">
              {model.owner_username.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>@{model.owner_username}</strong>
              <small>Model contributor</small>
            </span>
          </Link>
          <span className="cad-model-card-date">
            <small>Added</small>
            <time dateTime={model.created_at}>{formatCADDate(model.created_at)}</time>
          </span>
        </div>
        <Link className="cad-model-card-link" to={`/cad-library/${model.id}`}>
          View model details <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

function CADModelGrid({ models, refreshing = false }) {
  return (
    <div className={`cad-model-grid${refreshing ? ' is-refreshing' : ''}`}>
      {models.map((model) => <CADModelCard key={model.id} model={model} />)}
    </div>
  );
}

function CADLibrary({ currentUser }) {
  const [filters, setFilters] = useState({ search: '', category: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');

      try {
        const data = await getCADModels({
          ...filters,
          page,
          page_size: pageSize,
        }, controller.signal);
        if (!controller.signal.aborted) {
          setResult(data);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Could not load CAD models.'));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filters, page, retry]);

  const models = result?.results || [];
  const publicModels = models.filter((model) => model.visibility === 'public');
  const privateModels = models.filter((model) => model.visibility === 'private');
  const totalPages = result ? Math.ceil(result.count / pageSize) : 0;

  const updateFilter = (key) => (event) => {
    setFilters((current) => ({ ...current, [key]: event.target.value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({ search: '', category: '' });
    setPage(1);
  };

  return (
    <main className="cad-library-page" id="main-content">
      <PageHero
        actions={(
          <Link className="public-button public-button-primary" to="/cad-library/upload">
            Upload a model <span aria-hidden="true">↗</span>
          </Link>
        )}
        aside={(
          <div className="cad-library-hero-panel">
            <span className="cad-library-hero-label">Supported exchange formats</span>
            <div className="cad-library-format-list">
              {['STL', 'GLB', 'GLTF', 'STEP', 'STP'].map((format, index) => (
                <span key={format}>
                  <small>0{index + 1}</small>
                  <strong>{format}</strong>
                </span>
              ))}
            </div>
            <p>Browse owner-published engineering files. Downloads follow each model owner’s settings.</p>
          </div>
        )}
        description="Explore practical CAD files shared by the MechSpace engineering community. Public models appear here only after their owner publishes them."
        eyebrow="MechSpace Engineering Resources"
        title="CAD Model Library"
        variant="cad-library"
      />

      <section className="cad-library-content public-container">
        <form
          className="cad-library-filters"
          onSubmit={(event) => event.preventDefault()}
          role="search"
        >
          <label className="cad-library-search">
            <span>Search models</span>
            <input
              maxLength={200}
              onChange={updateFilter('search')}
              placeholder="Search model titles, descriptions or tags"
              type="search"
              value={filters.search}
            />
          </label>
          <label className="cad-library-category-filter">
            <span>Engineering category</span>
            <select onChange={updateFilter('category')} value={filters.category}>
              <option value="">All categories</option>
              {cadCategories.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        </form>

        <div className="cad-library-section-heading">
          <div>
            <p className="cad-library-eyebrow">Engineering files, shared by members</p>
            <h2>Browse models</h2>
          </div>
          <span aria-live="polite">
            {loading ? 'Updating models…' : `${result?.count || 0} ${result?.count === 1 ? 'model' : 'models'}`}
          </span>
        </div>

        {error && (
          <div className="cad-library-state cad-library-state-error" role="alert">
            <strong>CAD models could not be loaded.</strong>
            <span>{error}</span>
            <button type="button" onClick={() => setRetry((current) => current + 1)}>
              Try again
            </button>
          </div>
        )}

        {loading && !result && !error && (
          <div className="cad-library-state" aria-live="polite">
            <span className="cad-library-loader" aria-hidden="true" />
            Loading public CAD models…
          </div>
        )}

        {!error && result && models.length === 0 && (
          <div className="cad-library-state cad-library-state-empty">
            <span className="cad-library-empty-mark" aria-hidden="true">CAD / 01</span>
            <h3>No matching models</h3>
            <p>Try a different search or category. Public models will appear here after their owners publish them.</p>
            <button className="cad-library-secondary-button" type="button" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        )}

        {!error && publicModels.length > 0 && (
          <CADModelGrid models={publicModels} refreshing={loading} />
        )}

        {!error && privateModels.length > 0 && (
          <section className="cad-library-private-section" aria-labelledby="cad-private-heading">
            <div className="cad-library-section-heading">
              <div>
                <p className="cad-library-eyebrow">Only visible to your account</p>
                <h2 id="cad-private-heading">Your private models</h2>
              </div>
              <span>{privateModels.length} on this page</span>
            </div>
            <CADModelGrid models={privateModels} refreshing={loading} />
          </section>
        )}

        {!error && result?.count > 0 && (
          <nav className="cad-library-pagination" aria-label="CAD model pages">
            <button
              disabled={!result.previous || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              type="button"
            >
              Previous
            </button>
            <span>Page {page} of {totalPages}</span>
            <button
              disabled={!result.next || loading}
              onClick={() => setPage((current) => current + 1)}
              type="button"
            >
              Next
            </button>
          </nav>
        )}

        {!currentUser && (
          <div className="cad-library-upload-callout">
            <div>
              <p className="cad-library-eyebrow">Contribute to the library</p>
              <h2>Have a model to share?</h2>
              <p>Sign in to upload your own CAD files and manage their publication and download settings.</p>
            </div>
            <Link className="cad-library-secondary-button" to="/login">Sign in</Link>
          </div>
        )}
      </section>
    </main>
  );
}

export default CADLibrary;
