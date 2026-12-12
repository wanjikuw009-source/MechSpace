import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
  getApiErrorMessage,
  getPublicProject,
} from '../api/axios';

const statusLabels = {
  planning: 'Planning',
  in_progress: 'In progress',
  completed: 'Completed',
  on_hold: 'On hold',
};

function formatDate(value) {
  if (!value) {
    return 'Date unavailable';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
}

function formatData(value) {
  return JSON.stringify(value, null, 2);
}

function PublicProjectDetails() {
  const { projectId } = useParams();
  const [result, setResult] = useState({
    id: '',
    project: null,
    error: '',
  });

  useEffect(() => {
    const controller = new AbortController();

    getPublicProject(projectId, controller.signal)
      .then((project) => {
        if (!controller.signal.aborted) {
          setResult({ id: projectId, project, error: '' });
          document.title = `${project.name} | Public Project | MechSpace`;
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setResult({
            id: projectId,
            project: null,
            error: getApiErrorMessage(
              requestError,
              'Could not load this public project.'
            ),
          });
        }
      });

    return () => controller.abort();
  }, [projectId]);

  const isCurrentResult = result.id === projectId;
  const project = isCurrentResult ? result.project : null;
  const error = isCurrentResult ? result.error : '';

  if (!isCurrentResult) {
    return (
      <main className="public-project-state public-container" aria-live="polite">
        Loading public project…
      </main>
    );
  }

  if (error || !project) {
    return (
      <main className="public-project-state public-container">
        <p className="public-eyebrow">Project library</p>
        <h1>Project unavailable</h1>
        <p role="alert">
          {error || 'This project is not available in the public library.'}
        </p>
        <Link className="public-button public-button-primary" to="/explore">
          Return to Explore
        </Link>
      </main>
    );
  }

  const calculations = Array.isArray(project.calculations)
    ? project.calculations
    : [];
  const parameters = Array.isArray(project.design_parameters)
    ? project.design_parameters
    : [];

  return (
    <main className="public-project-details">
      <section className="public-project-detail-hero">
        <div className="public-container">
          <Link className="public-project-back-link" to="/explore">
            <span aria-hidden="true">←</span> Explore projects
          </Link>
          <div className="public-project-detail-heading">
            <p className="public-eyebrow">Public engineering project</p>
            <div className="public-project-detail-tags">
              <span>{project.project_type || 'Engineering'}</span>
              <span>{statusLabels[project.status] || project.status}</span>
            </div>
            <h1>{project.name}</h1>
            <p className="public-project-detail-description">
              {project.description || 'The project owner has not added a public summary.'}
            </p>
          </div>
          <div className="public-project-detail-art" aria-hidden="true">
            <span>MECHSPACE / PROJECT</span>
            <strong>{project.project_type || 'Engineering'}</strong>
            <i />
          </div>
        </div>
      </section>

      <div className="public-container public-project-details-content">
        <aside className="public-project-creator-panel">
          <p className="public-eyebrow">Project creator</p>
          <Link
            className="public-project-creator-link"
            to={`/engineers/${encodeURIComponent(project.creator_username)}`}
          >
            <span className="public-project-creator-avatar" aria-hidden="true">
              {(project.creator_display_name || project.creator_username)
                .slice(0, 1)
                .toUpperCase()}
            </span>
            <span>
              <strong>{project.creator_display_name}</strong>
              <small>@{project.creator_username}</small>
            </span>
          </Link>
          <div className="public-project-creator-divider" />
          <span className="public-project-date-label">Project date</span>
          <time dateTime={project.created_at}>{formatDate(project.created_at)}</time>
          <Link
            className="public-project-profile-button"
            to={`/engineers/${encodeURIComponent(project.creator_username)}`}
          >
            View engineer profile
          </Link>
        </aside>

        <div className="public-project-details-main">
          <section className="public-project-detail-section">
            <p className="public-eyebrow">Overview</p>
            <h2>Project summary</h2>
            <p className="public-project-summary">
              {project.description || 'The project owner has not added a public summary.'}
            </p>
          </section>

          {project.public_calculations && (
            <section className="public-project-detail-section">
              <p className="public-eyebrow">Owner-approved information</p>
              <h2>Public calculations</h2>
              {calculations.length ? (
                <div className="public-project-calculation-list">
                  {calculations.map((calculation) => (
                    <details className="public-project-calculation" key={calculation.id}>
                      <summary>
                        <span>
                          <strong>{calculation.name}</strong>
                          <small>{calculation.calculation_type}</small>
                        </span>
                        <time dateTime={calculation.created_at}>
                          {formatDate(calculation.created_at)}
                        </time>
                      </summary>
                      <div className="public-project-calculation-data">
                        <div>
                          <h3>Inputs</h3>
                          <pre>{formatData(calculation.inputs)}</pre>
                        </div>
                        <div>
                          <h3>Results</h3>
                          <pre>{formatData(calculation.results)}</pre>
                        </div>
                      </div>
                    </details>
                  ))}
                </div>
              ) : (
                <p className="public-project-empty">
                  The owner has allowed calculations, but none are currently saved.
                </p>
              )}
            </section>
          )}

          {project.public_design_parameters && (
            <section className="public-project-detail-section">
              <p className="public-eyebrow">Owner-approved information</p>
              <h2>Public design parameters</h2>
              {parameters.length ? (
                <div className="public-project-parameter-grid">
                  {parameters.map((parameter) => (
                    <article className="public-project-parameter" key={parameter.id}>
                      <span>{parameter.category || 'Design parameter'}</span>
                      <h3>{parameter.name}</h3>
                      <strong>
                        {parameter.value}{parameter.unit ? ` ${parameter.unit}` : ''}
                      </strong>
                      {parameter.description && <p>{parameter.description}</p>}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="public-project-empty">
                  The owner has allowed design parameters, but none are currently saved.
                </p>
              )}
            </section>
          )}

          <p className="public-project-privacy-note">
            Only project information specifically permitted by its owner appears
            here. Project notes and uploaded files are not included.
          </p>
        </div>
      </div>
    </main>
  );
}

export default PublicProjectDetails;
