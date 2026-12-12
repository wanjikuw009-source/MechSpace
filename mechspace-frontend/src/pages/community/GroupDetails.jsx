import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  approveEngineeringGroupMember,
  createEngineeringDiscussion,
  deleteEngineeringGroup,
  getApiErrorMessage,
  getEngineeringGroup,
  getEngineeringGroupDiscussions,
  getEngineeringGroupMembers,
  inviteEngineeringGroupMember,
  joinEngineeringGroup,
  leaveEngineeringGroup,
  removeEngineeringGroupMember,
  setEngineeringGroupMemberRole,
  updateEngineeringGroup,
} from '../../api/axios';
import {
  CommunityFrame,
  CommunityHero,
  CommunityPagination,
  CommunityState,
} from './CommunityPrimitives';
import { formatCommunityDate, groupCategories } from './communityData';
import DiscussionThread from './DiscussionThread';
import './Community.css';

function GroupDetails({ currentUser }) {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [discussions, setDiscussions] = useState(null);
  const [members, setMembers] = useState(null);
  const [discussionPage, setDiscussionPage] = useState(1);
  const [memberPage, setMemberPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mutationError, setMutationError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [joinMessage, setJoinMessage] = useState('');
  const [discussionDraft, setDiscussionDraft] = useState({ title: '', body: '' });
  const [editingGroup, setEditingGroup] = useState(false);
  const [inviteUsername, setInviteUsername] = useState('');
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => setRefresh((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve()
      .then(() => {
        setLoading(true);
        setError('');
        return Promise.all([
          getEngineeringGroup(groupId, controller.signal),
          getEngineeringGroupDiscussions(groupId, discussionPage, controller.signal),
          getEngineeringGroupMembers(groupId, memberPage, controller.signal),
        ]);
      })
      .then(([groupData, discussionData, memberData]) => {
        if (!controller.signal.aborted) {
          setGroup(groupData);
          setDiscussions(discussionData);
          setMembers(memberData);
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'This group could not be loaded.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [groupId, discussionPage, memberPage, refresh]);

  const join = async () => {
    setBusy(true);
    setMutationError('');
    setJoinMessage('');
    try {
      const membership = await joinEngineeringGroup(groupId);
      setJoinMessage(
        membership.status === 'approved'
          ? 'You joined this group.'
          : 'Your request was sent to the group moderators.'
      );
      reload();
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'Could not request group access.'));
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    if (!window.confirm('Leave this engineering group?')) {
      return;
    }
    setBusy(true);
    setMutationError('');
    try {
      await leaveEngineeringGroup(groupId);
      navigate('/groups');
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'Could not leave this group.'));
    } finally {
      setBusy(false);
    }
  };

  const startDiscussion = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMutationError('');
    try {
      await createEngineeringDiscussion(groupId, {
        title: discussionDraft.title.trim(),
        body: discussionDraft.body.trim(),
      });
      setDiscussionDraft({ title: '', body: '' });
      setDiscussionPage(1);
      reload();
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'Could not start this discussion.'));
    } finally {
      setBusy(false);
    }
  };

  const saveGroup = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMutationError('');
    const formData = new FormData(event.currentTarget);
    try {
      const updated = await updateEngineeringGroup(groupId, formData);
      setGroup(updated);
      setEditingGroup(false);
      reload();
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'Could not update group information.'));
    } finally {
      setBusy(false);
    }
  };

  const invite = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMutationError('');
    try {
      await inviteEngineeringGroupMember(groupId, inviteUsername.trim());
      setInviteUsername('');
      setMemberPage(1);
      reload();
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'Could not add this member.'));
    } finally {
      setBusy(false);
    }
  };

  const reviewMember = async (membership, action) => {
    setBusy(true);
    setMutationError('');
    try {
      if (action === 'approve') {
        await approveEngineeringGroupMember(groupId, membership.id);
      } else if (action === 'remove') {
        await removeEngineeringGroupMember(groupId, membership.id);
      } else {
        await setEngineeringGroupMemberRole(
          groupId,
          membership.id,
          membership.role === 'admin' ? 'member' : 'admin'
        );
      }
      reload();
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'Could not update this membership.'));
    } finally {
      setBusy(false);
    }
  };

  const deleteGroup = async () => {
    if (!window.confirm('Delete this group and all its discussions? This cannot be undone.')) {
      return;
    }
    setMutationError('');
    try {
      await deleteEngineeringGroup(groupId);
      navigate('/groups');
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'Could not delete this group.'));
    }
  };

  if (loading) {
    return (
      <CommunityFrame current="groups">
        <section className="community-content community-shell">
          <CommunityState loading />
        </section>
      </CommunityFrame>
    );
  }

  if (error || !group) {
    const mayRequest = Boolean(currentUser);
    return (
      <CommunityFrame current="groups">
        <CommunityHero title="Group unavailable" description="Private group details are visible only to approved members." />
        <section className="community-content community-shell">
          <div className="community-state community-state-error" role="alert">
            <strong>We could not open this group.</strong>
            <span>{error || 'The group may be private or no longer available.'}</span>
            {mayRequest && (
              <button className="community-button community-button-primary" disabled={busy} onClick={join} type="button">
                {busy ? 'Requesting…' : 'Request private group access'}
              </button>
            )}
            {joinMessage && <p className="community-success" role="status">{joinMessage}</p>}
            {mutationError && <p className="community-inline-error" role="alert">{mutationError}</p>}
            <Link className="community-text-button" to="/groups">Browse public groups</Link>
          </div>
        </section>
      </CommunityFrame>
    );
  }

  const isOwner = group.viewer_role === 'owner';
  const isModerator = isOwner || group.viewer_role === 'admin';
  const isMember = isOwner || group.membership_status === 'approved';
  const discussionItems = discussions?.results || [];
  const memberItems = members?.results || [];

  return (
    <CommunityFrame current="groups">
      <CommunityHero
        aside={(
          <div className="community-hero-note">
            <span>{group.visibility} engineering group</span>
            <strong>{group.member_count} members · {group.discussion_count} discussions</strong>
            <p>Created by <Link to={`/engineers/${encodeURIComponent(group.owner_username)}`}>{group.owner_display_name}</Link></p>
          </div>
        )}
        description={group.description}
        eyebrow={group.category_label}
        title={group.name}
      />
      <section className="community-content community-shell">
        {mutationError && <p className="community-form-error" role="alert">{mutationError}</p>}
        {joinMessage && <p className="community-success" role="status">{joinMessage}</p>}
        {group.cover_url && (
          <img
            alt=""
            className="community-detail-cover"
            loading="lazy"
            src={group.cover_url}
          />
        )}
        <div className="community-group-toolbar">
          <span className={`community-visibility visibility-${group.visibility}`}>{group.visibility}</span>
          {!isMember && currentUser && (
            <button className="community-button community-button-primary" disabled={busy} onClick={join} type="button">
              {busy ? 'Requesting…' : group.visibility === 'private' ? 'Request to join' : 'Join group'}
            </button>
          )}
          {!isMember && !currentUser && (
            <Link className="community-button community-button-outline" to="/login">Sign in to join</Link>
          )}
          {isMember && !isOwner && (
            <button className="community-button community-button-outline" disabled={busy} onClick={leave} type="button">
              Leave group
            </button>
          )}
          {isOwner && (
            <>
              <button className="community-button community-button-outline" onClick={() => setEditingGroup((value) => !value)} type="button">
                {editingGroup ? 'Cancel editing' : 'Edit group'}
              </button>
              <button className="community-button community-button-danger" onClick={deleteGroup} type="button">
                Delete group
              </button>
            </>
          )}
        </div>

        {editingGroup && isOwner && (
          <form className="community-form community-settings-form" onSubmit={saveGroup}>
            <label>
              Group name
              <input defaultValue={group.name} maxLength={120} minLength={3} name="name" required />
            </label>
            <label>
              Description
              <textarea defaultValue={group.description} maxLength={3000} minLength={10} name="description" required rows={4} />
            </label>
            <div className="community-form-grid">
              <label>
                Category
                <select defaultValue={group.category} name="category">
                  {groupCategories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>
                Visibility
                <select defaultValue={group.visibility} name="visibility">
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </label>
            </div>
            <label>
              Replace cover image
              <input accept="image/jpeg,image/png,image/webp" name="cover_image" type="file" />
            </label>
            <button className="community-button community-button-primary" disabled={busy} type="submit">
              {busy ? 'Saving…' : 'Save group'}
            </button>
          </form>
        )}

        <div className="community-group-detail-grid">
          <section aria-labelledby="group-discussions-heading" className="community-detail-main">
            <div className="community-heading-row">
              <div>
                <p className="community-eyebrow">Group conversation</p>
                <h2 id="group-discussions-heading">Discussions</h2>
              </div>
              <span className="community-result-count">{discussions?.count || 0}</span>
            </div>
            {isMember && (
              <form className="community-form community-new-discussion" onSubmit={startDiscussion}>
                <h3>Start a discussion</h3>
                <label>
                  Title
                  <input
                    maxLength={180}
                    minLength={6}
                    onChange={(event) => setDiscussionDraft((current) => ({ ...current, title: event.target.value }))}
                    required
                    value={discussionDraft.title}
                  />
                </label>
                <label>
                  Discussion
                  <textarea
                    maxLength={10000}
                    minLength={10}
                    onChange={(event) => setDiscussionDraft((current) => ({ ...current, body: event.target.value }))}
                    required
                    rows={4}
                    value={discussionDraft.body}
                  />
                </label>
                <button className="community-button community-button-primary" disabled={busy} type="submit">
                  {busy ? 'Posting…' : 'Post discussion'}
                </button>
              </form>
            )}
            {!isMember && (
              <p className="community-empty-note">Join this group to start discussions, reply and react.</p>
            )}
            {discussionItems.length ? (
              <div className="community-discussion-list">
                {discussionItems.map((discussion) => (
                  <DiscussionThread
                    currentUser={currentUser}
                    discussion={discussion}
                    groupId={group.id}
                    key={discussion.id}
                    moderator={isModerator}
                    onRefresh={reload}
                  />
                ))}
              </div>
            ) : (
              <div className="community-state community-state-empty">
                <h3>No discussions yet</h3>
                <p>Start a focused engineering discussion when you are ready.</p>
              </div>
            )}
            <CommunityPagination
              count={discussions?.count}
              onChange={setDiscussionPage}
              page={discussionPage}
            />
          </section>

          <aside className="community-group-sidebar">
            <section className="community-side-panel">
              <div className="community-side-panel-heading">
                <div>
                  <p className="community-eyebrow">Community</p>
                  <h2>Members</h2>
                </div>
                <span>{members?.count || 0}</span>
              </div>
              {isModerator && (
                <form className="community-invite-form" onSubmit={invite}>
                  <label>
                    Invite by username
                    <input
                      onChange={(event) => setInviteUsername(event.target.value)}
                      required
                      value={inviteUsername}
                    />
                  </label>
                  <button className="community-button community-button-outline" disabled={busy} type="submit">
                    Add member
                  </button>
                </form>
              )}
              <div className="community-member-list">
                {memberItems.map((member) => (
                  <article className="community-member-row" key={member.id}>
                    <div>
                      <Link to={`/engineers/${encodeURIComponent(member.username)}`}>{member.display_name}</Link>
                      <small>@{member.username} · {member.role}</small>
                      {member.status === 'pending' && <span className="community-pending-label">Pending approval</span>}
                    </div>
                    {isModerator && member.status === 'pending' && (
                      <button className="community-text-button" disabled={busy} onClick={() => reviewMember(member, 'approve')} type="button">
                        Approve
                      </button>
                    )}
                    {isModerator && member.status === 'approved' && member.username !== group.owner_username && (
                      <div className="community-member-actions">
                        {isOwner && (
                          <button
                            className="community-text-button"
                            disabled={busy}
                            onClick={() => reviewMember(member, 'role')}
                            type="button"
                          >
                            {member.role === 'admin' ? 'Remove admin' : 'Make admin'}
                          </button>
                        )}
                        <button className="community-text-button community-danger-text" disabled={busy} onClick={() => reviewMember(member, 'remove')} type="button">
                          Remove
                        </button>
                      </div>
                    )}
                  </article>
                ))}
                {!memberItems.length && <p className="community-empty-note">No members yet.</p>}
              </div>
              <CommunityPagination
                count={members?.count}
                onChange={setMemberPage}
                page={memberPage}
              />
            </section>
            <section className="community-side-panel">
              <p className="community-eyebrow">Group details</p>
              <dl className="community-group-facts">
                <div><dt>Category</dt><dd>{group.category_label}</dd></div>
                <div><dt>Created</dt><dd>{formatCommunityDate(group.created_at)}</dd></div>
                <div><dt>Access</dt><dd>{group.visibility === 'public' ? 'Public browsing' : 'Approved members only'}</dd></div>
              </dl>
            </section>
          </aside>
        </div>
      </section>
    </CommunityFrame>
  );
}

export default GroupDetails;
