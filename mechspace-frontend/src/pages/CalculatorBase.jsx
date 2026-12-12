import SaveCalculation from '../components/SaveCalculation';

function CalculatorPanel({
  title,
  description,
  formula,
  assumptions,
  fields,
  calculator,
  projectId,
}) {
  const idPrefix = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <section className="card calculator-card engineering-calculator">
      <div className="calculator-heading">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>

      <div className="engineering-formula">
        <h3>Formula</h3>
        <p>{formula}</p>
      </div>

      <form onSubmit={calculator.handleSubmit} noValidate>
        <div className="calculator-input-grid">
          {fields.map((field) => {
            const inputId = `${idPrefix}-${field.name}`;

            return (
              <div className="engineering-field" key={field.name}>
                <label htmlFor={inputId}>
                  {field.label} ({field.unit})
                </label>
                <input
                  id={inputId}
                  name={field.name}
                  type="number"
                  step={field.integer ? '1' : 'any'}
                  min={field.min}
                  max={field.max}
                  value={calculator.values[field.name]}
                  onChange={calculator.handleInputChange}
                  placeholder={field.placeholder}
                  aria-invalid={Boolean(calculator.error)}
                  aria-describedby={calculator.error ? `${idPrefix}-error` : undefined}
                />
              </div>
            );
          })}
        </div>

        {calculator.error && (
          <p className="project-error" id={`${idPrefix}-error`} role="alert">
            {calculator.error}
          </p>
        )}

        <div className="calculator-actions">
          <button type="submit" className="add-project-btn">
            Calculate
          </button>
          <button type="button" onClick={calculator.reset}>
            Reset
          </button>
        </div>
      </form>

      {calculator.results && (
        <div className="calculation-history engineering-results" aria-live="polite">
          <h3>Calculation Results</h3>
          <div className="engineering-result-grid">
            {calculator.results.map((result) => (
              <div
                className="card engineering-result"
                key={`${result.label}-${result.unit}`}
              >
                <p>{result.label}</p>
                <strong>
                  {result.value.toLocaleString(undefined, {
                    maximumFractionDigits: result.precision ?? 4,
                  })}
                  {result.unit ? ` ${result.unit}` : ''}
                </strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {projectId && calculator.results && (
        <SaveCalculation
          projectId={projectId}
          calculationName={`${title} calculation`}
          calculationType={title}
          inputs={Object.fromEntries(
            fields.map((field) => [
              field.name,
              Number(calculator.values[field.name]),
            ])
          )}
          results={calculator.results}
        />
      )}

      <p className="engineering-assumptions">
        <strong>Assumptions &amp; limitations:</strong> {assumptions}
      </p>
    </section>
  );
}

export default CalculatorPanel;
