import CalculatorPanel from './CalculatorBase';
import useEngineeringCalculator from './useEngineeringCalculator';

const fields = [
  { name: 'driverTeeth', label: 'Driver gear teeth', unit: 'teeth', min: 1, integer: true, placeholder: 'e.g. 20' },
  { name: 'drivenTeeth', label: 'Driven gear teeth', unit: 'teeth', min: 1, integer: true, placeholder: 'e.g. 60' },
  { name: 'inputSpeed', label: 'Driver speed', unit: 'rpm', min: 0, placeholder: 'e.g. 1200' },
];

function calculate({ driverTeeth, drivenTeeth, inputSpeed }) {
  const ratio = drivenTeeth / driverTeeth;
  return [
    { label: 'Reduction ratio (driven / driver)', value: ratio, unit: ':1' },
    { label: 'Driven gear speed', value: inputSpeed / ratio, unit: 'rpm' },
  ];
}

function GearRatioCalculator({ projectId }) {
  const calculator = useEngineeringCalculator(fields, calculate);

  return (
    <CalculatorPanel
      title="Gear Ratio Calculator"
      description="Calculate the ratio and output speed of a simple two-gear pair."
      formula="i = Zdriven / Zdriver = ninput / noutput"
      assumptions="Uses tooth-count ratio for a simple external gear pair with no intermediate gears. Assumes ideal meshing and neglects slip, backlash, losses, and elastic deformation; output rotation reverses direction."
      fields={fields}
      calculator={calculator}
      projectId={projectId}
    />
  );
}

export default GearRatioCalculator;
