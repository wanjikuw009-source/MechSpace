import { useState } from 'react';
import { Link } from 'react-router-dom';

import {
  createCADModel,
  getApiErrorMessage,
} from '../../api/axios';
import { PageHero } from '../../components/public/PublicPrimitives';
import { cadCategories } from './cadData';
import './CADLibrary.css';

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ACCEPTED_FORMATS = '.stl,.glb,.gltf,.step,.stp';

const initialForm = {
  title: '',
  description: '',
  category: '',
  tags: '',
  material: '',
  units: '',
  dimensions: '',
  authoring_software: '',
  visibility: 'private',
  download_allowed: false,
};

function CADModelUpload({ checkingAuth, currentUser }) {
  const [form, setForm] = useState(initialForm);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);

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
    const tags = form.tags.split(',').map((tag) => tag.trim()).filter(Boolean);

    if (!file) {
      setError('Choose a CAD file to upload.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('The selected file is larger than the 50 MB limit.');
      return;
    }
    if (tags.length > 20 || tags.some((tag) => tag.length > 40)) {
      setError('Use up to 20 tags, each no longer than 40 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess(null);

    const data = new FormData();
    data.append('title', form.title.trim());
    data.append('description', form.description.trim());
    data.append('category', form.category);
    data.append('tags', JSON.stringify(tags));
    data.append('material', form.material.trim());
    data.append('units', form.units.trim());
    data.append('dimensions', form.dimensions.trim());
    data.append('authoring_software', form.authoring_software.trim());
    data.append('visibility', form.visibility);
    data.append('download_allowed', String(form.download_allowed));
    data.append('file', file);

    try {
      const model = await createCADModel(data);
      setSuccess(model);
      setForm(initialForm);
      setFile(null);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not upload this CAD model.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="cad-library-page" id="main-content">
      <PageHero
        description="Add a well-described engineering model to your library. New uploads are private until you choose to publish them."
        eyebrow="CAD Model Library"
        title="Upload a model"
        variant="cad-library"
      />
      <section className="cad-upload-content public-container">
        {checkingAuth ? (
          <div className="cad-library-state" aria-live="polite">
            <span className="cad-library-loader" aria-hidden="true" />
            Checking your MechSpace session…
          </div>
        ) : !currentUser ? (
          <div className="cad-library-state cad-library-state-empty">
            <span className="cad-library-empty-mark" aria-hidden="true">MEMBER ACCESS</span>
            <h2>Sign in to upload a model</h2>
            <p>CAD uploads are attached to your account. Sign in to upload and manage your own engineering files.</p>
            <Link className="cad-library-primary-button" to="/login">Sign in</Link>
          </div>
        ) : success ? (
          <div className="cad-library-upload-success" role="status">
            <span className="cad-library-success-mark" aria-hidden="true">✓</span>
            <p className="cad-library-eyebrow">Upload complete</p>
            <h2>{success.title} is in your library.</h2>
            <p>Your model is private by default. You can review its details and change publication or download settings.</p>
            <div className="cad-library-form-actions">
              <Link className="cad-library-primary-button" to={`/cad-library/${success.id}`}>
                View model
              </Link>
              <Link className="cad-library-secondary-button" to="/cad-library">
                Browse library
              </Link>
              <button
                className="cad-library-secondary-button"
                onClick={() => setSuccess(null)}
                type="button"
              >
                Upload another
              </button>
            </div>
          </div>
        ) : (
          <form className="cad-library-form" onSubmit={submit}>
            <div className="cad-library-form-heading">
              <p className="cad-library-eyebrow">Model information</p>
              <h2>Describe your engineering file</h2>
              <p>Clear metadata helps members assess a model before downloading it.</p>
            </div>

            <div className="cad-library-form-grid">
              <label className="cad-library-field cad-library-field-wide">
                <span>Model title <b aria-hidden="true">*</b></span>
                <input
                  autoComplete="off"
                  maxLength={160}
                  minLength={3}
                  name="title"
                  onChange={updateField}
                  placeholder="e.g. Adjustable bearing support bracket"
                  required
                  value={form.title}
                />
              </label>
              <label className="cad-library-field">
                <span>Engineering category <b aria-hidden="true">*</b></span>
                <select name="category" onChange={updateField} required value={form.category}>
                  <option value="">Choose a category</option>
                  {cadCategories.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="cad-library-field">
                <span>Material</span>
                <input
                  maxLength={120}
                  name="material"
                  onChange={updateField}
                  placeholder="e.g. Aluminium 6061"
                  value={form.material}
                />
              </label>
              <label className="cad-library-field">
                <span>Dimensions</span>
                <input
                  maxLength={200}
                  name="dimensions"
                  onChange={updateField}
                  placeholder="e.g. 80 × 60 × 35"
                  value={form.dimensions}
                />
              </label>
              <label className="cad-library-field">
                <span>Units</span>
                <input
                  maxLength={32}
                  name="units"
                  onChange={updateField}
                  placeholder="e.g. mm"
                  value={form.units}
                />
              </label>
              <label className="cad-library-field">
                <span>Authoring software</span>
                <input
                  maxLength={120}
                  name="authoring_software"
                  onChange={updateField}
                  placeholder="e.g. FreeCAD"
                  value={form.authoring_software}
                />
              </label>
              <label className="cad-library-field cad-library-field-wide">
                <span>Description</span>
                <textarea
                  maxLength={5000}
                  name="description"
                  onChange={updateField}
                  placeholder="Explain what the model represents and any relevant design context."
                  rows={6}
                  value={form.description}
                />
                <small>Plain text only. Maximum 5,000 characters.</small>
              </label>
              <label className="cad-library-field cad-library-field-wide">
                <span>Tags</span>
                <input
                  maxLength={800}
                  name="tags"
                  onChange={updateField}
                  placeholder="bracket, fixture, machine design"
                  value={form.tags}
                />
                <small>Separate tags with commas. Maximum 20 tags, 40 characters each.</small>
              </label>
              <label className="cad-library-field cad-library-file-field cad-library-field-wide">
                <span>CAD file <b aria-hidden="true">*</b></span>
                <input
                  accept={ACCEPTED_FORMATS}
                  onChange={(event) => {
                    setFile(event.target.files?.[0] || null);
                    setError('');
                  }}
                  required
                  type="file"
                />
                <small>STL, GLB, GLTF, STEP or STP. Maximum file size: 50 MB.</small>
                {file && <span className="cad-library-selected-file">{file.name}</span>}
              </label>
            </div>

            <fieldset className="cad-library-permissions">
              <legend>Publication and download permissions</legend>
              <label className="cad-library-choice">
                <input
                  checked={form.visibility === 'private'}
                  name="visibility"
                  onChange={updateField}
                  type="radio"
                  value="private"
                />
                <span>
                  <strong>Private by default</strong>
                  <small>Only you can view this model until you publish it.</small>
                </span>
              </label>
              <label className="cad-library-choice">
                <input
                  checked={form.visibility === 'public'}
                  name="visibility"
                  onChange={updateField}
                  type="radio"
                  value="public"
                />
                <span>
                  <strong>Publish to the public library</strong>
                  <small>Visitors can see the approved technical metadata.</small>
                </span>
              </label>
              <label className="cad-library-choice">
                <input
                  checked={form.download_allowed}
                  name="download_allowed"
                  onChange={updateField}
                  type="checkbox"
                />
                <span>
                  <strong>Allow public downloads</strong>
                  <small>Public downloads are enabled only while this model is published.</small>
                </span>
              </label>
            </fieldset>

            <p className="cad-library-privacy-note">
              Uploads are checked by the server. Your file is never downloaded directly from a public storage URL.
            </p>
            {error && <p className="cad-library-form-error" role="alert">{error}</p>}
            <div className="cad-library-form-actions">
              <Link className="cad-library-secondary-button" to="/cad-library">Cancel</Link>
              <button className="cad-library-primary-button" disabled={submitting} type="submit">
                {submitting ? 'Uploading model…' : 'Upload CAD model'}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}

export default CADModelUpload;
