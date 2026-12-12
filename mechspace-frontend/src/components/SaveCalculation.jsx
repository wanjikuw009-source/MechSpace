import { useRef, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';

function hasCalculationData(value) {
  return (
    value !== null
    && typeof value === 'object'
    && Object.keys(value).length > 0
  );
}

function SaveCalculation({
  projectId,
  calculationName,
  calculationType,
  inputs,
  results,
  onSaved,
}) {
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({
    payloadKey: '',
    error: '',
    success: '',
  });
  const saveInProgress = useRef(false);
  const payloadKey = JSON.stringify([
    projectId,
    calculationType,
    inputs,
    results,
  ]);
  const error = feedback.payloadKey === payloadKey ? feedback.error : '';
  const success = feedback.payloadKey === payloadKey ? feedback.success : '';

  const saveCalculation = async () => {
    if (saveInProgress.current) return;

    if (projectId === null || projectId === undefined || projectId === '') {
      setFeedback({
        payloadKey,
        error: 'Select a project before saving this calculation.',
        success: '',
      });
      return;
    }

    if (!hasCalculationData(inputs)) {
      setFeedback({
        payloadKey,
        error: 'Calculate and provide the inputs before saving.',
        success: '',
      });
      return;
    }

    if (!hasCalculationData(results)) {
      setFeedback({
        payloadKey,
        error: 'Calculate the results before saving.',
        success: '',
      });
      return;
    }

    if (typeof calculationName !== 'string' || !calculationName.trim()) {
      setFeedback({
        payloadKey,
        error: 'Provide a name for this calculation before saving.',
        success: '',
      });
      return;
    }

    if (typeof calculationType !== 'string' || !calculationType.trim()) {
      setFeedback({
        payloadKey,
        error: 'Calculation type is missing.',
        success: '',
      });
      return;
    }

    saveInProgress.current = true;
    setSaving(true);
    setFeedback({ payloadKey, error: '', success: '' });

    try {
      const response = await api.post('calculations/', {
        project: projectId,
        name: calculationName.trim(),
        calculation_type: calculationType,
        inputs,
        results,
      });

      onSaved?.(response.data);
      setFeedback({
        payloadKey,
        error: '',
        success: 'Calculation saved successfully!',
      });
    } catch (requestError) {
      setFeedback({
        payloadKey,
        error: getApiErrorMessage(
          requestError,
          'Could not save calculation.'
        ),
        success: '',
      });
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="save-calculation">
      {error && (
        <p className="project-error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="success-message" role="status">
          {success}
        </p>
      )}
      <button
        type="button"
        className="add-project-btn"
        onClick={saveCalculation}
        disabled={saving}
      >
        {saving ? 'Saving...' : 'Save Calculation'}
      </button>
    </div>
  );
}

export default SaveCalculation;
