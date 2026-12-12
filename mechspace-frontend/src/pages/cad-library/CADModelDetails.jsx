import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  deleteCADModel,
  downloadCADModel,
  getApiErrorMessage,
  getCADModel,
  updateCADModel,
} from '../../api/axios';
import { PageHero } from '../../components/public/PublicPrimitives';
import {
  cadCategories,
  formatCADDate,
  isMechSpaceDemonstration,
} from './cadData';
import './CADLibrary.css';

const CADModelViewer = lazy(() => import('./CADModelViewer'));
const MAX_FILE_SIZE = 50 * 1024 * 1024;

function formFromModel(model) {
  return {
    title: model.title || '',
    description: model.description || '',
    category: model.category || '',
    tags: Array.isArray(model.tags) ? model.tags.join(', ') : '',
    material: model.material || '',
    units: model.units || '',
    dimensions: model.dimensions || '',
    authoring_software: model.authoring_software || '',
    visibility: model.visibility || 'private',
    download_allowed: Boolean(model.download_allowed),
  };
}

function CADModelEditForm({ model, onCancel, onSaved }) {
  const [form, setForm] = useState(() => formFromModel(model));
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const updateField = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (file && file.size > MAX_FILE_SIZE) {
      setError('The selected replacement file is larger than the 50 MB limit.');
      return;
    }
    setSaving(true);
    setError('');

    const data = new FormData();
    Object.entries(form).forEach(([name, value]) => {
      if (name === 'tags') {
        data.append('tags', JSON.stringify(
          value.split(',').map((tag) => tag.trim()).filter(Boolean)
        ));
      } else {
        data.append(name, String(value));
      }
    });
    if (file) {
      data.append('file', file);
    }

    try {
      const updatedModel = await updateCADModel(model.id, data);
      onSaved(updatedModel);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not save your model changes.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="cad-library-form cad-model-edit-form" onSubmit={submit}>
      <div className="cad-library-form-heading">
        <p className="cad-library-eyebrow">Owner controls</p>
        <h2>Edit model details</h2>
      </div>
      <div className="cad-library-form-grid">
        <label className="cad-library-field cad-library-field-wide">
          <span>Model title</span>
          <input
            maxLength={160}
            minLength={3}
            name="title"
            onChange={updateField}
            required
            value={form.title}
          />
        </label>
        <label className="cad-library-field">
          <span>Engineering category</span>
          <select name="category" onChange={updateField} required value={form.category}>
            <option value="">Choose a category</option>
            {cadCategories.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label className="cad-library-field">
          <span>Material</span>
          <input maxLength={120} name="material" onChange={updateField} value={form.material} />
        </label>
        <label className="cad-library-field">
          <span>Dimensions</span>
          <input maxLength={200} name="dimensions" onChange={updateField} value={form.dimensions} />
        </label>
        <label className="cad-library-field">
          <span>Units</span>
          <input maxLength={32} name="units" onChange={updateField} value={form.units} />
        </label>
        <label className="cad-library-field">
          <span>Authoring software</span>
          <input
            maxLength={120}
            name="authoring_software"
            onChange={updateField}
            value={form.authoring_software}
          />
        </label>
        <label className="cad-library-field cad-library-field-wide">
          <span>Description</span>
          <textarea
            maxLength={5000}
            name="description"
            onChange={updateField}
            rows={5}
            value={form.description}
          />
        </label>
        <label className="cad-library-field cad-library-field-wide">
          <span>Tags</span>
          <input
            maxLength={400}
            name="tags"
            onChange={updateField}
            placeholder="e.g. bracket, fixture, machine design"
            value={form.tags}
          />
          <small>Separate tags with commas; up to 20 tags.</small>
        </label>
        <label className="cad-library-field cad-library-field-wide">
          <span>Replace CAD file (optional)</span>
          <input
            accept=".stl,.glb,.gltf,.step,.stp"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            type="file"
          />
          <small>Current file: {model.original_filename}. Maximum file size: 50 MB.</small>
        </label>
      </div>

      <fieldset className="cad-library-permissions">
        <legend>Publication and download permissions</legend>
        <label className="cad-library-choice">
          <input
            checked={form.visibility === 'public'}
            name="visibility"
            onChange={() => setForm((current) => ({ ...current, visibility: 'public' }))}
            type="radio"
            value="public"
          />
          <span><strong>Public</strong><small>Include approved metadata in the public library.</small></span>
        </label>
        <label className="cad-library-choice">
          <input
            checked={form.visibility === 'private'}
            name="visibility"
            onChange={() => setForm((current) => ({ ...current, visibility: 'private' }))}
            type="radio"
            value="private"
          />
          <span><strong>Private</strong><small>Only you can view this model.</small></span>
        </label>
        <label className="cad-library-choice">
          <input
            checked={form.download_allowed}
            name="download_allowed"
            onChange={updateField}
            type="checkbox"
          />
          <span><strong>Allow public downloads</strong><small>Visitors can download this file only when the model is public.</small></span>
        </label>
      </fieldset>

      {error && <p className="cad-library-form-error" role="alert">{error}</p>}
      <div className="cad-library-form-actions">
        <button className="cad-library-secondary-button" onClick={onCancel} type="button">
          Cancel
        </button>
        <button className="cad-library-primary-button" disabled={saving} type="submit">
          {saving ? 'Saving changes…' : 'Save model changes'}
        </button>
      </div>
    </form>
  );
}

function CADModelDetails({ currentUser }) {
  const { modelId } = useParams();
  const navigate = useNavigate();
  const [model, setModel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    getCADModel(modelId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setModel(data);
          setError('');
          setEditing(false);
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Could not load this CAD model.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [modelId, retry]);

  const isOwner = Boolean(
    currentUser?.username
    && currentUser.username === model?.owner_username
  );
  const canPreviewFormat = ['STL', 'GLB', 'GLTF'].includes(model?.file_format);

  const download = async () => {
    setDownloading(true);
    setActionError('');
    try {
      const response = await downloadCADModel(model.id);
      const objectUrl = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = model.original_filename || `${model.title}.${model.file_format.toLowerCase()}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, 'Could not download this CAD model.'));
    } finally {
      setDownloading(false);
    }
  };

  const removeModel = async () => {
    if (!window.confirm(`Delete “${model.title}”? This cannot be undone.`)) {
      return;
    }
    setDeleting(true);
    setActionError('');
    try {
      await deleteCADModel(model.id);
      navigate('/cad-library', { replace: true });
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, 'Could not delete this CAD model.'));
      setDeleting(false);
    }
  };

  const saveModel = (updatedModel) => {
    setModel(updatedModel);
    setEditing(false);
    setNotice('Model details and permissions were updated.');
    setActionError('');
  };

  const modelMatchesRoute = String(model?.id) === modelId;
  if (loading || (model && !modelMatchesRoute && !error)) {
    return (
      <main className="cad-library-state public-container" aria-live="polite">
        <span className="cad-library-loader" aria-hidden="true" />
        Loading model details…
      </main>
    );
  }

  if (error || !model) {
    return (
      <main className="cad-library-page" id="main-content">
        <div className="cad-library-state cad-library-state-error public-container" role="alert">
          <strong>Model details are unavailable.</strong>
          <span>{error || 'This model could not be found.'}</span>
          <button
            type="button"
            onClick={() => {
              setError('');
              setLoading(true);
              setRetry((current) => current + 1);
            }}
          >
            Try again
          </button>
          <Link className="cad-library-text-link" to="/cad-library">Return to the CAD library</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="cad-library-page cad-model-detail-page" id="main-content">
      <PageHero
        actions={(
          <Link className="cad-library-hero-back" to="/cad-library">← CAD Library</Link>
        )}
        description={model.description || 'Technical information provided by the model owner.'}
        eyebrow={model.category_label || 'Engineering CAD Model'}
        title={model.title}
        variant="cad-library"
      />

      <section className="cad-detail-content public-container">
        <div className="cad-detail-toolbar">
          <div className="cad-detail-status">
            <span className="cad-model-category">{model.category_label}</span>
            {isMechSpaceDemonstration(model) && (
              <span className="cad-model-demo-badge">MechSpace Demonstration</span>
            )}
            <span className={`cad-model-visibility${model.visibility === 'public' ? ' is-public' : ''}`}>
              {model.visibility === 'public' ? 'Published' : 'Private'}
            </span>
            <span className="cad-detail-format">{model.file_format}</span>
          </div>
          <div className="cad-detail-actions">
            {isOwner && (
              <>
                <button
                  className="cad-library-secondary-button"
                  onClick={() => {
                    setEditing((current) => !current);
                    setActionError('');
                    setNotice('');
                  }}
                  type="button"
                >
                  {editing ? 'Close editor' : 'Edit model'}
                </button>
                <button
                  className="cad-library-danger-button"
                  disabled={deleting}
                  onClick={removeModel}
                  type="button"
                >
                  {deleting ? 'Deleting…' : 'Delete'}
                </button>
              </>
            )}
          </div>
        </div>

        {notice && <p className="cad-library-success" role="status">{notice}</p>}
        {actionError && <p className="cad-library-form-error" role="alert">{actionError}</p>}
        {!model.download_url && model.visibility === 'public' && (
          <p className="cad-library-download-note">
            The owner has not enabled public downloads for this model.
          </p>
        )}

        {editing && isOwner && (
          <CADModelEditForm
            model={model}
            onCancel={() => setEditing(false)}
            onSaved={saveModel}
          />
        )}

        {canPreviewFormat && model.download_url ? (
          <Suspense fallback={(
            <div className="cad-viewer-panel cad-viewer-loading" aria-live="polite">
              Loading the CAD inspection workspace…
            </div>
          )}>
            <CADModelViewer
              canAccessFile={Boolean(model.download_url)}
              format={model.file_format}
              modelId={model.id}
              modelVersion={model.updated_at}
            />
          </Suspense>
        ) : (
          <div className="cad-viewer-unavailable" role="status">
            <strong>Interactive preview unavailable</strong>
            <p>
              {canPreviewFormat
                ? 'The model owner has not enabled access to this file.'
                : 'STEP and STP files are not previewed in the browser. Download the file when the owner allows it.'}
            </p>
          </div>
        )}

        <div className="cad-detail-layout">
          <section className="cad-detail-overview" aria-labelledby="cad-overview-heading">
            <div className="cad-detail-section-title">
              <p className="cad-library-eyebrow">Model overview</p>
              <h2 id="cad-overview-heading">Technical summary</h2>
            </div>
            <p className="cad-detail-description">
              {model.description || 'The owner has not provided a description.'}
            </p>
            <dl className="cad-detail-specifications">
              <div><dt>Category</dt><dd>{model.category_label || 'Not specified'}</dd></div>
              <div><dt>File format</dt><dd>{model.file_format || 'Not specified'}</dd></div>
              <div><dt>Material</dt><dd>{model.material || 'Not specified'}</dd></div>
              <div><dt>Dimensions</dt><dd>{model.dimensions || 'Not specified'}</dd></div>
              <div><dt>Units</dt><dd>{model.units || 'Not specified'}</dd></div>
              <div><dt>Authoring software</dt><dd>{model.authoring_software || 'Not specified'}</dd></div>
              <div><dt>Original filename</dt><dd>{model.original_filename}</dd></div>
              <div><dt>Added to library</dt><dd><time dateTime={model.created_at}>{formatCADDate(model.created_at)}</time></dd></div>
            </dl>
            <div className="cad-detail-tags">
              <h3>Engineering tags</h3>
              {model.tags?.length ? (
                <ul>
                  {model.tags.map((tag) => <li key={tag}>{tag}</li>)}
                </ul>
              ) : (
                <p>No tags provided.</p>
              )}
            </div>
          </section>

          <aside className="cad-detail-aside">
            <div className="cad-detail-file-panel">
              <span className="cad-detail-file-kicker">Digital model file</span>
              <strong>{model.file_format}</strong>
              <span className="cad-detail-file-rule" aria-hidden="true" />
              <p>{model.original_filename}</p>
              {model.download_url ? (
                <button
                  className="cad-library-primary-button"
                  disabled={downloading}
                  onClick={download}
                  type="button"
                >
                  {downloading ? 'Preparing download…' : 'Download file'}
                </button>
              ) : (
                <p className="cad-detail-file-note">Downloads are not enabled by the owner.</p>
              )}
            </div>
            <div className="cad-detail-contributor">
              <p className="cad-library-eyebrow">Model contributor</p>
              <Link to={`/engineers/${encodeURIComponent(model.owner_username)}`}>
                @{model.owner_username} <span aria-hidden="true">↗</span>
              </Link>
              <small>Shared {formatCADDate(model.created_at)}</small>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}

export default CADModelDetails;
