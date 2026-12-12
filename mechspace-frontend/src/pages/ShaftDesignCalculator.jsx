import CalculatorPanel from './CalculatorBase';
import useEngineeringCalculator from './useEngineeringCalculator';

const fields = [
  { name: 'torque', label: 'Design torque', unit: 'N·m', min: 0, exclusiveMin: true, placeholder: 'e.g. 250' },
  { name: 'shearStrength', label: 'Material shear strength', unit: 'MPa', min: 0, exclusiveMin: true, placeholder: 'e.g. 160' },
  { name: 'safetyFactor', label: 'Safety factor', unit: '—', min: 1, exclusiveMin: true, placeholder: 'e.g. 2' },
];

function calculate({ torque, shearStrength, safetyFactor }) {
  const allowableStressPa = (shearStrength * 1e6) / safetyFactor;
  const diameterM = ((16 * torque) / (Math.PI * allowableStressPa)) ** (1 / 3);
  return [
    { label: 'Minimum solid-shaft diameter', value: diameterM * 1000, unit: 'mm' },
    { label: 'Design shear stress', value: shearStrength / safetyFactor, unit: 'MPa' },
  ];
}

function ShaftDesignCalculator({ projectId }) {
  const calculator = useEngineeringCalculator(fields, calculate);

  return (
    <CalculatorPanel
      title="Shaft Design Calculator"
      description="Estimate the minimum diameter of a solid circular shaft under torsion."
      formula="τmax = 16T / (πd³);  dmin = (16Tn / (π × τstrength))^(1/3)"
      assumptions="Preliminary torsion-only sizing for a solid, circular, prismatic shaft with elastic material behavior. Uses the supplied material shear strength divided by the safety factor. Excludes bending, combined loading, fatigue, stress concentrations, keys, deflection, critical speed, manufacturing tolerances, and applicable design codes. Not a certified design; qualified engineering verification is required before use."
      fields={fields}
      calculator={calculator}
      projectId={projectId}
    />
  );
}

export default ShaftDesignCalculator;
