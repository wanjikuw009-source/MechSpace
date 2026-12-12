import CalculatorPanel from './CalculatorBase';
import useEngineeringCalculator from './useEngineeringCalculator';

const fields = [
  { name: 'force', label: 'Applied force', unit: 'N', min: 0, placeholder: 'e.g. 80' },
  { name: 'displacement', label: 'Displacement', unit: 'm', min: 0, placeholder: 'e.g. 4' },
  { name: 'angle', label: 'Angle between force and displacement', unit: 'degrees', min: 0, max: 180, placeholder: 'e.g. 30' },
];

function calculate({ force, displacement, angle }) {
  const work = force * displacement * Math.cos((angle * Math.PI) / 180);
  return [{ label: 'Work', value: work, unit: 'J' }];
}

function WorkCalculator({ projectId }) {
  const calculator = useEngineeringCalculator(fields, calculate);

  return (
    <CalculatorPanel
      title="Work Calculator"
      description="Calculate mechanical work from a constant force and displacement."
      formula="W = F × s × cos(θ)"
      assumptions="Assumes a constant force and straight-line displacement. Work may be negative when the force opposes the motion; changing forces require integration."
      fields={fields}
      calculator={calculator}
      projectId={projectId}
    />
  );
}

export default WorkCalculator;
