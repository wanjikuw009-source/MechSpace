import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  createQuestion,
  getApiErrorMessage,
} from '../../api/axios';
import { PageHero } from '../../components/public/PublicPrimitives';
import { questionCategories } from './questionCategories';
import './Questions.css';

function AskQuestion({ currentUser, checkingAuth }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    tags: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const tags = form.tags.split(',').map((tag) => tag.trim()).filter(Boolean);

    if (form.title.trim().length < 8) {
      setError('Write a clear title with at least 8 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Add at least 10 characters of detail so others can understand the question.');
      return;
    }
    if (!form.category) {
      setError('Choose an engineering category.');
      return;
    }
    if (tags.length > 10 || tags.some((tag) => tag.length > 30)) {
      setError('Use up to 10 tags, each no longer than 30 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const question = await createQuestion({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        tags,
      });
      navigate(`/questions/${question.id}`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Your question could not be submitted.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="community-page" id="main-content">
      <PageHero
        description="Share enough context for the community to understand the engineering problem and offer useful, considered responses."
        eyebrow="Engineering Community"
        title="Ask a Question"
      />
      <section className="community-content public-container community-form-section">
        <div className="community-form-intro">
          <p className="community-eyebrow">Start a discussion</p>
          <h2>Make the problem clear.</h2>
          <p>Questions are public. Do not include private project information or personal contact details.</p>
        </div>

        {checkingAuth ? (
          <div className="community-state" aria-live="polite">Checking your MechSpace session…</div>
        ) : !currentUser ? (
          <div className="community-state community-state-empty">
            <h3>Sign in to ask a question</h3>
            <p>Browsing is open to everyone. A MechSpace account is required to contribute.</p>
            <Link className="public-button public-button-primary" to="/login">Sign in</Link>
          </div>
        ) : (
          <form className="community-form" noValidate onSubmit={handleSubmit}>
            <div className="community-form-field">
              <label htmlFor="question-title">Question title</label>
              <input
                autoComplete="off"
                id="question-title"
                maxLength={180}
                minLength={8}
                name="title"
                onChange={updateField}
                placeholder="Summarize the engineering problem"
                required
                value={form.title}
              />
              <small>Use a specific title that describes the challenge.</small>
            </div>
            <div className="community-form-field">
              <label htmlFor="question-description">Detailed description</label>
              <textarea
                id="question-description"
                maxLength={10000}
                minLength={10}
                name="description"
                onChange={updateField}
                placeholder="Explain what you are trying to solve, what you have tried, and any relevant assumptions or constraints."
                required
                rows={8}
                value={form.description}
              />
              <small>Plain text only. Maximum 10,000 characters.</small>
            </div>
            <div className="community-form-grid">
              <div className="community-form-field">
                <label htmlFor="question-category">Engineering category</label>
                <select
                  id="question-category"
                  name="category"
                  onChange={updateField}
                  required
                  value={form.category}
                >
                  <option value="">Choose a category</option>
                  {questionCategories.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="community-form-field">
                <label htmlFor="question-tags">Relevant tags</label>
                <input
                  id="question-tags"
                  maxLength={320}
                  name="tags"
                  onChange={updateField}
                  placeholder="e.g. fatigue, shaft design, stress"
                  value={form.tags}
                />
                <small>Separate up to 10 tags with commas.</small>
              </div>
            </div>
            {error && <p className="community-form-error" role="alert">{error}</p>}
            <div className="community-form-actions">
              <Link className="public-button public-button-outline" to="/questions">Cancel</Link>
              <button className="public-button public-button-primary" disabled={submitting} type="submit">
                {submitting ? 'Posting…' : 'Post Question'}
                {!submitting && <span aria-hidden="true">→</span>}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}

export default AskQuestion;
