import CalculatorPanel from './CalculatorBase';
import useEngineeringCalculator from './useEngineeringCalculator';

const fields = [
  { name: 'load', label: 'Maximum axial load', unit: 'N', min: 0, exclusiveMin: true, placeholder: 'e.g. 300' },
  { name: 'springIndex', label: 'Spring index (mean diameter / wire diameter)', unit: '—', min: 4, max: 12, placeholder: 'e.g. 8' },
  { name: 'shearStrength', label: 'Material shear strength', unit: 'MPa', min: 0, exclusiveMin: true, placeholder: 'e.g. 900' },
  { name: 'safetyFactor', label: 'Safety factor', unit: '—', min: 1, exclusiveMin: true, placeholder: 'e.g. 1.5' },
];

function calculate({ load, springIndex, shearStrength, safetyFactor }) {
  const wahlFactor = (
    (4 * springIndex - 1) / (4 * springIndex - 4)
  ) + (0.615 / springIndex);
  const allowableStressPa = (shearStrength * 1e6) / safetyFactor;
  const wireDiameterM = Math.sqrt(
    (8 * wahlFactor * load * springIndex) / (Math.PI * allowableStressPa)
  );
  const meanDiameterM = springIndex * wireDiameterM;

  return [
    { label: 'Estimated wire diameter', value: wireDiameterM * 1000, unit: 'mm' },
    { label: 'Estimated mean coil diameter', value: meanDiameterM * 1000, unit: 'mm' },
    { label: 'Estimated outside diameter', value: (meanDiameterM + wireDiameterM) * 1000, unit: 'mm' },
  ];
}

function SpringDesignCalculator({ projectId }) {
  const calculator = useEngineeringCalculator(fields, calculate);

  return (
    <CalculatorPanel
      title="Spring Design Calculator"
      description="Estimate wire and coil diameters for a helical compression spring under axial load."
      formula="Kw = (4C − 1)/(4C − 4) + 0.615/C;  dmin = √(8KwFCn / (π × τstrength));  D = Cd"
      assumptions="Preliminary round-wire sizing at the supplied maximum load, using the Wahl stress correction and a spring index C between 4 and 12. Excludes spring rate, deflection, active coils, solid height, buckling, end conditions, fatigue, set, manufacturing tolerances, and detailed material selection. Not a certified design; qualified engineering verification is required before manufacture or use."
      fields={fields}
      calculator={calculator}
      projectId={projectId}
    />
  );
}

export default SpringDesignCalculator;
