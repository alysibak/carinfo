import type { CarSpecs } from '../types/car.types';
import { bodyStyleLabel } from './bodyStyleLabel';
import { formatEngineDetailForCard } from './dataValue';
import { formatCarFuelLabel } from './fuelDisplay';
import { displayConfigSubtitle, formatTransmissionLabel } from './trimLabel';

/**
 * The line under a car card's name: "SUV · 2.5L 4-cylinder · XLE · AWD · Hybrid".
 *
 * A manual or a CVT is worth a word; "8-Speed Automatic" on every card was
 * not, unless the year's automatics differ (withGearbox). The configuration
 * falls back to the gearbox where EPA names no trim.
 */
export function cardSubtitle(
  car: CarSpecs,
  { withEngine = false, withGearbox = false }: { withEngine?: boolean; withGearbox?: boolean } = {},
): string {
  const shiftsItself =
    !!car.transmission?.type && !['manual', 'cvt'].includes(car.transmission.type);
  const automatic = shiftsItself ? formatTransmissionLabel(car.transmission) : null;
  const config =
    displayConfigSubtitle(car)
      ?.split(' · ')
      .filter((part) => part !== automatic)
      .join(' · ') || null;
  const transmission = shiftsItself
    ? null
    : car.transmission?.type
      ? formatTransmissionLabel(car.transmission)
      : null;
  const engine =
    withEngine && car.engine.displacement && !['electric', 'hydrogen'].includes(car.engine.fuelType)
      ? formatEngineDetailForCard(car.engine)
      : null;
  return [
    car.bodyStyle ? bodyStyleLabel(car.bodyStyle) : null,
    engine,
    config ?? transmission,
    withGearbox ? automatic : null,
    car.driveType,
    car.engine.fuelType && car.engine.fuelType !== 'gasoline' ? formatCarFuelLabel(car) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
