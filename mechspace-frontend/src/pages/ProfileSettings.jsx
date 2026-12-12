import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getApiErrorMessage,
  getMyProfile,
  updateMyProfile,
} from '../api/axios';

const emptyProfile = {
  display_name: '',
  headline: '',
  bio: '',
  skills: [],
  interests: [],
  account_type: '',
  username: '',
  date_joined: '',
};

function formatDate(value) {
  if (!value) {
    return 'Not available';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
}

function normalizeProfile(data) {
  return {
    ...emptyProfile,
    ...data,
    skills: Array.isArray(data.skills) ? data.skills : [],
    interests: Array.isArray(data.interests) ? data.interests : [],
  };
}

function ProfileSettings({ user }) {
  const [profile, setProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [skillDraft, setSkillDraft] = useState('');
  const [interestDraft, setInterestDraft] = useState('');

  useEffect(() => {
    let active = true;

    getMyProfile()
      .then((data) => {
        if (active) {
          setProfile(normalizeProfile(data));
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            getApiErrorMessage(requestError, 'Could not load your profile.')
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const retryProfileLoad = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getMyProfile();
      setProfile(normalizeProfile(data));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load your profile.'));
    } finally {
      setLoading(false);
    }
  };

  const addEntry = (field, draft, setDraft) => {
    const value = draft.trim();
    if (!value) {
      return;
    }

    if (profile[field].some((entry) => entry.toLowerCase() === value.toLowerCase())) {
      setError('That item is already on your list.');
      return;
    }
    if (profile[field].length >= 30) {
      setError('You can add up to 30 entries in each list.');
      return;
    }

    setProfile((current) => ({
      ...current,
      [field]: [...current[field], value],
    }));
    setDraft('');
    setError('');
    setMessage('');
  };

  const removeEntry = (field, value) => {
    setProfile((current) => ({
      ...current,
      [field]: current[field].filter((entry) => entry !== value),
    }));
    setMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const updated = await updateMyProfile({
        display_name: profile.display_name,
        headline: profile.headline,
        bio: profile.bio,
        skills: profile.skills,
        interests: profile.interests,
      });
      setProfile((current) => ({ ...current, ...updated }));
      setMessage('Your profile has been saved.');
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, 'Could not save your profile.')
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="profile-settings-loading" aria-live="polite">Loading your profile...</p>;
  }

  if (!profile.username && error) {
    return (
      <section className="profile-settings">
        <h1>My profile</h1>
        <p className="profile-settings-error" role="alert">{error}</p>
        <button className="profile-settings-button" onClick={retryProfileLoad} type="button">
          Try again
        </button>
      </section>
    );
  }

  const addListItem = (event, field, draft, setDraft) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addEntry(field, draft, setDraft);
    }
  };

  return (
    <section className="profile-settings">
      <header className="profile-settings-header">
        <div>
          <p className="profile-settings-eyebrow">Member profile</p>
          <h1>My profile</h1>
          <p>
            Share your professional background and choose the engineering
            projects that appear in your public portfolio.
          </p>
        </div>
        {profile.username && (
          <Link
            className="profile-settings-public-link"
            to={`/engineers/${encodeURIComponent(profile.username)}`}
          >
            View public profile
          </Link>
        )}
      </header>

      {error && <p className="profile-settings-error" role="alert">{error}</p>}
      {message && <p className="profile-settings-success" role="status">{message}</p>}

      <form className="profile-settings-form" onSubmit={handleSubmit}>
        <div className="profile-settings-field-grid">
          <label className="profile-settings-field">
            <span>Display name</span>
            <input
              autoComplete="name"
              maxLength={100}
              onChange={(event) => setProfile((current) => ({
                ...current,
                display_name: event.target.value,
              }))}
              value={profile.display_name}
            />
          </label>
          <div className="profile-settings-readonly">
            <span>Username</span>
            <strong>@{profile.username || user?.username}</strong>
          </div>
          <div className="profile-settings-readonly">
            <span>Account type</span>
            <strong>{profile.account_type || 'Member'}</strong>
          </div>
          <div className="profile-settings-readonly">
            <span>Member since</span>
            <strong>{formatDate(profile.date_joined)}</strong>
          </div>
        </div>

        <label className="profile-settings-field">
          <span>Professional headline</span>
          <input
            maxLength={160}
            onChange={(event) => setProfile((current) => ({
              ...current,
              headline: event.target.value,
            }))}
            placeholder="For example, Mechanical engineering student"
            value={profile.headline}
          />
        </label>

        <label className="profile-settings-field">
          <span>Professional biography</span>
          <textarea
            maxLength={1000}
            onChange={(event) => setProfile((current) => ({
              ...current,
              bio: event.target.value,
            }))}
            placeholder="Introduce your engineering background and the work you enjoy."
            rows={5}
            value={profile.bio}
          />
          <small>{profile.bio.length}/1000 characters</small>
        </label>

        <div className="profile-settings-list-group">
          <div>
            <h2>Engineering skills</h2>
            <p>Add tools, methods, and technical capabilities.</p>
          </div>
          <div className="profile-settings-add-row">
            <input
              aria-label="Add an engineering skill"
              maxLength={60}
              onChange={(event) => setSkillDraft(event.target.value)}
              onKeyDown={(event) => addListItem(event, 'skills', skillDraft, setSkillDraft)}
              placeholder="Add a skill"
              value={skillDraft}
            />
            <button
              disabled={!skillDraft.trim() || profile.skills.length >= 30}
              onClick={() => addEntry('skills', skillDraft, setSkillDraft)}
              type="button"
            >
              Add skill
            </button>
          </div>
          <ul className="profile-settings-tags">
            {profile.skills.map((skill) => (
              <li key={skill}>
                <span>{skill}</span>
                <button
                  aria-label={`Remove skill ${skill}`}
                  onClick={() => removeEntry('skills', skill)}
                  type="button"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          {!profile.skills.length && (
            <p className="profile-settings-empty">No skills added yet.</p>
          )}
        </div>

        <div className="profile-settings-list-group">
          <div>
            <h2>Engineering interests</h2>
            <p>Share the engineering disciplines and topics that interest you.</p>
          </div>
          <div className="profile-settings-add-row">
            <input
              aria-label="Add an engineering interest"
              maxLength={60}
              onChange={(event) => setInterestDraft(event.target.value)}
              onKeyDown={(event) => addListItem(event, 'interests', interestDraft, setInterestDraft)}
              placeholder="Add an interest"
              value={interestDraft}
            />
            <button
              disabled={!interestDraft.trim() || profile.interests.length >= 30}
              onClick={() => addEntry('interests', interestDraft, setInterestDraft)}
              type="button"
            >
              Add interest
            </button>
          </div>
          <ul className="profile-settings-tags">
            {profile.interests.map((interest) => (
              <li key={interest}>
                <span>{interest}</span>
                <button
                  aria-label={`Remove interest ${interest}`}
                  onClick={() => removeEntry('interests', interest)}
                  type="button"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          {!profile.interests.length && (
            <p className="profile-settings-empty">No interests added yet.</p>
          )}
        </div>

        <div className="profile-settings-actions">
          <button className="profile-settings-button" disabled={saving} type="submit">
            {saving ? 'Saving profile...' : 'Save profile'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default ProfileSettings;
