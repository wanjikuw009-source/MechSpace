import { useState } from 'react';

import {
  getApiErrorMessage,
  reportEngineeringContent,
} from '../../api/axios';

const reasons = [
  ['spam', 'Spam'],
  ['abuse', 'Abusive or harmful content'],
  ['unsafe', 'Unsafe engineering guidance'],
  ['other', 'Other'],
];

function ReportContentForm({ targetType, targetId, onClose }) {
  const [reason, setReason] = useState('other');
  const [details, setDetails] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await reportEngineeringContent({
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details.trim(),
      });
      setStatus('Report submitted for administrator review.');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'The report could not be submitted.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (status) {
    return (
      <div className="community-report-box" role="status">
        <p>{status}</p>
        <button className="community-text-button" onClick={onClose} type="button">Close</button>
      </div>
    );
  }

  return (
    <form className="community-report-box" onSubmit={handleSubmit}>
      <label>
        Reason
        <select onChange={(event) => setReason(event.target.value)} value={reason}>
          {reasons.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>
        Additional details <span>(optional)</span>
        <textarea
          maxLength={1000}
          onChange={(event) => setDetails(event.target.value)}
          rows={3}
          value={details}
        />
      </label>
      {error && <p className="community-form-error" role="alert">{error}</p>}
      <div className="community-inline-actions">
        <button className="community-text-button" onClick={onClose} type="button">Cancel</button>
        <button className="community-small-primary" disabled={submitting} type="submit">
          {submitting ? 'Submitting…' : 'Submit report'}
        </button>
      </div>
    </form>
  );
}

export default ReportContentForm;
