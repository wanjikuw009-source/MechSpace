import CalculatorPanel from './CalculatorBase';
import useEngineeringCalculator from './useEngineeringCalculator';

const fields = [
  { name: 'volume', label: 'Fluid volume', unit: 'm³', min: 0, placeholder: 'e.g. 0.5' },
  { name: 'time', label: 'Elapsed time', unit: 's', min: 0, exclusiveMin: true, placeholder: 'e.g. 20' },
];

function calculate({ volume, time }) {
  const flowRate = volume / time;
  return [
    { label: 'Volumetric flow rate', value: flowRate, unit: 'm³/s' },
    { label: 'Volumetric flow rate', value: flowRate * 1000, unit: 'L/s' },
  ];
}

function FlowRateCalculator({ projectId }) {
  const calculator = useEngineeringCalculator(fields, calculate);

  return (
    <CalculatorPanel
      title="Flow Rate Calculator"
      description="Calculate average volumetric flow rate from volume and elapsed time."
      formula="Q = V / t"
      assumptions="Assumes the measured volume passes the section during the stated interval. This is an average volumetric rate; it does not account for transient flow or compressibility."
      fields={fields}
      calculator={calculator}
      projectId={projectId}
    />
  );
}

export default FlowRateCalculator;
