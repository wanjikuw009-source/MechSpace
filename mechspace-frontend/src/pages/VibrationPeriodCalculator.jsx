import { useState } from 'react';
import SaveCalculation from '../components/SaveCalculation';

function VibrationPeriodCalculator({ projectId }) {
  const [frequency, setFrequency] = useState('');
  const [results, setResults] = useState(null);
  const [calculatedInputs, setCalculatedInputs] = useState(null);
  const [error, setError] = useState('');

  const calculatePeriod = (event) => {
    event.preventDefault();

    const f = Number(frequency);

    if (!frequency || f <= 0) {
      setError('Please enter a frequency greater than zero.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const period = 1 / f;
    const angularFrequency = 2 * Math.PI * f;

    setResults({
      period,
      angularFrequency,
    });
    setCalculatedInputs({ frequency: f });

    setError('');
  };

  const reset = () => {
    setFrequency('');
    setResults(null);
    setCalculatedInputs(null);
    setError('');
  };

  return (
    <div className="card calculator-card">

      <div className="calculator-heading">
        <h2>Vibration Period Calculator</h2>
        <p>
          Calculate the time required for one complete vibration cycle.
        </p>
      </div>

      <div className="card">
        <h3>Formulas</h3>
        <p>Period: <strong>T = 1/f</strong></p>
        <p>Angular frequency: <strong>ω = 2πf</strong></p>
      </div>

      <form onSubmit={calculatePeriod}>

        <div className="calculator-input-grid">
          <div>
            <label>Frequency (Hz)</label>
            <input
              type="number"
              min="0"
              step="any"
              value={frequency}
              onChange={(e) => {
                setFrequency(e.target.value);
                setCalculatedInputs(null);
              }}
              placeholder="Enter frequency"
              required
            />
          </div>
        </div>

        {error && (
          <p className="project-error" role="alert">
            {error}
          </p>
        )}

        <div className="calculator-actions">
          <button type="submit" className="add-project-btn">
            Calculate Period
          </button>

          <button type="button" onClick={reset}>
            Reset
          </button>
        </div>

      </form>

      {results && (
        <div className="calculation-history">

          <h3>Calculation Results</h3>

          <div className="card">
            <p>Vibration Period</p>
            <h2>{results.period.toFixed(4)} seconds</h2>
          </div>

          <div className="card">
            <p>Angular Frequency</p>
            <h2>{results.angularFrequency.toFixed(4)} rad/s</h2>
          </div>

          <small>
            This calculation assumes a periodic vibration with a constant frequency.
          </small>

          {projectId && calculatedInputs && (
            <SaveCalculation
              projectId={projectId}
              calculationName="Vibration period calculation"
              calculationType="Vibration Period Calculator"
              inputs={calculatedInputs}
              results={results}
            />
          )}
        </div>
      )}

    </div>
  );
}

export default VibrationPeriodCalculator;