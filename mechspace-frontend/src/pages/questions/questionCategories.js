export const questionCategories = [
  ['mechanical_design', 'Mechanical Design'],
  ['thermodynamics', 'Thermodynamics'],
  ['fluid_mechanics', 'Fluid Mechanics'],
  ['engineering_materials', 'Engineering Materials'],
  ['manufacturing', 'Manufacturing'],
  ['machine_design', 'Machine Design'],
  ['mechanical_vibrations', 'Mechanical Vibrations'],
  ['cad_simulation', 'CAD & Simulation'],
  ['general_engineering', 'General Engineering'],
];

export function formatQuestionDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
