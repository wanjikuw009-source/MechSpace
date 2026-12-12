import { useState } from 'react';
import SaveCalculation from '../components/SaveCalculation';

function NaturalFrequencyCalculator({ projectId }) {
  const [mass, setMass] = useState('');
  const [stiffness, setStiffness] = useState('');
  const [results, setResults] = useState(null);
  const [calculatedInputs, setCalculatedInputs] = useState(null);
  const [error, setError] = useState('');

  const calculateFrequency = (event) => {
    event.preventDefault();

    const m = Number(mass);
    const k = Number(stiffness);

    if (!mass || !stiffness || m <= 0 || k <= 0) {
      setError('Please enter positive values for mass and stiffness.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const angularFrequency = Math.sqrt(k / m);
    const naturalFrequency = angularFrequency / (2 * Math.PI);
    const period = 1 / naturalFrequency;

    setResults({
      angularFrequency,
      naturalFrequency,
      period,
    });
    setCalculatedInputs({ mass: m, stiffness: k });

    setError('');
  };

  const resetCalculator = () => {
    setMass('');
    setStiffness('');
    setResults(null);
    setCalculatedInputs(null);
    setError('');
  };

  return (
    <div className="card calculator-card">

      <div className="calculator-heading">
        <h2>Natural Frequency Calculator</h2>
        <p>
          Calculate the natural frequency of an ideal
          undamped spring-mass system.
        </p>
      </div>

      <div className="card">
        <h3>Formula</h3>

        <p>
          Angular natural frequency:
          <strong> ωₙ = √(k / m)</strong>
        </p>

        <p>
          Natural frequency:
          <strong> fₙ = ωₙ / (2π)</strong>
        </p>
      </div>

      <form onSubmit={calculateFrequency}>

        <div className="calculator-input-grid">

          <div>
            <label>Mass (kg)</label>

            <input
              type="number"
              min="0"
              step="any"
              value={mass}
              onChange={(e) => {
                setMass(e.target.value);
                setCalculatedInputs(null);
              }}
              placeholder="Enter mass"
              required
            />
          </div>

          <div>
            <label>Spring Stiffness (N/m)</label>

            <input
              type="number"
              min="0"
              step="any"
              value={stiffness}
              onChange={(e) => {
                setStiffness(e.target.value);
                setCalculatedInputs(null);
              }}
              placeholder="Enter spring stiffness"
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

          <button
            type="submit"
            className="add-project-btn"
          >
            Calculate Frequency
          </button>

          <button
            type="button"
            onClick={resetCalculator}
          >
            Reset
          </button>

        </div>

      </form>

      {results && (
        <div className="calculation-history">

          <h3>Calculation Results</h3>

          <div className="card">
            <p>Natural Frequency</p>

            <h2>
              {results.naturalFrequency.toFixed(4)} Hz
            </h2>
          </div>

          <div className="card">
            <p>Angular Natural Frequency</p>

            <h2>
              {results.angularFrequency.toFixed(4)} rad/s
            </h2>
          </div>

          <div className="card">
            <p>Natural Period</p>

            <h2>
              {results.period.toFixed(4)} seconds
            </h2>
          </div>

          <small>
            Educational model: assumes an ideal, linear,
            undamped spring-mass system.
          </small>

          {projectId && calculatedInputs && (
            <SaveCalculation
              projectId={projectId}
              calculationName="Natural frequency calculation"
              calculationType="Natural Frequency Calculator"
              inputs={calculatedInputs}
              results={results}
            />
          )}
        </div>
      )}

    </div>
  );
}

export default NaturalFrequencyCalculator;