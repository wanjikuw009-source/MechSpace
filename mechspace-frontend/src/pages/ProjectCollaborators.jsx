import { useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';

function ProjectCollaborators({ projectId }) {
  const [collaborators, setCollaborators] = useState([]);
  const [username, setUsername] = useState('');
  const [canViewFiles, setCanViewFiles] = useState(true);
  const [canDownloadFiles, setCanDownloadFiles] = useState(false);
  const [editingUsername, setEditingUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const endpoint = `projects/${projectId}/collaborators/`;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await api.get(endpoint);
        if (active) {
          setCollaborators(response.data);
        }
      } catch (requestError) {
        if (active) {
          setError(
            getApiErrorMessage(
              requestError,
              'Could not load project viewers.',
            ),
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [endpoint]);

  const resetForm = () => {
    setUsername('');
    setCanViewFiles(true);
    setCanDownloadFiles(false);
    setEditingUsername('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await api.post(endpoint, {
        username: username.trim(),
        can_view_files: canViewFiles,
        can_download_files: canViewFiles && canDownloadFiles,
      });
      setCollaborators((current) => {
        const existingIndex = current.findIndex(
          (item) => item.collaborator_username.toLowerCase()
            === response.data.collaborator_username.toLowerCase(),
        );
        if (existingIndex === -1) return [...current, response.data];

        return current.map((item, index) => (
          index === existingIndex ? response.data : item
        ));
      });
      setSuccess(
        editingUsername
          ? 'Viewer permissions updated.'
          : 'Viewer access granted.',
      );
      resetForm();
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, 'Could not save viewer access.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const editCollaborator = (collaborator) => {
    setUsername(collaborator.collaborator_username);
    setCanViewFiles(collaborator.can_view_files);
    setCanDownloadFiles(collaborator.can_download_files);
    setEditingUsername(collaborator.collaborator_username);
    setError('');
    setSuccess('');
  };

  const removeCollaborator = async (collaborator) => {
    const confirmed = window.confirm(
      `Remove ${collaborator.collaborator_username}'s access to this project?`,
    );
    if (!confirmed) return;

    setError('');
    setSuccess('');
    try {
      await api.delete(endpoint, {
        data: { username: collaborator.collaborator_username },
      });
      setCollaborators((current) => current.filter(
        (item) => item.id !== collaborator.id,
      ));
      if (editingUsername === collaborator.collaborator_username) {
        resetForm();
      }
      setSuccess('Viewer access removed.');
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, 'Could not remove viewer access.'),
      );
    }
  };

  return (
    <section className="card collaborator-panel">
      <div className="collaborator-panel-heading">
        <div>
          <h2>Project viewers</h2>
          <p>Grant read-only access and control file permissions.</p>
        </div>
      </div>

      {error && <p className="project-error" role="alert">{error}</p>}
      {success && <p className="success-message" role="status">{success}</p>}

      <form className="collaborator-form" onSubmit={handleSubmit}>
        <label className="login-field" htmlFor="collaborator-username">
          Username
          <input
            autoComplete="off"
            id="collaborator-username"
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Enter an existing MechSpace username"
            required
            value={username}
          />
        </label>

        <div className="collaborator-permissions">
          <label>
            <input
              checked={canViewFiles}
              onChange={(event) => {
                setCanViewFiles(event.target.checked);
                if (!event.target.checked) setCanDownloadFiles(false);
              }}
              type="checkbox"
            />
            Allow viewing project files
          </label>
          <label>
            <input
              checked={canDownloadFiles}
              disabled={!canViewFiles}
              onChange={(event) => setCanDownloadFiles(event.target.checked)}
              type="checkbox"
            />
            Allow downloading project files
          </label>
        </div>

        <div className="collaborator-form-actions">
          <button className="add-project-btn" disabled={saving} type="submit">
            {saving
              ? 'Saving...'
              : editingUsername
                ? 'Update viewer'
                : 'Grant viewer access'}
          </button>
          {editingUsername && (
            <button disabled={saving} onClick={resetForm} type="button">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="collaborator-list">
        <h3>People with access</h3>
        {loading ? (
          <p>Loading viewers...</p>
        ) : collaborators.length === 0 ? (
          <p>No viewers have been added to this project.</p>
        ) : (
          collaborators.map((collaborator) => (
            <div className="collaborator-row" key={collaborator.id}>
              <div>
                <strong>{collaborator.collaborator_username}</strong>
                <p>
                  Files: {collaborator.can_view_files ? 'view' : 'hidden'}
                  {' · '}
                  Downloads: {collaborator.can_download_files ? 'allowed' : 'off'}
                </p>
              </div>
              <div className="collaborator-actions">
                <button
                  onClick={() => editCollaborator(collaborator)}
                  type="button"
                >
                  Permissions
                </button>
                <button
                  onClick={() => removeCollaborator(collaborator)}
                  type="button"
                >
                  Remove
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export default ProjectCollaborators;
