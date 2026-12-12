import { useCallback, useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';

function DesignParameters({ projectId, readOnly = false }) {
  const [parameters, setParameters] = useState([]);

  const [formData, setFormData] = useState({
    name: '',
    value: '',
    unit: '',
    description: '',
    category: '',
  });

  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const fetchParameters = useCallback(async () => {
    const response = await api.get('design-parameters/');

    return response.data.filter(
      (item) => String(item.project) === String(projectId)
    );
  }, [projectId]);

  const refreshParameters = async () => {
    try {
      const data = await fetchParameters();
      setParameters(data);
      setError('');
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Could not load design parameters.')
      );
    }
  };

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const data = await fetchParameters();

        if (!cancelled) {
          setParameters(data);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            getApiErrorMessage(err, 'Could not load design parameters.')
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [fetchParameters]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      value: '',
      unit: '',
      description: '',
      category: '',
    });

    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!formData.name.trim() || !formData.value.trim()) {
      setError('Please enter a parameter name and value.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    const parameterData = {
      name: formData.name.trim(),
      value: formData.value.trim(),
      unit: formData.unit.trim(),
      description: formData.description.trim(),
      category: formData.category.trim(),
      project: projectId,
    };

    try {
      if (editingId) {
        await api.patch(
          `design-parameters/${editingId}/`,
          parameterData
        );

        setSuccess('Design parameter updated successfully!');
      } else {
        await api.post('design-parameters/', parameterData);

        setSuccess('Design parameter added successfully!');
      }

      resetForm();
      await refreshParameters();
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Could not save design parameter.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (parameter) => {
    setFormData({
      name: parameter.name,
      value: parameter.value,
      unit: parameter.unit,
      description: parameter.description,
      category: parameter.category || '',
    });

    setEditingId(parameter.id);
    setError('');
    setSuccess('');
  };

  const handleDelete = async (parameterId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this parameter?'
    );

    if (!confirmed) return;

    setError('');
    setSuccess('');

    try {
      await api.delete(`design-parameters/${parameterId}/`);

      setSuccess('Design parameter deleted successfully!');
      await refreshParameters();
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Could not delete design parameter.')
      );
    }
  };

  const cancelEdit = () => {
    resetForm();
    setError('');
    setSuccess('');
  };

  const categories = [...new Set(
    parameters.map((parameter) => parameter.category).filter(Boolean)
  )].sort((first, second) => first.localeCompare(second));
  const filteredParameters = parameters.filter((parameter) => {
    const search = searchTerm.trim().toLowerCase();
    const matchesSearch = [
      parameter.name,
      parameter.value,
      parameter.unit,
      parameter.description,
      parameter.category,
    ].some((value) => (value || '').toLowerCase().includes(search));

    return matchesSearch
      && (categoryFilter === 'all' || parameter.category === categoryFilter);
  });

  return (
    <div className="design-parameters">

      <div className="calculator-heading">
        <h2>Design Parameters</h2>
        <p>
          Record and manage the important specifications of your design.
        </p>
      </div>

      {!readOnly && (
        <div className="card calculator-card">
          <h3>{editingId ? 'Edit Parameter' : 'Add New Parameter'}</h3>

          <form onSubmit={handleSubmit}>
            <div className="calculator-input-grid">
              <div>
                <label>Parameter Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Shaft Diameter"
                  maxLength={200}
                  required
                />
              </div>

              <div>
                <label>Value</label>
                <input
                  type="text"
                  name="value"
                  value={formData.value}
                  onChange={handleChange}
                  placeholder="e.g. 25 or AISI 1045"
                  maxLength={200}
                  required
                />
              </div>

              <div>
                <label>Unit</label>
                <input
                  type="text"
                  name="unit"
                  value={formData.unit}
                  onChange={handleChange}
                  placeholder="e.g. mm"
                  maxLength={50}
                />
              </div>

              <div>
                <label>Description</label>
                <input
                  type="text"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Additional design notes"
                />
              </div>

              <div>
                <label htmlFor="design-parameter-category">Category</label>
                <input
                  id="design-parameter-category"
                  type="text"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  placeholder="e.g. Geometry, Material, Loads"
                  maxLength={100}
                />
              </div>
            </div>

            {error && (
              <p className="project-error" role="alert">
                {error}
              </p>
            )}

            {success && (
              <p className="success-message">
                {success}
              </p>
            )}

            <div className="calculator-actions">
              <button
                type="submit"
                className="add-project-btn"
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Update Parameter'
                    : 'Add Parameter'}
              </button>

              {editingId && (
                <button type="button" onClick={cancelEdit}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <div className="card calculation-history">

        <h3>Saved Design Parameters</h3>

        <div className="parameter-controls">
          <label>
            <span className="visually-hidden">Search parameters</span>
            <input
              type="search"
              placeholder="Search name, value, unit, category..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>
          <label>
            <span className="visually-hidden">Filter by category</span>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
        </div>

        {loading ? (
          <p>Loading design parameters...</p>
        ) : filteredParameters.length === 0 ? (
          <p>
            {parameters.length === 0
              ? 'No design parameters have been added yet.'
              : 'No parameters match the selected search and category.'}
          </p>
        ) : (
          <div className="projects-list">

            {filteredParameters.map((parameter) => (
              <div className="project-item" key={parameter.id}>

                <div>
                  <h3>{parameter.name}</h3>
                  <p>{parameter.value} {parameter.unit}</p>

                  {parameter.category && (
                    <span className="parameter-category">
                      {parameter.category}
                    </span>
                  )}

                  {parameter.description && (
                    <small>{parameter.description}</small>
                  )}

                  <small>
                    Created: {new Date(parameter.created_at).toLocaleDateString()}
                    {' · '}Updated: {new Date(parameter.updated_at).toLocaleDateString()}
                  </small>
                </div>

                {!readOnly && (
                  <div className="calculator-actions">
                    <button
                      type="button"
                      onClick={() => handleEdit(parameter)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(parameter.id)}
                    >
                      Delete
                    </button>
                  </div>
                )}

              </div>
            ))}

          </div>
        )}

      </div>

    </div>
  );
}

export default DesignParameters;