import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getApiErrorMessage,
  getChallenges,
  getFeaturedChallenges,
} from '../../api/axios';
import { PageHero } from '../../components/public/PublicPrimitives';
import {
  challengeCategories,
  challengeDifficulties,
  challengeStatusLabels,
  formatChallengeDate,
} from './challengeData';
import './Challenges.css';

function ChallengeCard({ challenge, featured = false }) {
  return (
    <article className={`challenge-card${featured ? ' is-featured' : ''}`}>
      <div className="challenge-card-topline">
        <span className="challenge-category">{challenge.category_label}</span>
        <span className={`challenge-status status-${challenge.status}`}>
          {challengeStatusLabels[challenge.status] || challenge.status}
        </span>
      </div>
      <h3>
        <Link to={`/challenges/${challenge.id}`}>{challenge.title}</Link>
      </h3>
      <p className="challenge-card-description">{challenge.description}</p>
      <div className="challenge-card-difficulty">
        <span className={`challenge-difficulty difficulty-${challenge.difficulty}`}>
          {challenge.difficulty_label}
        </span>
        {featured && <span className="challenge-featured-label">Featured</span>}
      </div>
      <div className="challenge-card-stats">
        <span><strong>{challenge.participant_count}</strong> participants</span>
        <span><strong>{challenge.submission_count}</strong> submissions</span>
      </div>
      <div className="challenge-card-deadline">
        <span>{challenge.status === 'upcoming' ? 'Starts' : 'Deadline'}</span>
        <time dateTime={challenge.status === 'upcoming' ? challenge.start_at : challenge.deadline}>
          {formatChallengeDate(challenge.status === 'upcoming' ? challenge.start_at : challenge.deadline)}
        </time>
      </div>
      <Link className="challenge-card-link" to={`/challenges/${challenge.id}`}>
        View challenge <span aria-hidden="true">→</span>
      </Link>
    </article>
  );
}

function Challenges() {
  const [filters, setFilters] = useState({
    search: '',
    category: '',
    difficulty: '',
    status: '',
    sort: 'newest',
  });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [featured, setFeatured] = useState([]);
  const [featuredError, setFeaturedError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getFeaturedChallenges(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setFeatured(Array.isArray(items) ? items : []);
          setFeaturedError('');
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setFeatured([]);
          setFeaturedError(
            getApiErrorMessage(requestError, 'Could not load featured challenges.')
          );
        }
      });

    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');

      try {
        const data = await getChallenges({ ...filters, page }, controller.signal);
        if (!controller.signal.aborted) {
          setResult(data);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Could not load challenges.'));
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

  const challenges = result?.results || [];
  const totalPages = result ? Math.ceil(result.count / 12) : 0;
  const updateFilter = (key) => (event) => {
    setFilters((current) => ({ ...current, [key]: event.target.value }));
    setPage(1);
  };
  const clearFilters = () => {
    setFilters({
      search: '',
      category: '',
      difficulty: '',
      status: '',
      sort: 'newest',
    });
    setPage(1);
  };

  return (
    <main className="challenges-page" id="main-content">
      <PageHero
        aside={(
          <div className="challenge-hero-note">
            <span className="challenge-hero-overline">Applied engineering</span>
            <strong>From a clear problem to a considered solution.</strong>
            <p>Explore design briefs, test your ideas, and learn from other engineers.</p>
          </div>
        )}
        description="Put your engineering knowledge into practice."
        eyebrow="MechSpace Community"
        title="Engineering Challenges"
      />

      <section className="challenge-content public-container" aria-labelledby="challenge-list-heading">
        {featured.length > 0 && (
          <section className="challenge-featured-section" aria-labelledby="featured-heading">
            <div className="challenge-section-heading">
              <div>
                <p className="challenge-eyebrow">Selected briefs</p>
                <h2 id="featured-heading">Featured challenge</h2>
              </div>
              <span>Curated engineering problems</span>
            </div>
            <div className="challenge-featured-grid">
              {featured.map((challenge) => (
                <ChallengeCard challenge={challenge} featured key={challenge.id} />
              ))}
            </div>
          </section>
        )}
        {featuredError && (
          <p className="challenge-error-banner" role="alert">{featuredError}</p>
        )}

        <div className="challenge-section-heading challenge-list-heading">
          <div>
            <p className="challenge-eyebrow">Open call for ideas</p>
            <h2 id="challenge-list-heading">Browse challenges</h2>
          </div>
          <span aria-live="polite">
            {loading ? 'Updating challenges…' : `${result?.count || 0} ${result?.count === 1 ? 'challenge' : 'challenges'}`}
          </span>
        </div>

        <form className="challenge-filters" role="search" onSubmit={(event) => event.preventDefault()}>
          <label className="challenge-search">
            <span>Search engineering challenges</span>
            <input
              maxLength={200}
              onChange={updateFilter('search')}
              placeholder="Search challenge titles and descriptions"
              type="search"
              value={filters.search}
            />
          </label>
          <label>
            <span>Category</span>
            <select onChange={updateFilter('category')} value={filters.category}>
              <option value="">All categories</option>
              {challengeCategories.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Difficulty</span>
            <select onChange={updateFilter('difficulty')} value={filters.difficulty}>
              <option value="">All levels</option>
              {challengeDifficulties.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select onChange={updateFilter('status')} value={filters.status}>
              <option value="">All statuses</option>
              {Object.entries(challengeStatusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Sort by</span>
            <select onChange={updateFilter('sort')} value={filters.sort}>
              <option value="newest">Newest</option>
              <option value="deadline">Nearest deadline</option>
            </select>
          </label>
        </form>

        {error && (
          <div className="challenge-state challenge-state-error" role="alert">
            <strong>Challenges could not be loaded.</strong>
            <span>{error}</span>
            <button type="button" onClick={() => setRetry((value) => value + 1)}>Try again</button>
          </div>
        )}
        {loading && !challenges.length && !error && (
          <div className="challenge-state" aria-live="polite">
            <span className="challenge-loader" aria-hidden="true" />
            Loading engineering challenges…
          </div>
        )}
        {!loading && !error && challenges.length === 0 && (
          <div className="challenge-state challenge-state-empty">
            <span className="challenge-empty-mark" aria-hidden="true">01</span>
            <h3>No matching challenges</h3>
            <p>Try adjusting your search or filters. New challenges will appear here when published.</p>
            <button className="challenge-secondary-button" type="button" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        )}
        {!error && challenges.length > 0 && (
          <div className={`challenge-grid${loading ? ' is-refreshing' : ''}`}>
            {challenges.map((challenge) => (
              <ChallengeCard challenge={challenge} key={challenge.id} />
            ))}
          </div>
        )}
        {!error && totalPages > 1 && (
          <nav className="challenge-pagination" aria-label="Challenge pages">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
              type="button"
            >
              Previous
            </button>
            <span>Page {page} of {totalPages}</span>
            <button
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => current + 1)}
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

export default Challenges;
