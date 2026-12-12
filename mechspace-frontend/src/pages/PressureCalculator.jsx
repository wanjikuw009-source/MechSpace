import CalculatorPanel from './CalculatorBase';
import useEngineeringCalculator from './useEngineeringCalculator';

const fields = [
  { name: 'force', label: 'Normal force', unit: 'N', min: 0, exclusiveMin: true, placeholder: 'e.g. 500' },
  { name: 'area', label: 'Loaded area', unit: 'm²', min: 0, exclusiveMin: true, placeholder: 'e.g. 0.02' },
];

function calculate({ force, area }) {
  const pressure = force / area;
  return [
    { label: 'Pressure', value: pressure, unit: 'Pa' },
    { label: 'Pressure', value: pressure / 1000, unit: 'kPa' },
  ];
}

function PressureCalculator({ projectId }) {
  const calculator = useEngineeringCalculator(fields, calculate);

  return (
    <CalculatorPanel
      title="Pressure Calculator"
      description="Calculate average pressure from a normal force acting over an area."
      formula="P = F / A"
      assumptions="Assumes the force acts perpendicular to the surface and is uniformly distributed over the stated area. This gives average gauge/differential pressure, not a local peak."
      fields={fields}
      calculator={calculator}
      projectId={projectId}
    />
  );
}

export default PressureCalculator;
