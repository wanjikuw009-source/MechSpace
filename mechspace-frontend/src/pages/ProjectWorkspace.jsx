import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import BeamCalculator from './BeamCalculator';
import DesignParameters from './DesignParameters';
import Files from './ProjectFiles';
import ProjectNotes from './ProjectNotes';
import ProjectOverview from './ProjectOverview';
import ProjectCollaborators from './ProjectCollaborators';


function ProjectWorkspace() {
  const { projectId } = useParams();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    let isActive = true;

    const loadProject = async () => {
      try {
        const response = await api.get(`projects/${projectId}/`);

        if (isActive) {
          setProject(response.data);
        }
      } catch (err) {
        if (isActive) {
          setError(
            getApiErrorMessage(err, 'Could not load this project.')
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    loadProject();

    return () => {
      isActive = false;
    };
  }, [projectId]);

  if (loading) {
    return <div className="card">Loading project workspace...</div>;
  }

  if (error) {
    return (
      <div className="card">
        <p className="project-error">{error}</p>
        <Link to="/projects">Back to Projects</Link>
      </div>
    );
  }

  if (!project) {
    return <p>Project not found.</p>;
  }

  const tabs = [
    'overview',
    'calculations',
    'design parameters',
    'files',
    'notes',
  ];
  const isOwner = project.access_role === 'owner';

  return (
    <div className="projects-page">

      <Link to="/projects" className="back-link">
        ← Back to Projects
      </Link>

      <div className="dashboard-header">
        <div>
          <h1>{project.name}</h1>
          <p>
            {project.description || 'No project description provided.'}
          </p>
        </div>

        <div className="project-access-badges">
          <span className="project-status">
            {project.status.replace('_', ' ')}
          </span>
          {!isOwner && (
            <span className="viewer-access-badge">Read-only viewer</span>
          )}
        </div>
      </div>

      {isOwner && <ProjectCollaborators projectId={project.id} />}

      <div className="project-workspace-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? 'active' : ''}
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      <div className="project-workspace-content">

        {activeTab === 'overview' && (
          <ProjectOverview
            project={project}
            onProjectUpdate={setProject}
            onNavigate={setActiveTab}
            readOnly={!isOwner}
          />
        )}

        {activeTab === 'calculations' && (
          <BeamCalculator projectId={project.id} readOnly={!isOwner} />
        )}

        {activeTab === 'design parameters' && (
          <DesignParameters projectId={project.id} readOnly={!isOwner} />
        )}

        {activeTab === 'files' && (
          <Files
            projectId={project.id}
            readOnly={!isOwner}
            canViewFiles={project.can_view_files}
            canDownloadFiles={project.can_download_files}
          />
        )}

        {activeTab === 'notes' && (
          <ProjectNotes projectId={project.id} readOnly={!isOwner} />
        )}

      </div>
    </div>
  );
}

export default ProjectWorkspace;