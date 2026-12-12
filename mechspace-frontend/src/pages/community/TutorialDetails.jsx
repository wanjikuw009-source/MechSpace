import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  deleteEngineeringTutorial,
  getApiErrorMessage,
  getEngineeringTutorial,
  markEngineeringTutorialUseful,
} from '../../api/axios';
import {
  CommunityFrame,
  CommunityHero,
  CommunityState,
  ReportForm,
} from './CommunityPrimitives';
import { formatCommunityDate } from './communityData';
import './Community.css';

function TutorialDetails({ currentUser, checkingAuth }) {
  const { tutorialId } = useParams();
  const navigate = useNavigate();
  const [tutorial, setTutorial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mutationError, setMutationError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve()
      .then(() => {
        setLoading(true);
        setError('');
        return getEngineeringTutorial(tutorialId, controller.signal);
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setTutorial(data);
          document.title = `${data.title} | MechSpace Tutorials`;
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Could not load this tutorial.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [tutorialId]);

  const useful = async () => {
    setMutationError('');
    try {
      const result = await markEngineeringTutorialUseful(tutorialId);
      setTutorial((current) => ({
        ...current,
        has_liked: result.useful,
        like_count: result.like_count,
      }));
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'Could not update your vote.'));
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this tutorial? This cannot be undone.')) {
      return;
    }
    setMutationError('');
    try {
      await deleteEngineeringTutorial(tutorialId);
      navigate('/tutorials');
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'Could not delete this tutorial.'));
    }
  };

  if (loading) {
    return (
      <CommunityFrame current="tutorials">
        <section className="community-content community-shell"><CommunityState loading /></section>
      </CommunityFrame>
    );
  }

  if (error || !tutorial) {
    return (
      <CommunityFrame current="tutorials">
        <CommunityHero title="Tutorial unavailable" description="Draft tutorials are visible only to their author." />
        <section className="community-content community-shell">
          <CommunityState error={error || 'This tutorial could not be found.'} />
          <Link className="community-button community-button-outline" to="/tutorials">Back to tutorials</Link>
        </section>
      </CommunityFrame>
    );
  }

  const isOwner = currentUser?.username === tutorial.author_username;

  return (
    <CommunityFrame current="tutorials">
      <CommunityHero
        description={tutorial.description}
        eyebrow={tutorial.category_label}
        title={tutorial.title}
      />
      <section className="community-content community-shell community-tutorial-detail">
        {tutorial.publication_status === 'draft' && (
          <p className="community-draft-banner">Draft — visible only to you</p>
        )}
        <div className="community-tutorial-detail-byline">
          <span>
            Written by{' '}
            <Link to={`/engineers/${encodeURIComponent(tutorial.author_username)}`}>
              {tutorial.author_display_name}
            </Link>
          </span>
          <time dateTime={tutorial.created_at}>{formatCommunityDate(tutorial.created_at)}</time>
          <span>{tutorial.like_count} found this useful</span>
        </div>
        {mutationError && (
          <p
            className={mutationError.startsWith('Thank') ? 'community-success' : 'community-form-error'}
            role={mutationError.startsWith('Thank') ? 'status' : 'alert'}
          >
            {mutationError}
          </p>
        )}
        {tutorial.cover_url && (
          <img
            alt=""
            className="community-detail-cover"
            loading="lazy"
            src={tutorial.cover_url}
          />
        )}
        <div className="community-prose community-tutorial-prose">{tutorial.content}</div>
        <div className="community-contribution-actions">
          {!isOwner && currentUser && tutorial.publication_status === 'published' && (
            <button
              aria-pressed={tutorial.has_liked}
              className="community-button community-button-primary"
              onClick={useful}
              type="button"
            >
              {tutorial.has_liked ? 'Useful ✓' : 'Mark useful'}
            </button>
          )}
          {!currentUser && !checkingAuth && tutorial.publication_status === 'published' && (
            <Link className="community-button community-button-outline" to="/login">Sign in to vote</Link>
          )}
          {isOwner && (
            <>
              <Link className="community-button community-button-outline" to={`/tutorials/${tutorial.id}/edit`}>
                Edit tutorial
              </Link>
              <button className="community-button community-button-danger" onClick={remove} type="button">
                Delete tutorial
              </button>
            </>
          )}
          {currentUser && !isOwner && tutorial.publication_status === 'published' && (
            <button className="community-text-button" onClick={() => setReportOpen((value) => !value)} type="button">
              Report tutorial
            </button>
          )}
        </div>
        {reportOpen && currentUser && (
          <ReportForm
            onClose={() => setReportOpen(false)}
            targetId={tutorial.id}
            targetType="tutorial"
          />
        )}
        <div className="community-detail-backlinks">
          <Link to="/tutorials">← Tutorial library</Link>
        </div>
      </section>
    </CommunityFrame>
  );
}

export default TutorialDetails;
