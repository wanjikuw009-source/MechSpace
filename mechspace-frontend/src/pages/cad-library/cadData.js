export const cadCategories = [
  ['mechanical_design', 'Mechanical Design'],
  ['machine_design', 'Machine Design'],
  ['manufacturing', 'Manufacturing'],
  ['engineering_materials', 'Engineering Materials'],
  ['thermodynamics', 'Thermodynamics'],
  ['fluid_mechanics', 'Fluid Mechanics'],
  ['mechanical_vibrations', 'Mechanical Vibrations'],
  ['cad_simulation', 'CAD & Simulation'],
  ['other', 'Other'],
];

export function isMechSpaceDemonstration(model) {
  return model?.owner_username === 'mechspace-demo'
    || model?.title === 'MechSpace Demonstration Spur Gear';
}

export function formatCADDate(value) {
  if (!value) {
    return 'Date unavailable';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
}
