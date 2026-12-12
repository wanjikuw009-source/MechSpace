import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  createEngineeringGroup,
  getApiErrorMessage,
  getEngineeringGroups,
  joinEngineeringGroup,
} from '../../api/axios';
import {
  CommunityFrame,
  CommunityHero,
  CommunityPagination,
  CommunityState,
} from './CommunityPrimitives';
import { groupCategories } from './communityData';
import './Community.css';

function GroupCard({ currentUser, group, onJoined }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canOpen = group.viewer_role === 'owner'
    || group.membership_status === 'approved'
    || group.visibility === 'public';

  const join = async () => {
    setBusy(true);
    setError('');
    try {
      const membership = await joinEngineeringGroup(group.id);
      onJoined(group.id, membership);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not join this group.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="community-group-card">
      {group.cover_url && (
        <img alt="" className="community-card-cover" loading="lazy" src={group.cover_url} />
      )}
      <div className="community-group-card-topline">
        <span className="community-category">{group.category_label}</span>
        <span className={`community-visibility visibility-${group.visibility}`}>
          {group.visibility}
        </span>
      </div>
      <h3>
        <Link to={`/groups/${group.id}`}>{group.name}</Link>
      </h3>
      <p>{group.description}</p>
      <div className="community-group-meta">
        <Link to={`/engineers/${encodeURIComponent(group.owner_username)}`}>
          {group.owner_display_name}
        </Link>
        <span>{group.member_count} members</span>
        <span>{group.discussion_count} discussions</span>
      </div>
      <div className="community-group-actions">
        {canOpen && (
          <Link className="community-button community-button-outline" to={`/groups/${group.id}`}>
            Open group
          </Link>
        )}
        {currentUser && !group.membership_status && group.viewer_role !== 'owner' && (
          <button
            className="community-button community-button-primary"
            disabled={busy}
            onClick={join}
            type="button"
          >
            {busy ? 'Joining…' : 'Join group'}
          </button>
        )}
        {group.membership_status === 'pending' && (
          <span className="community-pending-label">Access requested</span>
        )}
        {!currentUser && group.visibility === 'public' && (
          <Link className="community-text-button" to="/login">Sign in to join</Link>
        )}
      </div>
      {error && <p className="community-inline-error" role="alert">{error}</p>}
    </article>
  );
}

function NewGroupForm({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      await createEngineeringGroup(formData);
      form.reset();
      setOpen(false);
      onCreated();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not create this group.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="community-create-panel">
      <div className="community-create-heading">
        <div>
          <p className="community-eyebrow">Build your network</p>
          <h2>Create an engineering group</h2>
        </div>
        <button
          className="community-button community-button-primary"
          onClick={() => setOpen((value) => !value)}
          type="button"
        >
          {open ? 'Cancel' : 'Create group'}
        </button>
      </div>
      {open && (
        <form className="community-form" onSubmit={submit}>
          <label>
            Group name
            <input maxLength={120} minLength={3} name="name" required />
          </label>
          <label>
            Description
            <textarea maxLength={3000} minLength={10} name="description" required rows={4} />
          </label>
          <div className="community-form-grid">
            <label>
              Category
              <select defaultValue="mechanical_design" name="category">
                {groupCategories.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              Visibility
              <select defaultValue="public" name="visibility">
                <option value="public">Public — anyone can browse</option>
                <option value="private">Private — approved members only</option>
              </select>
            </label>
          </div>
          <label>
            Cover image <span className="community-field-note">(JPEG, PNG or WebP; up to 5 MB)</span>
            <input accept="image/jpeg,image/png,image/webp" name="cover_image" type="file" />
          </label>
          {error && <p className="community-form-error" role="alert">{error}</p>}
          <button className="community-button community-button-primary" disabled={saving} type="submit">
            {saving ? 'Creating…' : 'Create group'}
          </button>
        </form>
      )}
    </div>
  );
}

function GroupsDirectory({ currentUser }) {
  const [filters, setFilters] = useState({ search: '', category: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      getEngineeringGroups({ ...filters, page }, controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) {
            setResult(data);
          }
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) {
            setError(getApiErrorMessage(requestError, 'Could not load engineering groups.'));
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
  }, [filters, page, retry]);

  const groups = result?.results || [];

  return (
    <CommunityFrame current="groups">
      <CommunityHero
        aside={(
          <div className="community-hero-note">
            <span>Focused technical spaces</span>
            <strong>Work through engineering questions together.</strong>
            <p>Public groups are discoverable; private groups show content only to approved members.</p>
          </div>
        )}
        description="Find a discipline-focused group or create a space for constructive engineering discussion."
        title="Engineering groups"
      />
      <section className="community-content community-shell">
        {currentUser ? (
          <NewGroupForm onCreated={() => setRetry((value) => value + 1)} />
        ) : (
          <div className="community-create-panel community-signin-panel">
            <div>
              <p className="community-eyebrow">Join the conversation</p>
              <h2>Sign in to create or join groups</h2>
            </div>
            <Link className="community-button community-button-primary" to="/login">Sign in</Link>
          </div>
        )}
        <div className="community-heading-row">
          <div>
            <p className="community-eyebrow">Browse by discipline</p>
            <h2>Explore groups</h2>
          </div>
          <span className="community-result-count">
            {loading ? 'Updating…' : `${result?.count || 0} groups`}
          </span>
        </div>
        <form className="community-filters" onSubmit={(event) => event.preventDefault()}>
          <label className="community-search-field">
            <span className="community-visually-hidden">Search groups</span>
            <span aria-hidden="true">⌕</span>
            <input
              maxLength={100}
              onChange={(event) => {
                setFilters((current) => ({ ...current, search: event.target.value }));
                setPage(1);
              }}
              placeholder="Search group names and descriptions"
              type="search"
              value={filters.search}
            />
          </label>
          <label>
            <span className="community-visually-hidden">Filter groups by category</span>
            <select
              onChange={(event) => {
                setFilters((current) => ({ ...current, category: event.target.value }));
                setPage(1);
              }}
              value={filters.category}
            >
              <option value="">All categories</option>
              {groupCategories.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        </form>
        <CommunityState
          empty={!loading && !error && groups.length === 0}
          error={error}
          loading={loading}
          retry={() => setRetry((value) => value + 1)}
        />
        {!loading && !error && groups.length > 0 && (
          <div className="community-group-grid">
            {groups.map((group) => (
              <GroupCard
                currentUser={currentUser}
                group={group}
                key={group.id}
                onJoined={(groupId, membership) => {
                  setResult((current) => ({
                    ...current,
                    results: current.results.map((item) => (
                      item.id === groupId
                        ? { ...item, membership_status: membership.status }
                        : item
                    )),
                  }));
                }}
              />
            ))}
          </div>
        )}
        <CommunityPagination count={result?.count} onChange={setPage} page={page} />
      </section>
    </CommunityFrame>
  );
}

export default GroupsDirectory;
