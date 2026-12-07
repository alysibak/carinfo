/** How far the cars had gone when owners complained (components/ComplaintKm.tsx). */
const fr: Record<string, string> = {
  'How far the cars had gone': 'Le kilométrage au compteur',
  'In the {count} complaints that give the distance on the clock.':
    'Selon les {count} plaintes qui indiquent le kilométrage au compteur.',
  'Its cars have not had time to go far yet, so the distances run low.':
    'Ses voitures n’ont pas encore eu le temps de beaucoup rouler : les kilométrages sont donc bas.',
  'Complaints by distance: {bands}.': 'Plaintes selon le kilométrage : {bands}.',
  '{count} from {low} km up': '{count} à partir de {low} km',
  '{count} from {low} to {high} km': '{count} de {low} à {high} km',
  'thousand km': 'milliers de km',
  'Half had gone less than {km} km.': 'La moitié des voitures avaient roulé moins de {km} km.',
  'By part': 'Par pièce',
  'half under {km} km': 'la moitié sous {km} km',
  // The listing check (components/ListingCheck.tsx): the odometer against them.
  '{part}: half of owners’ complaints came under {half} km, which this one has yet to reach.':
    '{part} : la moitié des plaintes des propriétaires sont survenues sous {half} km, un kilométrage que ce véhicule n’a pas encore atteint.',
  '{part}: half of owners’ complaints came under {half} km, which this one is past: ask whether it was repaired.':
    '{part} : la moitié des plaintes des propriétaires sont survenues sous {half} km, un kilométrage que ce véhicule a dépassé : demandez si la réparation a été faite.',
};

export default fr;
