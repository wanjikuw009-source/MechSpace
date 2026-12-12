import { useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';
import SaveCalculation from '../components/SaveCalculation';

function BeamCalculator({ projectId, readOnly = false }) {
  const [inputs, setInputs] = useState({
    load: '',
    length: '',
    youngsModulus: '',
    momentOfInertia: '',
  });

  const [calculationName, setCalculationName] = useState('');
  const [results, setResults] = useState(null);
  const [calculatedInputs, setCalculatedInputs] = useState(null);
  const [history, setHistory] = useState([]);

  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    let isActive = true;

    const loadHistory = async () => {
      try {
        const response = await api.get('calculations/');

        if (isActive) {
          const projectCalculations = response.data.filter(
            (item) => String(item.project) === String(projectId)
          );

          setHistory(projectCalculations);
        }
      } catch (err) {
        if (isActive) {
          setHistoryError(
            getApiErrorMessage(err, 'Could not load calculation history.')
          );
        }
      } finally {
        if (isActive) {
          setLoadingHistory(false);
        }
      }
    };

    loadHistory();

    return () => {
      isActive = false;
    };
  }, [projectId]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setInputs((previous) => ({
      ...previous,
      [name]: value,
    }));
    setCalculatedInputs(null);
  };

  const calculateBeam = (event) => {
    event.preventDefault();

    const P = Number(inputs.load);
    const L = Number(inputs.length);
    const E = Number(inputs.youngsModulus);
    const I = Number(inputs.momentOfInertia);

    if (
      !Number.isFinite(P) ||
      !Number.isFinite(L) ||
      !Number.isFinite(E) ||
      !Number.isFinite(I) ||
      P <= 0 ||
      L <= 0 ||
      E <= 0 ||
      I <= 0
    ) {
      setError('Please enter valid positive numbers in all fields.');
      setResults(null);
      setCalculatedInputs(null);
      return;
    }

    const reactionA = P / 2;
    const reactionB = P / 2;
    const maximumMoment = (P * L) / 4;

    const maximumDeflection =
      (P * Math.pow(L, 3)) / (48 * E * I);

    setResults({
      reactionA,
      reactionB,
      maximumMoment,
      maximumDeflection,
    });
    setCalculatedInputs({
      load: P,
      length: L,
      youngsModulus: E,
      momentOfInertia: I,
    });

    setError('');
  };

  const resetCalculator = () => {
    setInputs({
      load: '',
      length: '',
      youngsModulus: '',
      momentOfInertia: '',
    });

    setResults(null);
    setCalculatedInputs(null);
    setCalculationName('');
    setError('');
  };

  return (
    <div className="beam-calculator">

      <div className="calculator-heading">
        <h2>Beam Calculator</h2>
        <p>
          Simply supported beam with a central point load.
        </p>
      </div>

      {!readOnly && (
        <div className="card calculator-card">

        <h3>Beam Properties</h3>

        <form onSubmit={calculateBeam}>

          <div className="calculator-input-grid">

            <div>
              <label>Applied Load (N)</label>
              <input
                type="number"
                name="load"
                value={inputs.load}
                onChange={handleChange}
                placeholder="e.g. 1000"
                min="0"
                step="any"
                required
              />
            </div>

            <div>
              <label>Beam Length (m)</label>
              <input
                type="number"
                name="length"
                value={inputs.length}
                onChange={handleChange}
                placeholder="e.g. 3"
                min="0"
                step="any"
                required
              />
            </div>

            <div>
              <label>Young's Modulus (Pa)</label>
              <input
                type="number"
                name="youngsModulus"
                value={inputs.youngsModulus}
                onChange={handleChange}
                placeholder="e.g. 200000000000"
                min="0"
                step="any"
                required
              />
            </div>

            <div>
              <label>Moment of Inertia (m⁴)</label>
              <input
                type="number"
                name="momentOfInertia"
                value={inputs.momentOfInertia}
                onChange={handleChange}
                placeholder="e.g. 0.000001"
                min="0"
                step="any"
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
              Calculate Results
            </button>

            <button type="button" onClick={resetCalculator}>
              Reset
            </button>
          </div>

        </form>
        </div>
      )}

      {results && !readOnly && (
        <div className="card calculator-results">

          <h3>Calculation Results</h3>

          <div className="stats-grid">

            <div className="stat-card">
              <span>Left Support Reaction</span>
              <h2>{results.reactionA.toFixed(2)}</h2>
              <p>Newtons (N)</p>
            </div>

            <div className="stat-card">
              <span>Right Support Reaction</span>
              <h2>{results.reactionB.toFixed(2)}</h2>
              <p>Newtons (N)</p>
            </div>

            <div className="stat-card">
              <span>Maximum Bending Moment</span>
              <h2>{results.maximumMoment.toFixed(2)}</h2>
              <p>Newton-metres (N·m)</p>
            </div>

            <div className="stat-card">
              <span>Maximum Deflection</span>
              <h2>
                {(results.maximumDeflection * 1000).toFixed(4)}
              </h2>
              <p>Millimetres (mm)</p>
            </div>

          </div>

          {projectId && calculatedInputs && (
            <div className="save-calculation">
              <h3>Save This Calculation</h3>

              <input
                type="text"
                placeholder="Calculation name (e.g. Steel Beam Analysis)"
                value={calculationName}
                onChange={(event) => setCalculationName(event.target.value)}
              />

              <SaveCalculation
                projectId={projectId}
                calculationName={calculationName}
                calculationType="Beam Calculator"
                inputs={calculatedInputs}
                results={results}
                onSaved={(calculation) => {
                  setHistory((previous) => [calculation, ...previous]);
                  setCalculationName('');
                }}
              />
            </div>
          )}

          <p className="calculation-note">
            Results assume a straight, prismatic, linearly elastic
            beam with ideal simple supports and a central point load.
            These educational results do not establish whether a
            beam is safe for use.
          </p>

        </div>
      )}

      <div className="card calculation-history">

        <h3>Saved Calculation History</h3>

        {loadingHistory ? (
          <p>Loading calculation history...</p>
        ) : historyError ? (
          <p className="project-error">{historyError}</p>
        ) : history.length === 0 ? (
          <p>No saved calculations yet.</p>
        ) : readOnly ? (
          <div className="calculation-record-list">
            {history.map((calculation) => (
              <details
                className="calculation-record"
                key={calculation.id}
              >
                <summary>
                  <span>
                    <strong>{calculation.name}</strong>
                    <small>
                      {calculation.calculation_type}
                      {' · '}
                      {new Date(calculation.created_at).toLocaleString()}
                    </small>
                  </span>
                  <span>View inputs and results</span>
                </summary>
                <div className="calculation-record-grid">
                  <section>
                    <h4>Inputs</h4>
                    <pre>{JSON.stringify(calculation.inputs, null, 2)}</pre>
                  </section>
                  <section>
                    <h4>Results</h4>
                    <pre>{JSON.stringify(calculation.results, null, 2)}</pre>
                  </section>
                </div>
              </details>
            ))}
          </div>
        ) : (
          <div className="projects-list">
            {history.map((calculation) => (
              <div className="project-item" key={calculation.id}>
                <div>
                  <h3>{calculation.name}</h3>
                  <p>{calculation.calculation_type}</p>
                  <small>
                    {new Date(calculation.created_at).toLocaleString()}
                  </small>
                </div>

                <div>
                  {typeof calculation.results?.maximumMoment === 'number'
                    && Number.isFinite(calculation.results.maximumMoment) ? (
                    <>
                      <strong>
                        {Number(calculation.results.maximumMoment).toFixed(2)} N·m
                      </strong>
                      <p>Maximum bending moment</p>
                    </>
                  ) : (
                    <p>Calculation results saved.</p>
                  )}
                </div>
                <details className="calculation-record">
                  <summary>View inputs and results</summary>
                  <div className="calculation-record-grid">
                    <section>
                      <h4>Inputs</h4>
                      <pre>{JSON.stringify(calculation.inputs, null, 2)}</pre>
                    </section>
                    <section>
                      <h4>Results</h4>
                      <pre>{JSON.stringify(calculation.results, null, 2)}</pre>
                    </section>
                  </div>
                </details>
              </div>
            ))}
          </div>
        )}

      </div>

    </div>
  );
}

export default BeamCalculator;