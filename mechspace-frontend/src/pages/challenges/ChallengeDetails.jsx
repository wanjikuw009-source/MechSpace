import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
  appreciateChallengeSubmission,
  createChallengeComment,
  createChallengeSubmission,
  createChallengeSubmissionComment,
  deleteChallengeComment,
  deleteChallengeFile,
  downloadChallengeFile,
  getApiErrorMessage,
  getChallenge,
  getChallengeComments,
  getChallengeSubmission,
  getChallengeSubmissionComments,
  getChallengeSubmissions,
  getMyChallengeProjects,
  participateInChallenge,
  reportChallengeContent,
  updateChallengeComment,
  updateChallengeFile,
  updateChallengeSubmission,
  uploadChallengeFile,
  withdrawChallengeSubmission,
} from '../../api/axios';
import { formatChallengeDate, challengeStatusLabels } from './challengeData';
import './Challenges.css';

const reportReasons = [
  ['spam', 'Spam'],
  ['abuse', 'Abusive or harmful content'],
  ['unsafe', 'Unsafe engineering content'],
  ['other', 'Other'],
];

function ReportForm({ targetType, targetId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('other');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submitReport = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await reportChallengeContent({
        target_type: targetType,
        target_id: targetId,
        reason,
        details,
      });
      setSent(true);
      setOpen(false);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not submit this report.'));
    }
  };

  if (sent) {
    return <span className="challenge-report-confirmation">Report sent for review</span>;
  }

  return (
    <div className="challenge-report-control">
      <button
        className="challenge-text-button"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        {open ? 'Cancel report' : 'Report'}
      </button>
      {open && (
        <form className="challenge-report-form" onSubmit={submitReport}>
          <label>
            Reason
            <select onChange={(event) => setReason(event.target.value)} value={reason}>
              {reportReasons.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Details <span>(optional)</span>
            <textarea
              maxLength={1000}
              onChange={(event) => setDetails(event.target.value)}
              rows={3}
              value={details}
            />
          </label>
          {error && <p className="challenge-error-text" role="alert">{error}</p>}
          <button className="challenge-small-primary" type="submit">Send report</button>
        </form>
      )}
    </div>
  );
}

function ChallengeCommentList({ comments, currentUser, onRefresh }) {
  const [editingId, setEditingId] = useState(null);
  const [editBody, setEditBody] = useState('');
  const [error, setError] = useState('');

  const saveEdit = async (commentId) => {
    setError('');
    try {
      await updateChallengeComment(commentId, editBody);
      setEditingId(null);
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update this comment.'));
    }
  };

  const removeComment = async (commentId) => {
    setError('');
    try {
      await deleteChallengeComment(commentId);
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not delete this comment.'));
    }
  };

  return (
    <div className="challenge-comments-list">
      {error && <p className="challenge-error-text" role="alert">{error}</p>}
      {comments.length === 0 && (
        <div className="challenge-inline-empty">
          <strong>No discussion yet</strong>
          <span>Start with a constructive question or observation.</span>
        </div>
      )}
      {comments.map((comment) => {
        const isOwner = currentUser?.username === comment.author_username;
        return (
          <article className="challenge-comment" key={comment.id}>
            <div className="challenge-comment-heading">
              <Link to={`/engineers/${encodeURIComponent(comment.author_username)}`}>
                {comment.author_display_name}
              </Link>
              <time dateTime={comment.created_at}>{formatChallengeDate(comment.created_at)}</time>
            </div>
            {editingId === comment.id ? (
              <div className="challenge-comment-edit">
                <textarea
                  maxLength={3000}
                  onChange={(event) => setEditBody(event.target.value)}
                  rows={3}
                  value={editBody}
                />
                <div className="challenge-inline-actions">
                  <button className="challenge-small-primary" onClick={() => saveEdit(comment.id)} type="button">
                    Save
                  </button>
                  <button className="challenge-text-button" onClick={() => setEditingId(null)} type="button">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p>{comment.body}</p>
            )}
            {isOwner && editingId !== comment.id && (
              <div className="challenge-comment-actions">
                <button
                  className="challenge-text-button"
                  onClick={() => {
                    setEditBody(comment.body);
                    setEditingId(comment.id);
                  }}
                  type="button"
                >
                  Edit
                </button>
                <button
                  className="challenge-text-button challenge-danger-text"
                  onClick={() => removeComment(comment.id)}
                  type="button"
                >
                  Delete
                </button>
              </div>
            )}
            {currentUser && !isOwner && <ReportForm targetId={comment.id} targetType="comment" />}
          </article>
        );
      })}
    </div>
  );
}

function SubmissionComments({ submission, currentUser }) {
  const [result, setResult] = useState(null);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const comments = result?.results || [];

  useEffect(() => {
    const controller = new AbortController();
    getChallengeSubmissionComments(submission.id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult(data);
          setError('');
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Could not load feedback.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [submission.id, refresh]);

  const submitComment = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await createChallengeSubmissionComment(submission.id, body);
      setBody('');
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not post your feedback.'));
    }
  };

  return (
    <section className="challenge-submission-comments">
      <h4>Constructive feedback <span>{result?.count || 0}</span></h4>
      {loading && <p className="challenge-inline-note" aria-live="polite">Loading feedback…</p>}
      {error && <p className="challenge-error-text" role="alert">{error}</p>}
      {!loading && (
        <ChallengeCommentList
          comments={comments}
          currentUser={currentUser}
          onRefresh={() => setRefresh((value) => value + 1)}
        />
      )}
      {currentUser ? (
        <form className="challenge-comment-form" onSubmit={submitComment}>
          <label className="challenge-visually-hidden" htmlFor={`feedback-${submission.id}`}>
            Add constructive feedback
          </label>
          <textarea
            id={`feedback-${submission.id}`}
            maxLength={3000}
            minLength={2}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Share a helpful observation or question"
            required
            rows={3}
            value={body}
          />
          <button className="challenge-small-primary" disabled={body.trim().length < 2} type="submit">
            Post feedback
          </button>
        </form>
      ) : (
        <p className="challenge-inline-note">
          <Link to="/login">Sign in</Link> to leave constructive feedback.
        </p>
      )}
    </section>
  );
}

function SubmissionCard({ submission, currentUser, onRefresh }) {
  const [appreciated, setAppreciated] = useState(submission.has_appreciated);
  const [appreciationCount, setAppreciationCount] = useState(submission.appreciation_count);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isOwner = currentUser?.username === submission.author_username;

  const appreciate = async () => {
    setError('');
    try {
      const response = await appreciateChallengeSubmission(submission.id);
      setAppreciated(response.appreciated);
      setAppreciationCount(response.appreciation_count);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update appreciation.'));
    }
  };

  const downloadFile = async (file) => {
    setError('');
    try {
      const blob = await downloadChallengeFile(file.id);
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = file.original_name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not download this file.'));
    }
  };

  const toggleFileSharing = async (file) => {
    setBusy(true);
    setError('');
    try {
      await updateChallengeFile(file.id, { is_shared: !file.is_shared });
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update file visibility.'));
    } finally {
      setBusy(false);
    }
  };

  const removeFile = async (file) => {
    setBusy(true);
    setError('');
    try {
      await deleteChallengeFile(file.id);
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not delete this file.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={`challenge-submission-card${submission.is_highlighted ? ' is-highlighted' : ''}`}>
      <div className="challenge-submission-topline">
        <div className="challenge-submission-badges">
          {submission.is_winner && <span className="challenge-winner-badge">Selected solution</span>}
          {submission.is_highlighted && <span className="challenge-highlight-badge">Highlighted</span>}
        </div>
        <time dateTime={submission.submitted_at}>
          Submitted {formatChallengeDate(submission.submitted_at)}
        </time>
      </div>
      <h3>{submission.title}</h3>
      <p className="challenge-submission-description">{submission.description}</p>
      <div className="challenge-submission-author">
        <span>By </span>
        <Link to={`/engineers/${encodeURIComponent(submission.author_username)}`}>
          {submission.author_display_name}
        </Link>
        <span className="challenge-muted">@{submission.author_username}</span>
      </div>

      {submission.linked_project && (
        <Link className="challenge-linked-project" to={`/explore/${submission.linked_project.id}`}>
          <span>
            <small>Public MechSpace project</small>
            <strong>{submission.linked_project.name}</strong>
          </span>
          <span aria-hidden="true">↗</span>
        </Link>
      )}

      {submission.files.length > 0 && (
        <div className="challenge-file-list">
          <h4>Supporting files</h4>
          {submission.files.map((file) => (
            <div className="challenge-file-row" key={file.id}>
              <span>
                <strong>{file.original_name}</strong>
                <small>{file.extension} · {(file.file_size / (1024 * 1024)).toFixed(1)} MB</small>
              </span>
              <div className="challenge-file-actions">
                {isOwner && (
                  <button
                    className="challenge-text-button"
                    disabled={busy}
                    onClick={() => toggleFileSharing(file)}
                    type="button"
                  >
                    {file.is_shared ? 'Make private' : 'Share'}
                  </button>
                )}
                <button
                  className="challenge-text-button"
                  onClick={() => downloadFile(file)}
                  type="button"
                >
                  Download
                </button>
                {isOwner && (
                  <button
                    className="challenge-text-button challenge-danger-text"
                    disabled={busy}
                    onClick={() => removeFile(file)}
                    type="button"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="challenge-error-text" role="alert">{error}</p>}
      <div className="challenge-submission-actions">
        {currentUser ? (
          <button
            aria-pressed={appreciated}
            className={`challenge-appreciate-button${appreciated ? ' is-active' : ''}`}
            onClick={appreciate}
            type="button"
          >
            <span aria-hidden="true">↑</span> Appreciate <strong>{appreciationCount}</strong>
          </button>
        ) : (
          <Link className="challenge-text-button" to="/login">Sign in to appreciate</Link>
        )}
        {currentUser && !isOwner && (
          <ReportForm targetId={submission.id} targetType="submission" />
        )}
      </div>
      <SubmissionComments currentUser={currentUser} submission={submission} />
    </article>
  );
}

function ChallengeDetails({ checkingAuth, currentUser }) {
  const { challengeId } = useParams();
  const [challenge, setChallenge] = useState(null);
  const [challengeError, setChallengeError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadedChallengeId, setLoadedChallengeId] = useState('');
  const [loadedChallengeViewer, setLoadedChallengeViewer] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [activeTab, setActiveTab] = useState('overview');
  const [submissionResult, setSubmissionResult] = useState(null);
  const [submissionPage, setSubmissionPage] = useState(1);
  const [submission, setSubmission] = useState(null);
  const [projects, setProjects] = useState([]);
  const [projectsUsername, setProjectsUsername] = useState('');
  const [projectsError, setProjectsError] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [linkedProjectId, setLinkedProjectId] = useState('');
  const [editing, setEditing] = useState(false);
  const [savingSubmission, setSavingSubmission] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [fileError, setFileError] = useState('');
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [commentRefresh, setCommentRefresh] = useState(0);
  const [postingComment, setPostingComment] = useState(false);
  const challengePk = challenge?.id;
  const currentUsername = currentUser?.username;
  const ownSubmissionId = challenge?.my_submission_id;

  useEffect(() => {
    const controller = new AbortController();
    getChallenge(challengeId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setChallenge(data);
          setLoadedChallengeId(challengeId);
          setLoadedChallengeViewer(currentUsername || '');
          setChallengeError('');
          document.title = `${data.title} | Engineering Challenge | MechSpace`;
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setChallenge(null);
          setLoadedChallengeId(challengeId);
          setLoadedChallengeViewer(currentUsername || '');
          setChallengeError(
            getApiErrorMessage(requestError, 'Could not load this challenge.')
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [challengeId, currentUsername, refresh]);

  useEffect(() => {
    if (!ownSubmissionId || !currentUsername) {
      return undefined;
    }
    const controller = new AbortController();
    getChallengeSubmission(ownSubmissionId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setSubmission(data);
          setSubmissionError('');
          setFormTitle(data.title);
          setFormDescription(data.description);
          setLinkedProjectId(data.linked_project_id ? String(data.linked_project_id) : '');
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setSubmissionError(
            getApiErrorMessage(requestError, 'Could not load your submission.')
          );
        }
      });
    return () => controller.abort();
  }, [ownSubmissionId, currentUsername, challengeId, refresh]);

  useEffect(() => {
    if (!currentUsername) {
      return undefined;
    }
    const controller = new AbortController();
    getMyChallengeProjects(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setProjects(data);
          setProjectsUsername(currentUsername);
          setProjectsError('');
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setProjectsError(
            getApiErrorMessage(requestError, 'Could not load your projects.')
          );
        }
      });
    return () => controller.abort();
  }, [currentUsername]);

  useEffect(() => {
    if (activeTab !== 'submissions' || !challengePk) {
      return undefined;
    }
    const controller = new AbortController();
    getChallengeSubmissions(
      challengePk,
      { page: submissionPage },
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setSubmissionResult(data);
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setSubmissionError(
            getApiErrorMessage(requestError, 'Could not load submissions.')
          );
        }
      });
    return () => controller.abort();
  }, [activeTab, challengePk, submissionPage, refresh]);

  useEffect(() => {
    if (activeTab !== 'discussion' || !challengePk) {
      return undefined;
    }
    const controller = new AbortController();
    getChallengeComments(challengePk, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setComments(data.results || []);
          setCommentsError('');
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setCommentsError(
            getApiErrorMessage(requestError, 'Could not load the discussion.')
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCommentsLoading(false);
        }
      });
    return () => controller.abort();
  }, [activeTab, challengePk, commentRefresh]);

  const isOpen = challenge?.status === 'open';
  const currentSubmission = submission?.id === ownSubmissionId ? submission : null;
  const submissionLoading = Boolean(
    challenge?.my_submission_id
    && !currentSubmission
    && !submissionError
    && currentUser
  );
  const ownProjects = projectsUsername === currentUsername ? projects : [];
  const challengeLoading = loading
    || loadedChallengeId !== challengeId
    || loadedChallengeViewer !== (currentUsername || '');
  const submissions = submissionResult?.results || [];

  const register = async () => {
    setSubmissionError('');
    try {
      await participateInChallenge(challenge.id);
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setSubmissionError(
        getApiErrorMessage(requestError, 'Could not register for this challenge.')
      );
    }
  };

  const saveSubmission = async (event) => {
    event.preventDefault();
    setSavingSubmission(true);
    setSubmissionError('');
    const payload = {
      title: formTitle,
      description: formDescription,
      linked_project: linkedProjectId || null,
    };
    try {
      if (currentSubmission) {
        await updateChallengeSubmission(currentSubmission.id, payload);
        setEditing(false);
      } else {
        await createChallengeSubmission({
          challenge: challenge.id,
          ...payload,
        });
      }
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setSubmissionError(
        getApiErrorMessage(requestError, 'Could not save your submission.')
      );
    } finally {
      setSavingSubmission(false);
    }
  };

  const withdrawSubmission = async () => {
    if (!currentSubmission) {
      return;
    }
    setSubmissionError('');
    try {
      await withdrawChallengeSubmission(currentSubmission.id);
      setSubmission(null);
      setFormTitle('');
      setFormDescription('');
      setLinkedProjectId('');
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setSubmissionError(
        getApiErrorMessage(requestError, 'Could not withdraw your submission.')
      );
    }
  };

  const addSupportingFile = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const selectedFile = form.elements.supportingFile.files[0];
    if (!currentSubmission || !selectedFile) {
      return;
    }
    setFileError('');
    const formData = new FormData();
    formData.append('submission', currentSubmission.id);
    formData.append('file', selectedFile);
    formData.append('is_shared', form.elements.isShared.checked);
    try {
      await uploadChallengeFile(formData);
      form.reset();
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setFileError(
        getApiErrorMessage(requestError, 'Could not upload this file.')
      );
    }
  };

  const postDiscussionComment = async (event) => {
    event.preventDefault();
    setPostingComment(true);
    setCommentsError('');
    try {
      await createChallengeComment(challenge.id, commentBody);
      setCommentBody('');
      setCommentRefresh((value) => value + 1);
    } catch (requestError) {
      setCommentsError(
        getApiErrorMessage(requestError, 'Could not post your comment.')
      );
    } finally {
      setPostingComment(false);
    }
  };

  if (challengeLoading) {
    return (
      <main className="challenge-detail-state public-container" aria-live="polite">
        <span className="challenge-loader" aria-hidden="true" />
        Loading challenge…
      </main>
    );
  }

  if (!challenge) {
    return (
      <main className="challenge-detail-state public-container">
        <p className="challenge-eyebrow">Engineering challenges</p>
        <h1>Challenge unavailable</h1>
        <p role="alert">{challengeError || 'This challenge is not currently published.'}</p>
        <Link className="challenge-primary-button" to="/challenges">Browse challenges</Link>
      </main>
    );
  }

  return (
    <main className="challenge-detail-page" id="main-content">
      <section className="challenge-detail-hero">
        <div className="public-container">
          <Link className="challenge-back-link" to="/challenges">
            <span aria-hidden="true">←</span> All challenges
          </Link>
          <div className="challenge-detail-hero-content">
            <div className="challenge-card-topline">
              <span className="challenge-category">{challenge.category_label}</span>
              <span className={`challenge-status status-${challenge.status}`}>
                {challengeStatusLabels[challenge.status] || challenge.status}
              </span>
            </div>
            <h1>{challenge.title}</h1>
            <p>{challenge.description}</p>
            <div className="challenge-detail-hero-meta">
              <span className={`challenge-difficulty difficulty-${challenge.difficulty}`}>
                {challenge.difficulty_label}
              </span>
              <span>Starts {formatChallengeDate(challenge.start_at, true)}</span>
              <span>Deadline {formatChallengeDate(challenge.deadline, true)}</span>
            </div>
          </div>
          <div className="challenge-detail-stat">
            <span>Registered engineers</span>
            <strong>{challenge.participant_count}</strong>
          </div>
        </div>
      </section>

      <div className="public-container challenge-detail-content">
        <nav className="challenge-tabs" aria-label="Challenge sections">
          {[
            ['overview', 'Overview'],
            ['submissions', `Submissions${challenge.submission_count ? ` (${challenge.submission_count})` : ''}`],
            ['discussion', 'Discussion'],
          ].map(([value, label]) => (
            <button
              aria-selected={activeTab === value}
              className={activeTab === value ? 'is-active' : ''}
              key={value}
              onClick={() => setActiveTab(value)}
              role="tab"
              type="button"
            >
              {label}
            </button>
          ))}
        </nav>

        {submissionError && (
          <p className="challenge-error-banner" role="alert">{submissionError}</p>
        )}

        {activeTab === 'overview' && (
          <div className="challenge-overview-layout">
            <div className="challenge-overview-main">
              <section className="challenge-detail-section">
                <p className="challenge-eyebrow">Problem statement</p>
                <h2>Engineering brief</h2>
                <p className="challenge-prose">{challenge.problem_statement}</p>
              </section>
              {challenge.requirements && (
                <section className="challenge-detail-section">
                  <p className="challenge-eyebrow">Design scope</p>
                  <h2>Requirements</h2>
                  <p className="challenge-prose">{challenge.requirements}</p>
                </section>
              )}
              {challenge.constraints && (
                <section className="challenge-detail-section">
                  <p className="challenge-eyebrow">Boundaries</p>
                  <h2>Constraints</h2>
                  <p className="challenge-prose">{challenge.constraints}</p>
                </section>
              )}
              {challenge.submission_instructions && (
                <section className="challenge-detail-section">
                  <p className="challenge-eyebrow">Before submitting</p>
                  <h2>Submission instructions</h2>
                  <p className="challenge-prose">{challenge.submission_instructions}</p>
                </section>
              )}
            </div>
            <aside className="challenge-participation-panel">
              <p className="challenge-eyebrow">Take part</p>
              <h2>{challenge.status === 'open' ? 'Ready to contribute?' : challengeStatusLabels[challenge.status]}</h2>
              <p>
                {challenge.status === 'open'
                  ? 'Register your participation and share a considered engineering solution before the deadline.'
                  : challenge.status === 'upcoming'
                    ? 'Registration opens when this challenge starts.'
                    : 'This challenge is closed to new submissions.'}
              </p>
              <div className="challenge-panel-stat">
                <span>Submission deadline</span>
                <strong>{formatChallengeDate(challenge.deadline, true)}</strong>
              </div>
              {checkingAuth ? (
                <button className="challenge-primary-button" disabled type="button">Checking account…</button>
              ) : !currentUser ? (
                <Link className="challenge-primary-button" to="/login">Sign in to participate</Link>
              ) : !challenge.is_participating && isOpen ? (
                <button className="challenge-primary-button" onClick={register} type="button">
                  Register to participate
                </button>
              ) : challenge.is_participating ? (
                <span className="challenge-registered-label">You are registered</span>
              ) : null}
            </aside>
          </div>
        )}

        {activeTab === 'overview' && challenge.is_participating && currentUser && (
          <section className="challenge-submission-editor" aria-labelledby="submission-editor-heading">
            <div className="challenge-section-heading">
              <div>
                <p className="challenge-eyebrow">Your entry</p>
                <h2 id="submission-editor-heading">
                  {currentSubmission ? 'Manage your submission' : 'Submit your solution'}
                </h2>
              </div>
              {currentSubmission && <span>Submitted {formatChallengeDate(currentSubmission.submitted_at)}</span>}
            </div>
            {submissionLoading ? (
              <p className="challenge-inline-note" aria-live="polite">Loading your submission…</p>
            ) : currentSubmission && !editing ? (
              <div className="challenge-owner-submission">
                <h3>{currentSubmission.title}</h3>
                <p>{currentSubmission.description}</p>
                <div className="challenge-inline-actions">
                  {isOpen && (
                    <button className="challenge-secondary-button" onClick={() => setEditing(true)} type="button">
                      Edit submission
                    </button>
                  )}
                  <button className="challenge-danger-button" onClick={withdrawSubmission} type="button">
                    Withdraw submission
                  </button>
                </div>
                {isOpen && (
                  <>
                    <form className="challenge-file-upload-form" onSubmit={addSupportingFile}>
                      <label>
                        Add a supporting file
                        <input
                          accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf,.step,.stp,.stl"
                          name="supportingFile"
                          required
                          type="file"
                        />
                      </label>
                      <label className="challenge-checkbox-label">
                        <input name="isShared" type="checkbox" />
                        Make this file visible to visitors
                      </label>
                      <button className="challenge-secondary-button" type="submit">Upload file</button>
                    </form>
                    {fileError && <p className="challenge-error-text" role="alert">{fileError}</p>}
                  </>
                )}
              </div>
            ) : (isOpen && (!currentSubmission || editing)) ? (
              <form className="challenge-submission-form" onSubmit={saveSubmission}>
                <label>
                  Solution title
                  <input
                    maxLength={200}
                    minLength={4}
                    onChange={(event) => setFormTitle(event.target.value)}
                    required
                    value={formTitle}
                  />
                </label>
                <label>
                  Detailed explanation
                  <textarea
                    maxLength={12000}
                    minLength={20}
                    onChange={(event) => setFormDescription(event.target.value)}
                    required
                    rows={7}
                    value={formDescription}
                  />
                </label>
                <label>
                  Link a project you own <span>(optional)</span>
                  <select
                    onChange={(event) => setLinkedProjectId(event.target.value)}
                    value={linkedProjectId}
                  >
                    <option value="">No linked project</option>
                    {ownProjects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}{project.visibility === 'public' ? ' · Public' : ' · Private'}
                      </option>
                    ))}
                  </select>
                </label>
                {projectsError && <p className="challenge-error-text" role="alert">{projectsError}</p>}
                <p className="challenge-inline-note">
                  A linked private project is never shown to visitors. Only a project you have published
                  can appear in the public submission gallery.
                </p>
                {submissionError && <p className="challenge-error-text" role="alert">{submissionError}</p>}
                <div className="challenge-inline-actions">
                  <button className="challenge-primary-button" disabled={savingSubmission} type="submit">
                    {savingSubmission ? 'Saving…' : currentSubmission ? 'Save changes' : 'Submit solution'}
                  </button>
                  {currentSubmission && (
                    <button className="challenge-secondary-button" onClick={() => setEditing(false)} type="button">
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : currentSubmission ? (
              <p className="challenge-inline-note">
                The deadline has passed. Your submission remains visible, but can no longer be edited.
              </p>
            ) : (
              <p className="challenge-inline-note">
                Registration is complete. Submissions can be added while the challenge is open.
              </p>
            )}
          </section>
        )}

        {activeTab === 'submissions' && (
          <section className="challenge-gallery-section">
            <div className="challenge-section-heading">
              <div>
                <p className="challenge-eyebrow">Community work</p>
                <h2>Submission gallery</h2>
              </div>
              <span>{submissionResult?.count || 0} entries</span>
            </div>
            {submissionError && <p className="challenge-error-text" role="alert">{submissionError}</p>}
            {!submissionResult ? (
              <div className="challenge-state" aria-live="polite">
                <span className="challenge-loader" aria-hidden="true" />
                Loading submissions…
              </div>
            ) : submissions.length === 0 ? (
              <div className="challenge-state challenge-state-empty">
                <h3>No submissions yet</h3>
                <p>Be the first to share a solution when participation is open.</p>
              </div>
            ) : (
              <div className="challenge-submission-grid">
                {submissions.map((item) => (
                  <SubmissionCard
                    currentUser={currentUser}
                    key={item.id}
                    onRefresh={() => setRefresh((value) => value + 1)}
                    submission={item}
                  />
                ))}
              </div>
            )}
            {submissionResult?.count > 12 && (
              <nav className="challenge-pagination" aria-label="Submission pages">
                <button
                  disabled={!submissionResult.previous}
                  onClick={() => setSubmissionPage((value) => Math.max(1, value - 1))}
                  type="button"
                >
                  Previous
                </button>
                <span>Page {submissionPage} of {Math.ceil(submissionResult.count / 12)}</span>
                <button
                  disabled={!submissionResult.next}
                  onClick={() => setSubmissionPage((value) => value + 1)}
                  type="button"
                >
                  Next
                </button>
              </nav>
            )}
          </section>
        )}

        {activeTab === 'discussion' && (
          <section className="challenge-discussion-section">
            <div className="challenge-section-heading">
              <div>
                <p className="challenge-eyebrow">Engineering exchange</p>
                <h2>Challenge discussion</h2>
              </div>
              <span>{comments.length} comments</span>
            </div>
            {commentsError && <p className="challenge-error-text" role="alert">{commentsError}</p>}
            {commentsLoading ? (
              <div className="challenge-state" aria-live="polite">Loading discussion…</div>
            ) : (
              <ChallengeCommentList
                comments={comments}
                currentUser={currentUser}
                onRefresh={() => setCommentRefresh((value) => value + 1)}
              />
            )}
            {currentUser ? (
              <form className="challenge-discussion-form" onSubmit={postDiscussionComment}>
                <label htmlFor="challenge-discussion-comment">Add a constructive comment</label>
                <textarea
                  id="challenge-discussion-comment"
                  maxLength={3000}
                  minLength={2}
                  onChange={(event) => setCommentBody(event.target.value)}
                  required
                  rows={4}
                  value={commentBody}
                />
                <button className="challenge-primary-button" disabled={postingComment} type="submit">
                  {postingComment ? 'Posting…' : 'Post comment'}
                </button>
              </form>
            ) : (
              <p className="challenge-inline-note">
                <Link to="/login">Sign in</Link> to join the discussion.
              </p>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

export default ChallengeDetails;
