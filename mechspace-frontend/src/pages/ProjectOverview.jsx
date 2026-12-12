import { useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';

const statusSteps = [
  { value: 'planning', label: 'Planning' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

const activityTabs = {
  Calculation: 'calculations',
  'Design parameter': 'design parameters',
  File: 'files',
  Note: 'notes',
};

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : 'Not available';
}

function ProjectOverview({
  project,
  onProjectUpdate,
  onNavigate,
  readOnly = false,
}) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [savingPublicData, setSavingPublicData] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadOverview() {
      try {
        const response = await api.get(
          `projects/${project.id}/overview/`
        );
        if (active) {
          setOverview(response.data);
          setError('');
        }
      } catch (requestError) {
        if (active) {
          setError(
            getApiErrorMessage(
              requestError,
              'Could not load project overview.'
            )
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadOverview();

    return () => {
      active = false;
    };
  }, [project.id]);

  const updateStatus = async (event) => {
    const status = event.target.value;
    setSavingStatus(true);
    setError('');

    try {
      const response = await api.patch(
        `projects/${project.id}/`,
        { status }
      );
      onProjectUpdate(response.data);
      setOverview((current) => current && ({
        ...current,
        project: response.data,
      }));
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, 'Could not update project status.')
      );
    } finally {
      setSavingStatus(false);
    }
  };

  const updateVisibility = async (event) => {
    const visibility = event.target.value;
    setSavingVisibility(true);
    setError('');

    try {
      const response = await api.patch(
        `projects/${project.id}/`,
        { visibility }
      );
      onProjectUpdate(response.data);
      setOverview((current) => current && ({
        ...current,
        project: response.data,
      }));
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          'Could not update project portfolio visibility.'
        )
      );
    } finally {
      setSavingVisibility(false);
    }
  };

  const updatePublicDataPermission = async (field, enabled) => {
    setSavingPublicData(true);
    setError('');

    try {
      const response = await api.patch(
        `projects/${project.id}/`,
        { [field]: enabled }
      );
      onProjectUpdate(response.data);
      setOverview((current) => current && ({
        ...current,
        project: response.data,
      }));
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          'Could not update public project content permissions.'
        )
      );
    } finally {
      setSavingPublicData(false);
    }
  };

  const statistics = overview?.statistics;
  const activeStep = statusSteps.findIndex(
    (step) => step.value === project.status
  );
  const recentActivity = overview?.recent_activity || [];

  return (
    <div className="project-overview">
      {error && <p className="project-error" role="alert">{error}</p>}

      <section className="overview-section">
        <div className="section-heading">
          <div>
            <h2>Project Information</h2>
            <p className="overview-muted">Project details and current status.</p>
          </div>
          {readOnly ? (
            <div className="status-control">
              <span>Project status</span>
              <strong>{project.status.replace('_', ' ')}</strong>
            </div>
          ) : (
            <label className="status-control">
              <span>Update status</span>
              <select
                value={project.status}
                onChange={updateStatus}
                disabled={savingStatus}
              >
                <option value="planning">Planning</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="on_hold">On Hold</option>
              </select>
            </label>
          )}
        </div>

        <div className="overview-details-grid">
          <article className="card overview-detail">
            <span>Project name</span>
            <strong>{project.name}</strong>
          </article>
          <article className="card overview-detail">
            <span>Project type</span>
            <strong>{project.project_type || 'Not specified'}</strong>
          </article>
          <article className="card overview-detail overview-description">
            <span>Description</span>
            <p>{project.description || 'No description provided.'}</p>
          </article>
          <article className="card overview-detail">
            <span>Created</span>
            <strong>{formatDate(project.created_at)}</strong>
          </article>
          <article className="card overview-detail">
            <span>Last updated</span>
            <strong>{formatDate(project.updated_at)}</strong>
          </article>
        </div>
      </section>

      <section className="overview-section">
        <div className="section-heading">
          <div>
            <h2>Public project information</h2>
            <p className="overview-muted">
              These choices apply only when the project is public. Notes, files,
              and collaborator access are not published by these settings.
            </p>
          </div>
        </div>
        {readOnly ? (
          <div className="project-public-data-status">
            <p>
              Calculations: {project.public_calculations ? 'included' : 'not included'}
            </p>
            <p>
              Design parameters: {project.public_design_parameters ? 'included' : 'not included'}
            </p>
          </div>
        ) : (
          <div className="project-public-data-controls">
            <label>
              <input
                checked={Boolean(project.public_calculations)}
                disabled={savingPublicData}
                onChange={(event) => updatePublicDataPermission(
                  'public_calculations',
                  event.target.checked
                )}
                type="checkbox"
              />
              <span>
                Publish calculations, including their inputs and results
              </span>
            </label>
            <label>
              <input
                checked={Boolean(project.public_design_parameters)}
                disabled={savingPublicData}
                onChange={(event) => updatePublicDataPermission(
                  'public_design_parameters',
                  event.target.checked
                )}
                type="checkbox"
              />
              <span>
                Publish design parameter names, values, units, and descriptions
              </span>
            </label>
          </div>
        )}
      </section>

      <section className="overview-section">
        <div className="section-heading">
          <div>
            <h2>Portfolio visibility</h2>
            <p className="overview-muted">
              Public profiles show only the project summary. Calculations,
              notes, files, and design parameters are not published, and
              existing project sharing permissions remain separate.
            </p>
          </div>
          {readOnly ? (
            <div className="status-control">
              <span>Current visibility</span>
              <strong>{project.visibility === 'public' ? 'Public' : 'Private'}</strong>
            </div>
          ) : (
            <label className="status-control">
              <span>Show on public profile</span>
              <select
                aria-label="Project portfolio visibility"
                value={project.visibility || 'private'}
                onChange={updateVisibility}
                disabled={savingVisibility}
              >
                <option value="private">Private</option>
                <option value="public">Public</option>
              </select>
            </label>
          )}
        </div>
      </section>

      <section className="overview-section">
        <h2>Project Progress</h2>
        {project.status === 'on_hold' ? (
          <div className="overview-on-hold">
            <strong>On Hold</strong>
            <p>Progress is paused. Resume the project by changing its status.</p>
          </div>
        ) : (
          <ol className="project-progress-steps" aria-label="Project status progress">
            {statusSteps.map((step, index) => (
              <li
                className={index <= activeStep ? 'is-active' : ''}
                key={step.value}
                aria-current={index === activeStep ? 'step' : undefined}
              >
                <span className="progress-step-marker">{index + 1}</span>
                <span>{step.label}</span>
              </li>
            ))}
          </ol>
        )}
        <p className="overview-muted">
          Current status: <strong>{project.status.replace('_', ' ')}</strong>.
          This tracker reflects the saved project status, not a measured completion percentage.
        </p>
      </section>

      <section className="overview-section">
        <h2>Project Statistics</h2>
        {loading ? (
          <p>Loading project statistics...</p>
        ) : statistics ? (
          <div className="overview-stat-grid">
            <button type="button" className="stat-card" onClick={() => onNavigate('calculations')}>
              <span>Saved calculations</span>
              <strong>{statistics.calculations}</strong>
            </button>
            <button type="button" className="stat-card" onClick={() => onNavigate('design parameters')}>
              <span>Design parameters</span>
              <strong>{statistics.design_parameters}</strong>
            </button>
            <button type="button" className="stat-card" onClick={() => onNavigate('files')}>
              <span>Uploaded files</span>
              <strong>{statistics.files}</strong>
            </button>
            <button type="button" className="stat-card" onClick={() => onNavigate('notes')}>
              <span>Project notes</span>
              <strong>{statistics.notes}</strong>
            </button>
          </div>
        ) : (
          <p>Project statistics are unavailable.</p>
        )}
      </section>

      <section className="overview-section">
        <div className="section-heading">
          <div>
            <h2>Recent Activity</h2>
            <p className="overview-muted">Latest saved project records.</p>
          </div>
        </div>
        {loading ? (
          <p>Loading recent activity...</p>
        ) : !overview ? (
          <p>Recent activity is unavailable.</p>
        ) : recentActivity.length === 0 ? (
          <div className="card overview-empty">
            No calculations, parameters, files, or notes have been recorded yet.
          </div>
        ) : (
          <div className="overview-activity-list">
            {recentActivity.map((activity, index) => (
              <button
                className="overview-activity"
                key={`${activity.type}-${activity.title}-${activity.date}-${index}`}
                type="button"
                onClick={() => onNavigate(activityTabs[activity.type] || 'overview')}
              >
                <span className="activity-type">{activity.type}</span>
                <span className="activity-description">
                  <strong>{activity.title}</strong>
                  {activity.detail && <small>{activity.detail}</small>}
                </span>
                <time dateTime={activity.date}>{formatDate(activity.date)}</time>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="overview-section">
        <h2>Quick Actions</h2>
        <div className="overview-quick-actions">
          <button type="button" onClick={() => onNavigate('calculations')}>Calculations</button>
          <button type="button" onClick={() => onNavigate('design parameters')}>Design Parameters</button>
          <button type="button" onClick={() => onNavigate('files')}>Files</button>
          <button type="button" onClick={() => onNavigate('notes')}>Notes</button>
        </div>
      </section>
    </div>
  );
}

export default ProjectOverview;
