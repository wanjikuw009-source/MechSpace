import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { getApiErrorMessage, getPublicEngineerProfile } from '../api/axios';
import './community/Community.css';

function formatDate(value) {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'long',
    }).format(date);
}

function initialsFor(name, username) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('');

  return (initials || username.slice(0, 2)).toUpperCase();
}

function EngineerProfile({ currentUser }) {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setError('');

      try {
        const data = await getPublicEngineerProfile(username);
        if (active) {
          setProfile(data);
          document.title = `${data.display_name} | Engineer Portfolio | MechSpace`;
        }
      } catch (requestError) {
        if (active) {
          setError(
            getApiErrorMessage(
              requestError,
              'Could not load this engineer profile.'
            )
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [username]);

  if (loading) {
    return (
      <main className="public-engineer-state public-container" aria-live="polite">
        <p>Loading engineer profile...</p>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="public-engineer-state public-container">
        <h1>Profile unavailable</h1>
        <p role="alert">{error || 'This engineer profile could not be found.'}</p>
        <Link className="public-button public-button-primary" to="/engineering-projects">
          Explore engineering projects
        </Link>
      </main>
    );
  }

  const isOwner = currentUser?.username === profile.username;
  const joined = formatDate(profile.date_joined);
  const skills = Array.isArray(profile.skills) ? profile.skills : [];
  const interests = Array.isArray(profile.interests) ? profile.interests : [];
  const projects = Array.isArray(profile.portfolio_projects)
    ? profile.portfolio_projects
    : [];
  const displayName = profile.display_name || profile.username;

  return (
    <main className="public-engineer-profile">
      <section className="public-engineer-hero">
        <div className="public-container">
          <Link className="public-engineer-back-link" to="/engineering-projects">
            <span aria-hidden="true">←</span> Engineering projects
          </Link>
          <div className="public-engineer-identity">
            <div className="public-engineer-avatar" aria-hidden="true">
              {initialsFor(displayName, profile.username)}
            </div>
            <div className="public-engineer-heading">
              <p className="public-eyebrow">MechSpace member profile</p>
              <h1>{displayName}</h1>
              <p className="public-engineer-username">@{profile.username}</p>
              {profile.headline && (
                <p className="public-engineer-headline">{profile.headline}</p>
              )}
              <div className="public-engineer-meta">
                {profile.account_type && (
                  <span>{profile.account_type}</span>
                )}
                {joined && <span>Member since {joined}</span>}
              </div>
              {isOwner && (
                <Link
                  className="public-button public-button-primary"
                  to="/profile"
                >
                  Edit profile
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="public-container public-engineer-content">
        <section className="public-engineer-section public-engineer-biography">
          <p className="public-eyebrow">Profile</p>
          <h2>About</h2>
          {profile.bio ? (
            <p className="public-engineer-bio">{profile.bio}</p>
          ) : (
            <p className="public-engineer-empty">
              This member has not added a professional biography yet.
            </p>
          )}
        </section>

        <div className="public-engineer-details">
          <section className="public-engineer-section">
            <p className="public-eyebrow">Capabilities</p>
            <h2>Engineering skills</h2>
            {skills.length ? (
              <ul className="public-engineer-tags">
                {skills.map((skill) => <li key={skill}>{skill}</li>)}
              </ul>
            ) : (
              <p className="public-engineer-empty">
                No engineering skills have been listed yet.
              </p>
            )}
          </section>

          <section className="public-engineer-section">
            <p className="public-eyebrow">Areas of focus</p>
            <h2>Engineering interests</h2>
            {interests.length ? (
              <ul className="public-engineer-tags">
                {interests.map((interest) => <li key={interest}>{interest}</li>)}
              </ul>
            ) : (
              <p className="public-engineer-empty">
                No engineering interests have been listed yet.
              </p>
            )}
          </section>
        </div>

        <section className="public-engineer-section public-engineer-portfolio">
          <div className="public-engineer-portfolio-heading">
            <div>
              <p className="public-eyebrow">Selected work</p>
              <h2>Public portfolio</h2>
            </div>
            <span>{projects.length} {projects.length === 1 ? 'project' : 'projects'}</span>
          </div>
          {projects.length ? (
            <div className="public-engineer-project-grid">
              {projects.map((project) => (
                <article className="public-engineer-project" key={project.id}>
                  <div className="public-engineer-project-topline">
                    <span>{project.project_type || 'Engineering project'}</span>
                    <span>{project.status.replace('_', ' ')}</span>
                  </div>
                  <h3>{project.name}</h3>
                  <p>
                    {project.description || 'No public project summary has been added.'}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <div className="public-engineer-empty-panel">
              <h3>No public projects yet</h3>
              <p>
                Projects appear here only after their owner chooses to publish
                them. Private project details and workspace records are not shown.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default EngineerProfile;
