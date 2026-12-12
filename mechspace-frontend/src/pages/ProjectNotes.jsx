import { useCallback, useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';

function ProjectNotes({ projectId, readOnly = false }) {
  const [notes, setNotes] = useState([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fetchNotes = useCallback(async () => {
    const response = await api.get('notes/');
    return response.data.filter(
      (note) => String(note.project) === String(projectId)
    );
  }, [projectId]);

  useEffect(() => {
    let active = true;

    async function loadNotes() {
      try {
        const projectNotes = await fetchNotes();
        if (active) {
          setNotes(projectNotes);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, 'Could not load project notes.'));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadNotes();

    return () => {
      active = false;
    };
  }, [fetchNotes]);

  const resetForm = () => {

    setTitle('');
    setContent('');
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!projectId) {
      setError('This note is not linked to a project. Reload the project workspace and try again.');
      return;
    }

    if (!title.trim() || !content.trim()) {
      setError('Please enter both a title and note content.');
      return;
    }

    setSaving(true);
    setError('');

    const noteData = {
      title: title.trim(),
      content: content.trim(),
      project: projectId,
    };

    try {
      try {
        if (editingId) {
          await api.patch(`notes/${editingId}/`, noteData);
        } else {
          await api.post('notes/', noteData);
        }
      } catch (requestError) {
        if (requestError?.response?.status === 404) {
          setError(
            'The project or note could not be found or is no longer accessible. Return to Projects and reopen this project before saving.'
          );
        } else {
          setError(
            getApiErrorMessage(requestError, 'Could not save your note.')
          );
        }
        return;
      }

      resetForm();
      try {
        setNotes(await fetchNotes());
        setError('');
      } catch (requestError) {
        setError(
          `Your note was saved, but the list could not be refreshed. ${getApiErrorMessage(
            requestError,
            'Refresh the project notes and try again.'
          )}`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (note) => {
    setTitle(note.title);
    setContent(note.content);
    setEditingId(note.id);
    setError('');
  };

  const handleDelete = async (noteId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this note?'
    );

    if (!confirmed) return;

    try {
      setError('');
      await api.delete(`notes/${noteId}/`);
      setNotes(await fetchNotes());

      if (editingId === noteId) {
        resetForm();
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not delete the note.'));
    }
  };

  if (loading) {
    return <div className="card">Loading project notes...</div>;
  }

  return (
    <div className="project-notes">
      <div className="dashboard-header">
        <div>
          <h2>Project Notes</h2>
          <p>Keep important engineering notes for this project.</p>
        </div>
      </div>

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {!readOnly && (
        <div className="card">
          <h3>{editingId ? 'Edit Note' : 'Create a New Note'}</h3>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="note-title">Note Title</label>
              <input
                id="note-title"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Initial design observations"
                maxLength={200}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="note-content">Note Content</label>
              <textarea
                id="note-content"
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="Write your engineering notes here..."
                rows={6}
                required
              />
            </div>

            <button type="submit" disabled={saving}>
              {saving
                ? 'Saving...'
                : editingId
                  ? 'Update Note'
                  : 'Save Note'}
            </button>

            {editingId && (
              <button type="button" onClick={resetForm}>
                Cancel Editing
              </button>
            )}
          </form>
        </div>
      )}

      <div className="notes-list">
        <h3>Saved Notes ({notes.length})</h3>

        {notes.length === 0 ? (
          <div className="card">
            <p>No notes have been added to this project yet.</p>
          </div>
        ) : (
          notes.map((note) => (
            <div className="card note-card" key={note.id}>
              <h3>{note.title}</h3>
              <p>{note.content}</p>

              <small>
                Last updated:{' '}
                {new Date(note.updated_at).toLocaleString()}
              </small>

              {!readOnly && (
                <div className="note-actions">
                  <button
                    type="button"
                    onClick={() => handleEdit(note)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(note.id)}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default ProjectNotes;