import { useState } from 'react';
import SaveCalculation from '../components/SaveCalculation';

function ForcedVibrationCalculator({ projectId }) {
  const [mass, setMass] = useState('');
  const [stiffness, setStiffness] = useState('');
  const [damping, setDamping] = useState('');
  const [force, setForce] = useState('');
  const [frequency, setFrequency] = useState('');

  const [results, setResults] = useState(null);
  const [calculatedInputs, setCalculatedInputs] = useState(null);
  const [error, setError] = useState('');

  const calculate = (event) => {
    event.preventDefault();

    const m = Number(mass);
    const k = Number(stiffness);
    const c = Number(damping);
    const F = Number(force);
    const f = Number(frequency);

    if (
      !mass || !stiffness || damping === '' ||
      force === '' || !frequency ||
      m <= 0 || k <= 0 || c < 0 || F < 0 || f <= 0
    ) {
      setError('Enter positive mass, stiffness and frequency. Damping and force must be non-negative.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const omega = 2 * Math.PI * f;

    const denominator = Math.sqrt(
      (k - m * omega ** 2) ** 2 +
      (c * omega) ** 2
    );

    if (denominator === 0) {
      setError('These inputs produce an undefined response. Please check your values.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const amplitude = F / denominator;

    const naturalFrequency = Math.sqrt(k / m) / (2 * Math.PI);

    const phaseAngle = Math.atan2(
      c * omega,
      k - m * omega ** 2
    ) * (180 / Math.PI);

    setResults({
      omega,
      amplitude,
      naturalFrequency,
      phaseAngle,
    });
    setCalculatedInputs({
      mass: m,
      stiffness: k,
      dampingCoefficient: c,
      forceAmplitude: F,
      excitationFrequency: f,
    });

    setError('');
  };

  const reset = () => {
    setMass('');
    setStiffness('');
    setDamping('');
    setForce('');
    setFrequency('');
    setResults(null);
    setCalculatedInputs(null);
    setError('');
  };

  return (
    <div className="card calculator-card">

      <div className="calculator-heading">
        <h2>Forced Vibration Calculator</h2>
        <p>
          Estimate the steady-state response of an ideal
          damped spring-mass system under sinusoidal forcing.
        </p>
      </div>

      <div className="card">
        <h3>Formula</h3>

        <p>
          Excitation angular frequency:
          <strong> ω = 2πf</strong>
        </p>

        <p>
          Displacement amplitude:
          <strong>
            {' '}X = F₀ / √[(k − mω²)² + (cω)²]
          </strong>
        </p>
      </div>

      <form onSubmit={calculate}>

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
              placeholder="Enter damping"
              required
            />
          </div>

          <div>
            <label>Force Amplitude (N)</label>
            <input
              type="number"
              min="0"
              step="any"
              value={force}
              onChange={(e) => {
                setForce(e.target.value);
                setCalculatedInputs(null);
              }}
              placeholder="Enter force"
              required
            />
          </div>

          <div>
            <label>Excitation Frequency (Hz)</label>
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
            Analyse Vibration
          </button>

          <button type="button" onClick={reset}>
            Reset
          </button>

        </div>

      </form>

      {results && (
        <div className="calculation-history">

          <h3>Analysis Results</h3>

          <div className="card">
            <p>Displacement Amplitude</p>
            <h2>{(results.amplitude * 1000).toFixed(4)} mm</h2>
          </div>

          <div className="card">
            <p>Excitation Angular Frequency</p>
            <h2>{results.omega.toFixed(4)} rad/s</h2>
          </div>

          <div className="card">
            <p>Natural Frequency</p>
            <h2>{results.naturalFrequency.toFixed(4)} Hz</h2>
          </div>

          <div className="card">
            <p>Phase Angle</p>
            <h2>{results.phaseAngle.toFixed(4)}°</h2>
          </div>

          <small>
            Educational model: assumes linear stiffness, viscous damping,
            sinusoidal forcing and steady-state motion.
          </small>

          {projectId && calculatedInputs && (
            <SaveCalculation
              projectId={projectId}
              calculationName="Forced vibration calculation"
              calculationType="Forced Vibration Calculator"
              inputs={calculatedInputs}
              results={results}
            />
          )}
        </div>
      )}

    </div>
  );
}

export default ForcedVibrationCalculator;