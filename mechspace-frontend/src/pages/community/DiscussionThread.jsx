import { useState } from 'react';
import { Link } from 'react-router-dom';

import {
  createEngineeringDiscussionReply,
  deleteEngineeringDiscussion,
  deleteEngineeringDiscussionReply,
  getApiErrorMessage,
  getEngineeringDiscussionReplies,
  reactToEngineeringDiscussion,
  reactToEngineeringReply,
  updateEngineeringDiscussion,
  updateEngineeringDiscussionReply,
} from '../../api/axios';
import {
  CommunityPagination,
  ReportForm,
} from './CommunityPrimitives';
import { formatCommunityDate } from './communityData';

function DiscussionThread({ currentUser, discussion, groupId, moderator, onRefresh }) {
  const [expanded, setExpanded] = useState(false);
  const [replies, setReplies] = useState(null);
  const [replyPage, setReplyPage] = useState(1);
  const [replyBody, setReplyBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(discussion.title);
  const [draftBody, setDraftBody] = useState(discussion.body);
  const [reportOpen, setReportOpen] = useState(false);
  const isAuthor = currentUser?.username === discussion.author_username;

  const loadReplies = async (page = replyPage) => {
    setError('');
    try {
      const data = await getEngineeringDiscussionReplies(discussion.id, page);
      setReplies(data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load replies.'));
    }
  };

  const toggleReplies = async () => {
    const next = !expanded;
    setExpanded(next);
    if (next && !replies) {
      await loadReplies(1);
    }
  };

  const submitReply = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await createEngineeringDiscussionReply(discussion.id, replyBody.trim());
      setReplyBody('');
      await loadReplies(1);
      setReplyPage(1);
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not post your reply.'));
    } finally {
      setBusy(false);
    }
  };

  const toggleReaction = async () => {
    if (!currentUser) {
      setError('Sign in and join the group to react.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await reactToEngineeringDiscussion(discussion.id);
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update your reaction.'));
    } finally {
      setBusy(false);
    }
  };

  const saveDiscussion = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await updateEngineeringDiscussion(discussion.id, {
        title: draftTitle.trim(),
        body: draftBody.trim(),
      });
      setEditing(false);
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update this discussion.'));
    } finally {
      setBusy(false);
    }
  };

  const removeDiscussion = async () => {
    if (!window.confirm('Delete this discussion and all its replies?')) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      await deleteEngineeringDiscussion(discussion.id);
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not delete this discussion.'));
    } finally {
      setBusy(false);
    }
  };

  const changeReplyReaction = async (reply) => {
    setError('');
    try {
      await reactToEngineeringReply(reply.id);
      await loadReplies();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update your reaction.'));
    }
  };

  return (
    <article className="community-discussion-card" id={`discussion-${discussion.id}`}>
      <div className="community-discussion-heading">
        <div>
          <p className="community-activity-byline">
            <Link to={`/engineers/${encodeURIComponent(discussion.author_username)}`}>
              {discussion.author_display_name}
            </Link>
            <span aria-hidden="true"> · </span>
            <time dateTime={discussion.created_at}>{formatCommunityDate(discussion.created_at)}</time>
          </p>
          {editing ? (
            <form className="community-inline-edit" onSubmit={saveDiscussion}>
              <input
                maxLength={180}
                minLength={6}
                onChange={(event) => setDraftTitle(event.target.value)}
                required
                value={draftTitle}
              />
              <textarea
                maxLength={10000}
                minLength={10}
                onChange={(event) => setDraftBody(event.target.value)}
                required
                rows={4}
                value={draftBody}
              />
              <div className="community-inline-actions">
                <button className="community-text-button" onClick={() => setEditing(false)} type="button">
                  Cancel
                </button>
                <button className="community-button community-button-primary" disabled={busy} type="submit">
                  Save
                </button>
              </div>
            </form>
          ) : (
            <>
              <h3>{discussion.title}</h3>
              <p className="community-prose">{discussion.body}</p>
            </>
          )}
        </div>
      </div>
      {error && <p className="community-inline-error" role="alert">{error}</p>}
      {!editing && (
        <div className="community-contribution-actions">
          <button
            aria-pressed={discussion.has_reacted}
            className="community-text-button"
            disabled={busy}
            onClick={toggleReaction}
            type="button"
          >
            {discussion.has_reacted ? 'Helpful' : 'Mark helpful'} · {discussion.reaction_count}
          </button>
          <button className="community-text-button" onClick={toggleReplies} type="button">
            {expanded ? 'Hide replies' : `Replies · ${discussion.reply_count}`}
          </button>
          {isAuthor && (
            <button
              className="community-text-button"
              onClick={() => {
                setDraftTitle(discussion.title);
                setDraftBody(discussion.body);
                setEditing(true);
              }}
              type="button"
            >
              Edit
            </button>
          )}
          {(isAuthor || moderator) && (
            <button
              className="community-text-button community-danger-text"
              disabled={busy}
              onClick={removeDiscussion}
              type="button"
            >
              Delete
            </button>
          )}
          {currentUser && !isAuthor && (
            <button
              className="community-text-button"
              onClick={() => setReportOpen((value) => !value)}
              type="button"
            >
              Report
            </button>
          )}
          {!currentUser && <Link className="community-text-button" to="/login">Sign in to reply</Link>}
        </div>
      )}
      {reportOpen && currentUser && (
        <ReportForm
          onClose={() => setReportOpen(false)}
          targetId={discussion.id}
          targetType="discussion"
        />
      )}
      {expanded && (
        <div className="community-replies">
          {!replies?.results?.length && (
            <p className="community-empty-note">No replies yet. Add a constructive response.</p>
          )}
          {replies?.results?.map((reply) => (
            <DiscussionReplyCard
              currentUser={currentUser}
              key={reply.id}
              moderator={moderator}
              onRefresh={() => loadReplies()}
              onReact={() => changeReplyReaction(reply)}
              reply={reply}
            />
          ))}
          {replies && (
            <CommunityPagination
              count={replies.count}
              onChange={(nextPage) => {
                setReplyPage(nextPage);
                loadReplies(nextPage);
              }}
              page={replyPage}
            />
          )}
          {currentUser && (
            <form className="community-reply-form" onSubmit={submitReply}>
              <label>
                Add a reply
                <textarea
                  maxLength={5000}
                  minLength={2}
                  onChange={(event) => setReplyBody(event.target.value)}
                  required
                  rows={3}
                  value={replyBody}
                />
              </label>
              <button
                className="community-button community-button-primary"
                disabled={busy || replyBody.trim().length < 2}
                type="submit"
              >
                {busy ? 'Posting…' : 'Post reply'}
              </button>
            </form>
          )}
        </div>
      )}
      <span className="community-visually-hidden">Group {groupId}</span>
    </article>
  );
}

function DiscussionReplyCard({ currentUser, moderator, onReact, onRefresh, reply }) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(reply.body);
  const [reportOpen, setReportOpen] = useState(false);
  const [error, setError] = useState('');
  const isAuthor = currentUser?.username === reply.author_username;

  const save = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await updateEngineeringDiscussionReply(reply.id, body.trim());
      setEditing(false);
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update your reply.'));
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this reply?')) {
      return;
    }
    setError('');
    try {
      await deleteEngineeringDiscussionReply(reply.id);
      onRefresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not delete this reply.'));
    }
  };

  return (
    <article className="community-reply-card">
      <div className="community-discussion-heading">
        <Link to={`/engineers/${encodeURIComponent(reply.author_username)}`}>
          {reply.author_display_name}
        </Link>
        <time dateTime={reply.created_at}>{formatCommunityDate(reply.created_at)}</time>
      </div>
      {editing ? (
        <form className="community-inline-edit" onSubmit={save}>
          <textarea
            maxLength={5000}
            minLength={2}
            onChange={(event) => setBody(event.target.value)}
            required
            rows={3}
            value={body}
          />
          <div className="community-inline-actions">
            <button className="community-text-button" onClick={() => setEditing(false)} type="button">Cancel</button>
            <button className="community-button community-button-primary" type="submit">Save</button>
          </div>
        </form>
      ) : <p className="community-prose">{reply.body}</p>}
      {error && <p className="community-inline-error" role="alert">{error}</p>}
      {!editing && (
        <div className="community-contribution-actions">
          {currentUser && (
            <button className="community-text-button" onClick={onReact} type="button">
              {reply.has_reacted ? 'Helpful' : 'Mark helpful'} · {reply.reaction_count}
            </button>
          )}
          {isAuthor && (
            <button className="community-text-button" onClick={() => setEditing(true)} type="button">Edit</button>
          )}
          {(isAuthor || moderator) && (
            <button className="community-text-button community-danger-text" onClick={remove} type="button">Delete</button>
          )}
          {currentUser && !isAuthor && (
            <button className="community-text-button" onClick={() => setReportOpen((value) => !value)} type="button">
              Report
            </button>
          )}
        </div>
      )}
      {reportOpen && (
        <ReportForm
          onClose={() => setReportOpen(false)}
          targetId={reply.id}
          targetType="reply"
        />
      )}
    </article>
  );
}

export default DiscussionThread;
