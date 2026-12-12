import CalculatorPanel from './CalculatorBase';
import useEngineeringCalculator from './useEngineeringCalculator';

const fields = [
  { name: 'force', label: 'Applied force', unit: 'N', min: 0, exclusiveMin: true, placeholder: 'e.g. 150' },
  { name: 'radius', label: 'Lever arm', unit: 'm', min: 0, exclusiveMin: true, placeholder: 'e.g. 0.25' },
  { name: 'angle', label: 'Angle between force and lever arm', unit: 'degrees', min: 0, max: 180, placeholder: 'e.g. 90' },
];

function calculate({ force, radius, angle }) {
  const torque = radius * force * Math.sin((angle * Math.PI) / 180);
  return [{ label: 'Torque magnitude', value: torque, unit: 'N·m' }];
}

function TorqueCalculator({ projectId }) {
  const calculator = useEngineeringCalculator(fields, calculate);

  return (
    <CalculatorPanel
      title="Torque Calculator"
      description="Find the turning moment produced by a force about a pivot."
      formula="τ = r × F × sin(θ)"
      assumptions="Reports torque magnitude for a single force and a straight lever arm. The angle is measured between the lever arm and force; the rotation direction/sign is not determined."
      fields={fields}
      calculator={calculator}
      projectId={projectId}
    />
  );
}

export default TorqueCalculator;
