import { useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';
import ProjectFiles from './ProjectFiles';

function Files() {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      try {
        const response = await api.get('projects/');
        if (active) {
          setProjects(response.data);
          setSelectedProjectId((current) => (
            current || String(response.data[0]?.id || '')
          ));
        }
      } catch (requestError) {
        if (active) {
          setError(
            getApiErrorMessage(requestError, 'Could not load your projects.')
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProjects();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="files-page">
      <div className="dashboard-header">
        <div>
          <h1>Project Files</h1>
          <p>Store, organize, preview, and download your engineering documents.</p>
        </div>
      </div>

      {error && <p className="project-error" role="alert">{error}</p>}

      {loading ? (
        <div className="card">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="card empty-state">
          <h3>Create a project to upload and organize its files.</h3>
        </div>
      ) : (
        <>
          <label className="file-project-select">
            Select project
            <select
              value={selectedProjectId}
              onChange={(event) => setSelectedProjectId(event.target.value)}
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          {selectedProjectId && (
            <ProjectFiles
              key={selectedProjectId}
              projectId={selectedProjectId}
            />
          )}
        </>
      )}
    </div>
  );
}

export default Files;
