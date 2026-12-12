import { useEffect, useState } from 'react';

import { getApiErrorMessage, getCommunityEngineers } from '../../api/axios';
import {
  CommunityFrame,
  CommunityHero,
  CommunityPagination,
  CommunityState,
  EngineerCard,
} from './CommunityPrimitives';
import './Community.css';

function EngineerDirectory() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      getCommunityEngineers({ search, page }, controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) {
            setResult(data);
          }
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) {
            setError(getApiErrorMessage(requestError, 'Could not find engineers.'));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 160);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search, page]);

  const engineers = result?.results || [];

  return (
    <CommunityFrame current="engineers">
      <CommunityHero
        description="Discover active MechSpace members by name, username or engineering headline."
        title="Find engineers"
      />
      <section className="community-content community-shell">
        <div className="community-heading-row">
          <div>
            <p className="community-eyebrow">Member discovery</p>
            <h2>Connect with the engineering community</h2>
          </div>
          <span className="community-result-count">
            {loading ? 'Searching…' : `${result?.count || 0} members`}
          </span>
        </div>
        <label className="community-search-field">
          <span className="community-visually-hidden">Search engineers</span>
          <span aria-hidden="true">⌕</span>
          <input
            maxLength={100}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search engineers, usernames or headlines"
            type="search"
            value={search}
          />
        </label>
        <CommunityState
          empty={!loading && !error && engineers.length === 0}
          error={error}
          loading={loading}
        />
        {!loading && !error && engineers.length > 0 && (
          <div className="community-engineer-grid">
            {engineers.map((engineer) => (
              <EngineerCard engineer={engineer} key={engineer.username} />
            ))}
          </div>
        )}
        <CommunityPagination count={result?.count} onChange={setPage} page={page} />
      </section>
    </CommunityFrame>
  );
}

export default EngineerDirectory;
