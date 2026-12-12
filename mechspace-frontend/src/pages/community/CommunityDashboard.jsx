import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { getApiErrorMessage, getCommunityFeed } from '../../api/axios';
import {
  CommunityFrame,
  CommunityHero,
  CommunityPagination,
  CommunityState,
} from './CommunityPrimitives';
import { formatCommunityDate } from './communityData';
import './Community.css';

const activityLabels = {
  project_published: 'published an engineering project',
  cad_model_published: 'published a CAD model',
  tutorial_published: 'published a tutorial',
  discussion_created: 'started a group discussion',
  challenge_participated: 'joined an engineering challenge',
};

function CommunityDashboard() {
  const [result, setResult] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve()
      .then(() => {
        setLoading(true);
        setError('');
        return getCommunityFeed(page, controller.signal);
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult(data);
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Could not load the activity feed.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [page, retry]);

  const entries = result?.results || [];

  return (
    <CommunityFrame current="feed">
      <CommunityHero
        aside={(
          <div className="community-hero-note">
            <span>Engineering ideas, in motion</span>
            <strong>See what the engineering community is building.</strong>
            <p>Only public projects, models, tutorials and discussions appear here.</p>
          </div>
        )}
        description="Discover public engineering activity from across MechSpace."
        title="Engineering Community"
      />
      <section className="community-content community-shell">
        <div className="community-heading-row">
          <div>
            <p className="community-eyebrow">Activity feed</p>
            <h2>Public engineering activity</h2>
          </div>
        </div>
        <div className="community-shortcuts">
          <Link to="/community/engineers">Find engineers <span aria-hidden="true">→</span></Link>
          <Link to="/groups">Browse engineering groups <span aria-hidden="true">→</span></Link>
          <Link to="/tutorials">Explore tutorials <span aria-hidden="true">→</span></Link>
        </div>

        <CommunityState
          error={error}
          loading={loading}
          retry={() => setRetry((value) => value + 1)}
        />
        {!loading && !error && !entries.length && (
          <div className="community-state community-state-empty">
            <span aria-hidden="true" className="community-empty-mark">↗</span>
            <h2>No public activity yet</h2>
            <p>
              Public activity appears here when members choose to publish engineering work.
            </p>
            <Link className="community-button community-button-primary" to="/community/engineers">
              Discover engineers
            </Link>
          </div>
        )}
        {!loading && !error && entries.length > 0 && (
          <div className="community-activity-list">
            {entries.map((entry) => (
              <article className="community-activity-card" key={entry.id}>
                <span aria-hidden="true" className="community-activity-mark">
                  {entry.activity_type === 'challenge_participated' ? 'C' : 'E'}
                </span>
                <div className="community-activity-body">
                  <p className="community-activity-byline">
                    <Link to={`/engineers/${encodeURIComponent(entry.actor_username)}`}>
                      {entry.actor_display_name}
                    </Link>
                    {' '}{activityLabels[entry.activity_type] || 'shared an update'}
                    <span aria-hidden="true"> · </span>
                    <time dateTime={entry.created_at}>{formatCommunityDate(entry.created_at)}</time>
                  </p>
                  <h3><Link to={entry.url}>{entry.title}</Link></h3>
                  {entry.summary && <p>{entry.summary}</p>}
                  <Link className="community-card-link" to={entry.url}>
                    View public content <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
        <CommunityPagination
          count={result?.count}
          onChange={setPage}
          page={page}
        />
      </section>
    </CommunityFrame>
  );
}

export default CommunityDashboard;
