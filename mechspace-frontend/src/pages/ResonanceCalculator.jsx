import { useState } from 'react';
import SaveCalculation from '../components/SaveCalculation';

function ResonanceCalculator({ projectId }) {
  const [mass, setMass] = useState('');
  const [stiffness, setStiffness] = useState('');
  const [damping, setDamping] = useState('');
  const [frequency, setFrequency] = useState('');

  const [results, setResults] = useState(null);
  const [calculatedInputs, setCalculatedInputs] = useState(null);
  const [error, setError] = useState('');

  const calculate = (event) => {
    event.preventDefault();

    const m = Number(mass);
    const k = Number(stiffness);
    const c = Number(damping);
    const f = Number(frequency);

    if (
      !mass || !stiffness || damping === '' || !frequency ||
      m <= 0 || k <= 0 || c < 0 || f <= 0
    ) {
      setError('Enter positive mass, stiffness and frequency. Damping must be non-negative.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const naturalAngularFrequency = Math.sqrt(k / m);
    const naturalFrequency = naturalAngularFrequency / (2 * Math.PI);

    const excitationAngularFrequency = 2 * Math.PI * f;

    const frequencyRatio =
      excitationAngularFrequency / naturalAngularFrequency;

    const dampingRatio = c / (2 * Math.sqrt(k * m));

    const denominator = Math.sqrt(
      (1 - frequencyRatio ** 2) ** 2 +
      (2 * dampingRatio * frequencyRatio) ** 2
    );

    if (denominator < 1e-12) {
      setError(
        'The ideal undamped model predicts an unbounded response at resonance. Add damping to calculate a finite magnification factor.'
      );
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const magnificationFactor = 1 / denominator;

    let resonanceStatus;

    if (Math.abs(frequencyRatio - 1) < 0.01) {
      resonanceStatus = 'Near resonance';
    } else if (frequencyRatio < 1) {
      resonanceStatus = 'Below natural frequency';
    } else {
      resonanceStatus = 'Above natural frequency';
    }

    setResults({
      naturalFrequency,
      frequencyRatio,
      dampingRatio,
      magnificationFactor,
      resonanceStatus,
    });
    setCalculatedInputs({
      mass: m,
      stiffness: k,
      dampingCoefficient: c,
      excitationFrequency: f,
    });

    setError('');
  };

  const reset = () => {
    setMass('');
    setStiffness('');
    setDamping('');
    setFrequency('');
    setResults(null);
    setCalculatedInputs(null);
    setError('');
  };

  return (
    <div className="card calculator-card">

      <div className="calculator-heading">
        <h2>Resonance Analysis Calculator</h2>
        <p>
          Examine the response of an ideal damped spring-mass
          system under harmonic excitation.
        </p>
      </div>

      <div className="card">
        <h3>Formulas</h3>

        <p>
          Natural frequency:
          <strong> fₙ = (1/2π)√(k/m)</strong>
        </p>

        <p>
          Frequency ratio:
          <strong> r = f/fₙ</strong>
        </p>

        <p>
          Damping ratio:
          <strong> ζ = c/(2√km)</strong>
        </p>

        <p>
          Magnification factor:
          <strong> M = 1/√[(1-r²)²+(2ζr)²]</strong>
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
            Analyse Resonance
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
            <p>Natural Frequency</p>
            <h2>{results.naturalFrequency.toFixed(4)} Hz</h2>
          </div>

          <div className="card">
            <p>Frequency Ratio</p>
            <h2>{results.frequencyRatio.toFixed(4)}</h2>
          </div>

          <div className="card">
            <p>Damping Ratio</p>
            <h2>{results.dampingRatio.toFixed(4)}</h2>
          </div>

          <div className="card">
            <p>Magnification Factor</p>
            <h2>{results.magnificationFactor.toFixed(4)}</h2>
          </div>

          <div className="card">
            <p>System Behaviour</p>
            <h2>{results.resonanceStatus}</h2>
          </div>

          <small>
            Educational model: assumes a linear single-degree-of-freedom
            system under steady-state harmonic excitation.
          </small>

          {projectId && calculatedInputs && (
            <SaveCalculation
              projectId={projectId}
              calculationName="Resonance analysis calculation"
              calculationType="Resonance Analysis Calculator"
              inputs={calculatedInputs}
              results={results}
            />
          )}
        </div>
      )}

    </div>
  );
}

export default ResonanceCalculator;