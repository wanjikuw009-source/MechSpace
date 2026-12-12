import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';

const fileAccept = '.pdf,.dwg,.dxf,.step,.stp,.stl,.xlsx,.xls,.docx,.doc,.png,.jpg,.jpeg,.zip';

const fileGroups = {
  pdf: ['pdf'],
  cad: ['dwg', 'dxf', 'step', 'stp', 'stl'],
  office: ['xlsx', 'xls', 'docx', 'doc'],
  images: ['png', 'jpg', 'jpeg'],
  archives: ['zip'],
};

function formatFileSize(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function ProjectFiles({
  projectId,
  readOnly = false,
  canViewFiles = true,
  canDownloadFiles = true,
}) {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [description, setDescription] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileInput = useRef(null);

  const fetchFiles = useCallback(async () => {
    if (!canViewFiles) return [];

    const response = await api.get(
      `project-files/?project=${encodeURIComponent(projectId)}`
    );
    return response.data;
  }, [projectId, canViewFiles]);

  useEffect(() => {
    let active = true;

    async function loadFiles() {
      try {
        const projectFiles = await fetchFiles();
        if (active) {
          setFiles(projectFiles);
          setError('');
        }
      } catch (requestError) {
        if (active) {
          setError(
            getApiErrorMessage(requestError, 'Could not load project files.')
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadFiles();
    return () => {
      active = false;
    };
  }, [fetchFiles]);

  const refreshFiles = async () => {
    const projectFiles = await fetchFiles();
    setFiles(projectFiles);
  };

  const selectDroppedFiles = (event) => {
    event.preventDefault();
    setError('');
    const droppedFiles = Array.from(event.dataTransfer.files);
    if (droppedFiles.length > 1) {
      setError('Upload one file at a time so progress can be tracked accurately.');
      return;
    }
    setSelectedFile(droppedFiles[0] || null);
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    if (!selectedFile) {
      setError('Choose a file before uploading.');
      return;
    }

    const formData = new FormData();
    formData.append('project', projectId);
    formData.append('file', selectedFile);
    formData.append('description', description.trim());

    setUploading(true);
    setUploadProgress(0);
    setError('');
    setSuccess('');

    try {
      await api.post('project-files/', formData, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(
              Math.round((progressEvent.loaded / progressEvent.total) * 100)
            );
          }
        },
      });

      setSelectedFile(null);
      setDescription('');
      if (fileInput.current) fileInput.current.value = '';
      setSuccess('File uploaded successfully.');
      try {
        await refreshFiles();
      } catch (requestError) {
        setError(
          getApiErrorMessage(
            requestError,
            'The file was uploaded, but the file list could not be refreshed.'
          )
        );
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not upload this file.'));
    } finally {
      setUploading(false);
    }
  };

  const deleteFile = async (projectFile) => {
    if (!window.confirm(`Delete "${projectFile.original_name}"?`)) return;

    setError('');
    setSuccess('');
    try {
      await api.delete(`project-files/${projectFile.id}/`);
      setFiles((currentFiles) =>
        currentFiles.filter((file) => file.id !== projectFile.id)
      );
      setSuccess('File deleted successfully.');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not delete this file.'));
    }
  };

  const filteredFiles = files.filter((file) => {
    const extension = file.file_type.toLowerCase();
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch = `${file.original_name} ${file.description}`.toLowerCase()
      .includes(query);
    const matchesType = typeFilter === 'all'
      || (fileGroups[typeFilter] || []).includes(extension);
    return matchesSearch && matchesType;
  });

  return (
    <div className="project-files">
      <div className="dashboard-header">
        <div>
          <h2>Project Files</h2>
          <p>Upload and manage drawings, calculations, and project documents.</p>
        </div>
      </div>

      {error && <p className="project-error" role="alert">{error}</p>}
      {success && <p className="success-message" role="status">{success}</p>}

      {!readOnly && (
        <form className="card project-file-upload" onSubmit={handleUpload}>
        <div
          className="project-file-dropzone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={selectDroppedFiles}
        >
          <div className="upload-icon">⇧</div>
          <h3>Upload a project file</h3>
          <p>Drop one file here or choose a file from your device.</p>
          <input
            ref={fileInput}
            id={`project-file-${projectId}`}
            type="file"
            accept={fileAccept}
            onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
            disabled={uploading}
          />
          <small>
            PDF, DWG, DXF, STEP, STL, XLSX, XLS, DOCX, DOC, PNG, JPG, JPEG, ZIP · Max 50 MB
          </small>
        </div>

        {selectedFile && (
          <p className="selected-file">
            Selected: <strong>{selectedFile.name}</strong>
            {' '}({formatFileSize(selectedFile.size)})
          </p>
        )}

        <label className="project-file-description">
          File description
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
            rows={2}
            placeholder="Optional description for this file"
            disabled={uploading}
          />
        </label>

        {uploading && (
          <div className="upload-progress">
            <div
              className="upload-progress-bar"
              role="progressbar"
              aria-valuenow={uploadProgress}
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <span style={{ width: `${uploadProgress}%` }} />
            </div>
            <small>{uploadProgress}% uploaded</small>
          </div>
        )}

        <button
          type="submit"
          className="add-project-btn"
          disabled={uploading || !selectedFile}
        >
          {uploading ? 'Uploading...' : 'Upload File'}
        </button>
        </form>
      )}

      {!canViewFiles ? (
        <p className="file-access-notice">
          The project owner has not enabled file viewing for this project.
        </p>
      ) : (
        <>
      <div className="file-controls project-file-controls">
        <input
          type="search"
          placeholder="Search files or descriptions..."
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          aria-label="Search project files"
        />
        <select
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
          aria-label="Filter project files by type"
        >
          <option value="all">All file types</option>
          <option value="pdf">PDF</option>
          <option value="cad">CAD / 3D models</option>
          <option value="office">Office documents</option>
          <option value="images">Images</option>
          <option value="archives">Archives</option>
        </select>
      </div>

      <section className="card files-container">
        <div className="section-heading">
          <h3>Project Files</h3>
          <span>{filteredFiles.length} file{filteredFiles.length === 1 ? '' : 's'}</span>
        </div>

        {loading ? (
          <p>Loading project files...</p>
        ) : filteredFiles.length === 0 ? (
          <div className="empty-state">
            <h3>{files.length ? 'No matching files' : 'No files uploaded yet'}</h3>
            <p>
              {files.length
                ? 'Try another search or file type.'
                : 'Uploaded project files will appear here.'}
            </p>
          </div>
        ) : (
          <div className="project-file-list">
            {filteredFiles.map((projectFile) => {
              const extension = projectFile.file_type.toLowerCase();
              const previewable = ['pdf', 'png', 'jpg', 'jpeg'].includes(extension);

              return (
                <article className="project-file-row" key={projectFile.id}>
                  <span className="project-file-type" aria-hidden="true">
                    {projectFile.file_type}
                  </span>
                  <div className="project-file-info">
                    <strong>{projectFile.original_name}</strong>
                    <span>
                      {projectFile.file_type} · {formatFileSize(projectFile.file_size)}
                      {' · '}{new Date(projectFile.created_at).toLocaleString()}
                    </span>
                    {projectFile.description && <p>{projectFile.description}</p>}
                  </div>
                  <div className="project-file-actions">
                    {previewable && (!readOnly || canDownloadFiles) && (
                      <a
                        href={`/api/project-files/${projectFile.id}/preview/`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Preview
                      </a>
                    )}
                    {(!readOnly || canDownloadFiles) && (
                      <a href={`/api/project-files/${projectFile.id}/download/`}>
                        Download
                      </a>
                    )}
                    {!readOnly && (
                      <button type="button" onClick={() => deleteFile(projectFile)}>
                        Delete
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
}

export default ProjectFiles;
