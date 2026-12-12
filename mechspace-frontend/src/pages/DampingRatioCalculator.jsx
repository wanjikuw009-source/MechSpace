import { useState } from 'react';
import SaveCalculation from '../components/SaveCalculation';

function DampingRatioCalculator({ projectId }) {
  const [mass, setMass] = useState('');
  const [stiffness, setStiffness] = useState('');
  const [damping, setDamping] = useState('');

  const [results, setResults] = useState(null);
  const [calculatedInputs, setCalculatedInputs] = useState(null);
  const [error, setError] = useState('');

  const calculateDamping = (event) => {
    event.preventDefault();

    const m = Number(mass);
    const k = Number(stiffness);
    const c = Number(damping);

    if (!mass || !stiffness || !damping || m <= 0 || k <= 0 || c < 0) {
      setError('Enter a positive mass and stiffness, and a non-negative damping coefficient.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const criticalDamping = 2 * Math.sqrt(k * m);
    const dampingRatio = c / criticalDamping;

    const naturalFrequency = Math.sqrt(k / m);

    const dampedFrequency = dampingRatio < 1
      ? naturalFrequency * Math.sqrt(1 - dampingRatio ** 2)
      : null;

    let classification;

    if (dampingRatio < 1) {
      classification = 'Underdamped';
    } else if (dampingRatio === 1) {
      classification = 'Critically damped';
    } else {
      classification = 'Overdamped';
    }

    setResults({
      criticalDamping,
      dampingRatio,
      classification,
      naturalFrequency,
      dampedFrequency,
    });
    setCalculatedInputs({
      mass: m,
      stiffness: k,
      dampingCoefficient: c,
    });

    setError('');
  };

  const resetCalculator = () => {
    setMass('');
    setStiffness('');
    setDamping('');
    setResults(null);
    setCalculatedInputs(null);
    setError('');
  };

  return (
    <div className="card calculator-card">

      <div className="calculator-heading">
        <h2>Damping Ratio Calculator</h2>
        <p>
          Calculate the damping ratio and damping behaviour
          of an ideal spring-mass system.
        </p>
      </div>

      <div className="card">
        <h3>Formulas</h3>

        <p>
          Critical damping coefficient:
          <strong> cᶜ = 2√(km)</strong>
        </p>

        <p>
          Damping ratio:
          <strong> ζ = c / cᶜ</strong>
        </p>
      </div>

      <form onSubmit={calculateDamping}>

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
              placeholder="Enter stiffness"
              required
            />
          </div>

          <div>
            <label>Damping Coefficient (N·s/m)</label>
            <input
              type="number"
              min="0"
              step="any"
              value={damping}
              onChange={(e) => {
                setDamping(e.target.value);
                setCalculatedInputs(null);
              }}
              placeholder="Enter damping coefficient"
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
            Calculate Damping
          </button>

          <button type="button" onClick={resetCalculator}>
            Reset
          </button>
        </div>

      </form>

      {results && (
        <div className="calculation-history">

          <h3>Calculation Results</h3>

          <div className="card">
            <p>Critical Damping Coefficient</p>
            <h2>{results.criticalDamping.toFixed(4)} N·s/m</h2>
          </div>

          <div className="card">
            <p>Damping Ratio</p>
            <h2>{results.dampingRatio.toFixed(4)}</h2>
          </div>

          <div className="card">
            <p>Damping Classification</p>
            <h2>{results.classification}</h2>
          </div>

          <div className="card">
            <p>Undamped Natural Frequency</p>
            <h2>{results.naturalFrequency.toFixed(4)} rad/s</h2>
          </div>

          {results.dampedFrequency !== null && (
            <div className="card">
              <p>Damped Natural Frequency</p>
              <h2>{results.dampedFrequency.toFixed(4)} rad/s</h2>
            </div>
          )}

          <small>
            Educational model: assumes a linear single-degree-of-freedom
            spring-mass system with viscous damping.
          </small>

          {projectId && calculatedInputs && (
            <SaveCalculation
              projectId={projectId}
              calculationName="Damping ratio calculation"
              calculationType="Damping Ratio Calculator"
              inputs={calculatedInputs}
              results={results}
            />
          )}
        </div>
      )}

    </div>
  );
}

export default DampingRatioCalculator;