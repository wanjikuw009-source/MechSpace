export const groupCategories = [
  ['mechanical_design', 'Mechanical Design'],
  ['cad_3d_modelling', 'CAD and 3D Modelling'],
  ['manufacturing', 'Manufacturing'],
  ['robotics', 'Robotics'],
  ['thermodynamics', 'Thermodynamics'],
  ['fluid_mechanics', 'Fluid Mechanics'],
  ['engineering_materials', 'Engineering Materials'],
  ['mechanical_vibrations', 'Mechanical Vibrations'],
  ['general_engineering', 'General Engineering'],
];

export const tutorialCategories = [
  ['cad_modelling', 'CAD Modelling'],
  ['mechanical_design', 'Mechanical Design'],
  ['engineering_calculations', 'Engineering Calculations'],
  ['manufacturing', 'Manufacturing Processes'],
  ['robotics', 'Robotics'],
  ['engineering_software', 'Engineering Software'],
  ['other', 'Other Technical Subjects'],
];

export function formatCommunityDate(value) {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
