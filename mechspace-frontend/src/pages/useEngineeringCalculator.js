import { useState } from 'react';

function useEngineeringCalculator(fields, calculate) {
  const initialValues = Object.fromEntries(
    fields.map((field) => [field.name, ''])
  );
  const [values, setValues] = useState(initialValues);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  const handleInputChange = (event) => {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
    setResults(null);
    setError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const numericValues = {};

    for (const field of fields) {
      const rawValue = values[field.name];

      if (rawValue.trim() === '') {
        setError(`Enter a value for ${field.label}.`);
        setResults(null);
        return;
      }

      const value = Number(rawValue);
      if (!Number.isFinite(value)) {
        setError(`${field.label} must be a finite number.`);
        setResults(null);
        return;
      }
      if (field.min !== undefined && (
        field.exclusiveMin ? value <= field.min : value < field.min
      )) {
        setError(
          `${field.label} must be ${field.exclusiveMin ? 'greater than' : 'at least'} ${field.min}.`
        );
        setResults(null);
        return;
      }
      if (field.max !== undefined && value > field.max) {
        setError(`${field.label} must be no greater than ${field.max}.`);
        setResults(null);
        return;
      }
      if (field.integer && !Number.isInteger(value)) {
        setError(`${field.label} must be a whole number.`);
        setResults(null);
        return;
      }

      numericValues[field.name] = value;
    }

    const calculatedResults = calculate(numericValues);
    if (
      calculatedResults.length === 0
      || calculatedResults.some((result) => !Number.isFinite(result.value))
    ) {
      setError('The result is outside the supported numeric range. Check your inputs.');
      setResults(null);
      return;
    }

    setResults(calculatedResults);
    setError('');
  };

  const reset = () => {
    setValues(initialValues);
    setResults(null);
    setError('');
  };

  return {
    values,
    results,
    error,
    handleInputChange,
    handleSubmit,
    reset,
  };
}

export default useEngineeringCalculator;
