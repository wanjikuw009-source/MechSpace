import { useState } from 'react';
import SaveCalculation from '../components/SaveCalculation';

function LogarithmicDecrementCalculator({ projectId }) {
  const [initialAmplitude, setInitialAmplitude] = useState('');
  const [finalAmplitude, setFinalAmplitude] = useState('');
  const [cycles, setCycles] = useState('');
  const [results, setResults] = useState(null);
  const [calculatedInputs, setCalculatedInputs] = useState(null);
  const [error, setError] = useState('');

  const calculateDecrement = (event) => {
    event.preventDefault();

    if (!initialAmplitude || !finalAmplitude || !cycles) {
      setError('Please enter both amplitudes and the number of cycles.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const x1 = Number(initialAmplitude);
    const xnPlusOne = Number(finalAmplitude);
    const n = Number(cycles);

    if (!Number.isFinite(x1) || !Number.isFinite(xnPlusOne) || !Number.isFinite(n)) {
      setError('Please enter valid numeric values for all inputs.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    if (x1 <= 0) {
      setError('Initial amplitude must be greater than zero.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    if (xnPlusOne <= 0) {
      setError('Final amplitude must be greater than zero.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    if (!Number.isSafeInteger(n) || n <= 0) {
      setError('Number of cycles must be a positive whole number.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const amplitudeRatio = x1 / xnPlusOne;
    const naturalLog = Math.log(amplitudeRatio);
    const decrement = naturalLog / n;

    if (
      !Number.isFinite(amplitudeRatio)
      || !Number.isFinite(naturalLog)
      || !Number.isFinite(decrement)
    ) {
      setError('These values are outside the range that can be calculated.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    setResults({
      initialAmplitude: x1,
      finalAmplitude: xnPlusOne,
      cycles: n,
      amplitudeRatio,
      naturalLog,
      decrement,
    });
    setCalculatedInputs({
      initialAmplitude: x1,
      finalAmplitude: xnPlusOne,
      cycles: n,
    });
    setError('');
  };

  const resetCalculator = () => {
    setInitialAmplitude('');
    setFinalAmplitude('');
    setCycles('');
    setResults(null);
    setCalculatedInputs(null);
    setError('');
  };

  const formatValue = (value) => Number(value.toPrecision(6)).toString();

  return (
    <div className="card calculator-card">
      <div className="calculator-heading">
        <h2>Logarithmic Decrement Calculator</h2>
        <p>
          Calculate the logarithmic decrement from the amplitudes of peaks
          separated by a known number of cycles.
        </p>
      </div>

      <div className="card">
        <h3>Formula</h3>
        <p>
          Logarithmic decrement:
          <strong> δ = (1 / n) × ln(x₁ / xₙ₊₁)</strong>
        </p>
      </div>

      <form noValidate onSubmit={calculateDecrement}>
        <div className="calculator-input-grid">
          <div>
            <label htmlFor="initial-amplitude">Initial Amplitude (x₁, mm)</label>
            <input
              id="initial-amplitude"
              type="number"
              min="0"
              step="any"
              value={initialAmplitude}
              onChange={(event) => {
                setInitialAmplitude(event.target.value);
                setCalculatedInputs(null);
              }}
              placeholder="Enter initial amplitude"
              required
            />
          </div>

          <div>
            <label htmlFor="final-amplitude">Final Amplitude (xₙ₊₁, mm)</label>
            <input
              id="final-amplitude"
              type="number"
              min="0"
              step="any"
              value={finalAmplitude}
              onChange={(event) => {
                setFinalAmplitude(event.target.value);
                setCalculatedInputs(null);
              }}
              placeholder="Enter final amplitude"
              required
            />
          </div>

          <div>
            <label htmlFor="number-of-cycles">Number of Cycles (n)</label>
            <input
              id="number-of-cycles"
              type="number"
              min="1"
              step="1"
              value={cycles}
              onChange={(event) => {
                setCycles(event.target.value);
                setCalculatedInputs(null);
              }}
              placeholder="Enter number of cycles"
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
            Calculate Decrement
          </button>
          <button type="button" onClick={resetCalculator}>
            Reset
          </button>
        </div>
      </form>

      {results && (
        <div className="calculation-history">
          <h3>Calculation Steps</h3>
          <div className="card">
            <p>
              1. Substitute the inputs:
              {' '}δ = (1 / {results.cycles}) × ln(
              {formatValue(results.initialAmplitude)} mm /
              {' '}{formatValue(results.finalAmplitude)} mm)
            </p>
            <p>
              2. Amplitude ratio:
              {' '}x₁ / xₙ₊₁ = {formatValue(results.amplitudeRatio)}
            </p>
            <p>
              3. Natural logarithm:
              {' '}ln({formatValue(results.amplitudeRatio)}) =
              {' '}{formatValue(results.naturalLog)}
            </p>
            <p>
              4. Divide by the number of cycles:
              {' '}δ = {formatValue(results.naturalLog)} / {results.cycles}
            </p>
          </div>

          <div className="card">
            <p>Logarithmic Decrement (δ)</p>
            <h2>{results.decrement.toFixed(6)}</h2>
            <small>Dimensionless</small>
          </div>

          {projectId && calculatedInputs && (
            <SaveCalculation
              projectId={projectId}
              calculationName="Logarithmic decrement calculation"
              calculationType="Logarithmic Decrement Calculator"
              inputs={calculatedInputs}
              results={results}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default LogarithmicDecrementCalculator;
