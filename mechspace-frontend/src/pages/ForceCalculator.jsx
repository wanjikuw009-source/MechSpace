import CalculatorPanel from './CalculatorBase';
import useEngineeringCalculator from './useEngineeringCalculator';

const fields = [
  { name: 'mass', label: 'Mass', unit: 'kg', min: 0, exclusiveMin: true, placeholder: 'e.g. 12' },
  { name: 'acceleration', label: 'Acceleration', unit: 'm/s²', placeholder: 'e.g. 2.5' },
];

function calculate({ mass, acceleration }) {
  return [{ label: 'Resultant force', value: mass * acceleration, unit: 'N' }];
}

function ForceCalculator({ projectId }) {
  const calculator = useEngineeringCalculator(fields, calculate);

  return (
    <CalculatorPanel
      title="Force Calculator"
      description="Calculate the resultant force from mass and acceleration."
      formula="F = m × a"
      assumptions="Newton's second law for a constant mass in an inertial reference frame. The sign follows the entered acceleration direction; other forces are not resolved separately."
      fields={fields}
      calculator={calculator}
      projectId={projectId}
    />
  );
}

export default ForceCalculator;
