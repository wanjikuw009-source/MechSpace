import CalculatorPanel from './CalculatorBase';
import useEngineeringCalculator from './useEngineeringCalculator';

const fields = [
  { name: 'mass', label: 'Fluid mass', unit: 'kg', min: 0, exclusiveMin: true, placeholder: 'e.g. 10' },
  { name: 'volume', label: 'Fluid volume', unit: 'm³', min: 0, exclusiveMin: true, placeholder: 'e.g. 0.012' },
];

function calculate({ mass, volume }) {
  const density = mass / volume;
  return [
    { label: 'Density', value: density, unit: 'kg/m³' },
    { label: 'Density', value: density / 1000, unit: 'g/cm³' },
  ];
}

function FluidDensityCalculator({ projectId }) {
  const calculator = useEngineeringCalculator(fields, calculate);

  return (
    <CalculatorPanel
      title="Fluid Density Calculator"
      description="Determine average fluid density from a measured mass and volume."
      formula="ρ = m / V"
      assumptions="Assumes mass and volume refer to the same fluid sample at the same temperature and pressure. Density may vary with state and composition."
      fields={fields}
      calculator={calculator}
      projectId={projectId}
    />
  );
}

export default FluidDensityCalculator;
