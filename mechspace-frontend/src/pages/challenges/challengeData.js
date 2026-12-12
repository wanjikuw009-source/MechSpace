export const challengeCategories = [
  ['mechanical_design', 'Mechanical Design'],
  ['thermodynamics', 'Thermodynamics'],
  ['fluid_mechanics', 'Fluid Mechanics'],
  ['machine_design', 'Machine Design'],
  ['manufacturing', 'Manufacturing'],
  ['engineering_materials', 'Engineering Materials'],
  ['mechanical_vibrations', 'Mechanical Vibrations'],
  ['cad_simulation', 'CAD & Simulation'],
  ['general_engineering', 'General Engineering'],
];

export const challengeDifficulties = [
  ['beginner', 'Beginner'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
];

export const challengeStatusLabels = {
  upcoming: 'Upcoming',
  open: 'Open',
  closed: 'Closed',
};

export function formatChallengeDate(value, includeTime = false) {
  if (!value) {
    return 'Date unavailable';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(date);
}
