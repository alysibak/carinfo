/**
 * The problems owners report, in a buyer's words, each the NHTSA component
 * names it gathers: "Transmission and drivetrain" is NHTSA's POWER TRAIN.
 * The slug is the page's address: /problems/transmission. Shared by the
 * server's ranking and the site's pages, so both name them alike.
 */

export interface ProblemArea {
  slug: string;
  /** In English; the site translates it. */
  label: string;
  /** NHTSA's component names, as its complaint records write them. */
  parts: string[];
}

export const PROBLEM_AREAS: ProblemArea[] = [
  { slug: 'transmission', label: 'Transmission and drivetrain', parts: ['POWER TRAIN'] },
  { slug: 'engine', label: 'Engine', parts: ['ENGINE', 'ENGINE AND ENGINE COOLING'] },
  { slug: 'electrical', label: 'Electrical system', parts: ['ELECTRICAL SYSTEM'] },
  {
    slug: 'fuel-system',
    label: 'Fuel system',
    parts: [
      'FUEL/PROPULSION SYSTEM',
      'FUEL SYSTEM, GASOLINE',
      'FUEL SYSTEM, DIESEL',
      'FUEL SYSTEM, OTHER',
    ],
  },
  { slug: 'air-bags', label: 'Air bags', parts: ['AIR BAGS'] },
  {
    slug: 'brakes',
    label: 'Brakes',
    parts: [
      'SERVICE BRAKES',
      'SERVICE BRAKES, HYDRAULIC',
      'SERVICE BRAKES, ELECTRIC',
      'PARKING BRAKE',
    ],
  },
  { slug: 'steering', label: 'Steering', parts: ['STEERING'] },
  { slug: 'suspension', label: 'Suspension', parts: ['SUSPENSION'] },
  { slug: 'body', label: 'Body and frame', parts: ['STRUCTURE', 'LATCHES/LOCKS/LINKAGES'] },
  { slug: 'speed-control', label: 'Speed control', parts: ['VEHICLE SPEED CONTROL'] },
  {
    slug: 'driver-assistance',
    label: 'Driver assistance',
    parts: ['FORWARD COLLISION AVOIDANCE', 'LANE DEPARTURE', 'BACK OVER PREVENTION'],
  },
  { slug: 'lights', label: 'Lights', parts: ['EXTERIOR LIGHTING'] },
  { slug: 'visibility', label: 'Windshield and wipers', parts: ['VISIBILITY', 'VISIBILITY/WIPER'] },
  { slug: 'tires-wheels', label: 'Tires and wheels', parts: ['TIRES', 'WHEELS'] },
  { slug: 'seats-belts', label: 'Seats and seat belts', parts: ['SEATS', 'SEAT BELTS'] },
];

const BY_PART = new Map(
  PROBLEM_AREAS.flatMap((area) => area.parts.map((part) => [part, area] as const)),
);

export function problemArea(slug: string): ProblemArea | undefined {
  return PROBLEM_AREAS.find((area) => area.slug === slug);
}

/** The area an NHTSA component name falls under, if any: "POWER TRAIN" → transmission. */
export function areaOfPart(part: string): ProblemArea | undefined {
  return BY_PART.get(part.toUpperCase());
}
