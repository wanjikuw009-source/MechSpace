import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  createEngineeringTutorial,
  getApiErrorMessage,
  getEngineeringTutorial,
  updateEngineeringTutorial,
} from '../../api/axios';
import {
  CommunityFrame,
  CommunityHero,
  CommunityState,
} from './CommunityPrimitives';
import { tutorialCategories } from './communityData';
import './Community.css';

const initialTutorial = {
  title: '',
  description: '',
  category: 'mechanical_design',
  content: '',
  publication_status: 'draft',
};

function TutorialEditor({ currentUser }) {
  const { tutorialId } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialTutorial);
  const [loading, setLoading] = useState(Boolean(tutorialId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!tutorialId) {
      return undefined;
    }
    const controller = new AbortController();
    getEngineeringTutorial(tutorialId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setForm({
            title: data.title,
            description: data.description,
            category: data.category,
            content: data.content,
            publication_status: data.publication_status,
          });
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Could not load this tutorial.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [tutorialId]);

  const change = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const formData = new FormData(event.currentTarget);
    try {
      const saved = tutorialId
        ? await updateEngineeringTutorial(tutorialId, formData)
        : await createEngineeringTutorial(formData);
      navigate(`/tutorials/${saved.id}`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not save this tutorial.'));
    } finally {
      setSaving(false);
    }
  };

  if (!currentUser) {
    return (
      <CommunityFrame current="tutorials">
        <CommunityHero title="Sign in to write a tutorial" description="Tutorial drafts and publishing are available to registered members." />
        <section className="community-content community-shell">
          <Link className="community-button community-button-primary" to="/login">Sign in</Link>
        </section>
      </CommunityFrame>
    );
  }

  if (loading) {
    return (
      <CommunityFrame current="tutorials">
        <section className="community-content community-shell"><CommunityState loading /></section>
      </CommunityFrame>
    );
  }

  return (
    <CommunityFrame current="tutorials">
      <CommunityHero
        description="Write a clear technical walkthrough. Save a draft or publish when it is ready for public readers."
        title={tutorialId ? 'Edit tutorial' : 'Write an engineering tutorial'}
      />
      <section className="community-content community-shell community-editor-shell">
        {error && <p className="community-form-error" role="alert">{error}</p>}
        <form className="community-form community-tutorial-editor" onSubmit={submit}>
          <label>
            Tutorial title
            <input
              maxLength={180}
              minLength={6}
              name="title"
              onChange={change}
              required
              value={form.title}
            />
          </label>
          <label>
            Short description
            <textarea
              maxLength={2000}
              minLength={20}
              name="description"
              onChange={change}
              required
              rows={3}
              value={form.description}
            />
          </label>
          <div className="community-form-grid">
            <label>
              Category
              <select name="category" onChange={change} value={form.category}>
                {tutorialCategories.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              Publication status
              <select
                name="publication_status"
                onChange={change}
                value={form.publication_status}
              >
                <option value="draft">Save as draft</option>
                <option value="published">Publish tutorial</option>
              </select>
            </label>
          </div>
          <label>
            Cover image <span className="community-field-note">(JPEG, PNG or WebP; up to 5 MB)</span>
            <input accept="image/jpeg,image/png,image/webp" name="cover_image" type="file" />
          </label>
          <label>
            Tutorial content
            <textarea
              className="community-tutorial-content-input"
              maxLength={30000}
              minLength={20}
              name="content"
              onChange={change}
              required
              rows={18}
              value={form.content}
            />
            <small>Use plain text with headings and line breaks. HTML is not accepted.</small>
          </label>
          <div className="community-form-actions">
            <Link className="community-button community-button-outline" to="/tutorials">Cancel</Link>
            <button className="community-button community-button-primary" disabled={saving} type="submit">
              {saving ? 'Saving…' : form.publication_status === 'published' ? 'Publish tutorial' : 'Save draft'}
            </button>
          </div>
        </form>
      </section>
    </CommunityFrame>
  );
}

export default TutorialEditor;
