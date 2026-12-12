import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';

const emptyForm = {
  name: '',
  description: '',
  project_type: '',
  status: 'planning',
};

function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [formData, setFormData] = useState(emptyForm);

  const [saving, setSaving] = useState(false);
  const [deletingProjectId, setDeletingProjectId] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    let isActive = true;

    const loadProjects = async () => {
      try {
        const response = await api.get('projects/');

        if (isActive) {
          setProjects(response.data);
          setLoadError('');
        }
      } catch (error) {
        if (isActive) {
          setLoadError(
            getApiErrorMessage(error, 'Could not load projects.')
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    loadProjects();

    return () => {
      isActive = false;
    };
  }, []);

  const openCreateForm = () => {
    setEditingProjectId(null);
    setFormData(emptyForm);
    setActionError('');
    setShowForm(true);
  };

  const openEditForm = (project) => {
    setEditingProjectId(project.id);

    setFormData({
      name: project.name,
      description: project.description || '',
      project_type: project.project_type || '',
      status: project.status,
    });

    setActionError('');
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingProjectId(null);
    setFormData(emptyForm);
    setActionError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const projectData = {
      ...formData,
      name: formData.name.trim(),
    };

    if (!projectData.name) {
      setActionError('Please enter a project name.');
      return;
    }

    setSaving(true);
    setActionError('');

    try {
      if (editingProjectId === null) {
        const response = await api.post('projects/', projectData);

        setProjects((currentProjects) => [
          ...currentProjects,
          response.data,
        ]);
      } else {
        const response = await api.patch(
          `projects/${editingProjectId}/`,
          projectData
        );

        setProjects((currentProjects) =>
          currentProjects.map((project) =>
            project.id === editingProjectId
              ? response.data
              : project
          )
        );
      }

      closeForm();
    } catch (error) {
      setActionError(
        getApiErrorMessage(
          error,
          editingProjectId === null
            ? 'Could not create project.'
            : 'Could not update project.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteProject = async (project) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name}"?`
    );

    if (!confirmed) return;

    setDeletingProjectId(project.id);
    setActionError('');

    try {
      await api.delete(`projects/${project.id}/`);

      setProjects((currentProjects) =>
        currentProjects.filter(
          (item) => item.id !== project.id
        )
      );
    } catch (error) {
      setActionError(
        getApiErrorMessage(error, 'Could not delete project.')
      );
    } finally {
      setDeletingProjectId(null);
    }
  };

  const filteredProjects = projects.filter((project) => {
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      (project.name || '').toLowerCase().includes(search) ||
      (project.project_type || '').toLowerCase().includes(search) ||
      (project.description || '').toLowerCase().includes(search);

    const matchesStatus =
      statusFilter === 'all' ||
      project.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const inProgress = projects.filter(
    (project) => project.status === 'in_progress'
  ).length;

  const completed = projects.filter(
    (project) => project.status === 'completed'
  ).length;

  return (
    <div className="projects-page">

      <div className="dashboard-header">
        <div>
          <h1>My Projects</h1>
          <p>Organize, manage and track your engineering projects.</p>
        </div>

        <button
          className="add-project-btn"
          onClick={openCreateForm}
        >
          + Create Project
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span>Total Projects</span>
          <h2>{projects.length}</h2>
          <p>All your projects</p>
        </div>

        <div className="stat-card">
          <span>In Progress</span>
          <h2>{inProgress}</h2>
          <p>Currently active</p>
        </div>

        <div className="stat-card">
          <span>Completed</span>
          <h2>{completed}</h2>
          <p>Finished projects</p>
        </div>
      </div>

      <div className="project-controls">
        <input
          type="text"
          placeholder="Search your projects..."
          value={searchTerm}
          onChange={(event) =>
            setSearchTerm(event.target.value)
          }
        />

        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value)
          }
        >
          <option value="all">All Projects</option>
          <option value="planning">Planning</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="on_hold">On Hold</option>
        </select>
      </div>

      {actionError && (
        <p className="project-error" role="alert">
          {actionError}
        </p>
      )}

      {showForm && (
        <div className="card project-form">
          <h3>
            {editingProjectId === null
              ? 'Create New Project'
              : 'Edit Project'}
          </h3>

          <form onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Project Name"
              value={formData.name}
              onChange={(event) =>
                setFormData({
                  ...formData,
                  name: event.target.value,
                })
              }
              required
            />

            <textarea
              placeholder="Project Description"
              value={formData.description}
              onChange={(event) =>
                setFormData({
                  ...formData,
                  description: event.target.value,
                })
              }
            />

            <input
              type="text"
              placeholder="Project Type (e.g. Machine Design)"
              value={formData.project_type}
              onChange={(event) =>
                setFormData({
                  ...formData,
                  project_type: event.target.value,
                })
              }
            />

            <select
              value={formData.status}
              onChange={(event) =>
                setFormData({
                  ...formData,
                  status: event.target.value,
                })
              }
            >
              <option value="planning">Planning</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="on_hold">On Hold</option>
            </select>

            <button
              type="submit"
              className="add-project-btn"
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Project'}
            </button>

            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
            >
              Cancel
            </button>
          </form>
        </div>
      )}

      <div className="card projects-container">
        <div className="section-heading">
          <h3>All Projects</h3>
        </div>

        {loading ? (
          <p>Loading projects...</p>
        ) : loadError ? (
          <p className="project-error" role="alert">
            {loadError}
          </p>
        ) : filteredProjects.length === 0 ? (
          <div className="empty-state">
            <h2>📁</h2>

            <h3>
              {projects.length === 0
                ? 'No projects created yet'
                : 'No matching projects found'}
            </h3>

            <p>
              {projects.length === 0
                ? 'Start by creating your first engineering project.'
                : 'Try changing your search or status filter.'}
            </p>

            {projects.length === 0 && (
              <button
                className="add-project-btn"
                onClick={openCreateForm}
              >
                + Create Your First Project
              </button>
            )}
          </div>
        ) : (
          <div className="projects-list">
            {filteredProjects.map((project) => (
              <div className="project-item" key={project.id}>
                <div>

                  <h3>
  <Link to={`/projects/${project.id}`}>
    {project.name}
  </Link>
</h3>

                  <p>
                    {project.description ||
                      'No description provided.'}
                  </p>

                  <small>
                    {project.project_type ||
                      'General Engineering'}
                  </small>
                </div>

                <span className="project-status">
                  {project.status.replace('_', ' ')}
                </span>

                {project.access_role === 'owner' ? (
                  <div className="project-item-actions">
                    <button
                      type="button"
                      onClick={() => openEditForm(project)}
                      disabled={deletingProjectId === project.id}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteProject(project)}
                      disabled={deletingProjectId === project.id}
                    >
                      {deletingProjectId === project.id
                        ? 'Deleting...'
                        : 'Delete'}
                    </button>
                  </div>
                ) : (
                  <span className="viewer-access-badge">Read-only viewer</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Projects;