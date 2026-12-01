import { Link } from 'react-router-dom';
import { msg, t } from '../i18n';

/** Every kind of vehicle the site covers, each a tap from the front page, Browse and the menu. */
export const VEHICLE_TYPES: Array<{ to: string; label: string; note: string }> = [
  { to: '/browse#cars', label: msg('Cars & SUVs'), note: msg('Since 1995, every make') },
  { to: '/motorcycles', label: msg('Motorcycles'), note: msg('Street, touring, dirt') },
  { to: '/motorhomes', label: msg('RVs & motorhomes'), note: msg('Class A, B and C') },
  { to: '/trailers', label: msg('Trailers'), note: msg('Travel, fifth wheel, cargo') },
  { to: '/off-road', label: msg('ATVs & side-by-sides'), note: msg('Quads, UTVs, dirt bikes') },
  { to: '/snowmobiles', label: msg('Snowmobiles'), note: msg('Trail and mountain') },
  { to: '/heavy-duty', label: msg('Heavy-duty pickups'), note: msg('F-250 and up, big vans') },
  { to: '/commercial-trucks', label: msg('Work trucks'), note: msg('Medium and heavy trucks') },
  { to: '/car-seats', label: msg('Car seats'), note: msg('Infant, convertible, booster') },
  { to: '/vehicles', label: msg('Everything else'), note: msg('Tires, scooters, buses…') },
];

const TILE =
  'group flex flex-col justify-between h-full min-h-[76px] p-3.5 border border-zinc-800 bg-zinc-950/70 hover:border-zinc-600 hover:bg-zinc-900 transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/60';

/**
 * The kinds of vehicle as tiles: two across on a phone, five on a wide
 * screen. `carsTo` sends the first to where cars are browsed on that page.
 */
export default function VehicleTypeGrid({
  carsTo,
  className = '',
  onNavigate,
}: {
  carsTo?: string;
  className?: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 ${className}`}>
      {VEHICLE_TYPES.map((type, i) => {
        const to = i === 0 && carsTo ? carsTo : type.to;
        const body = (
          <>
            <span className="text-[15px] font-semibold text-white leading-tight">
              {t(type.label)}
            </span>
            <span className="mt-1 text-xs text-zinc-500 group-hover:text-zinc-400 leading-snug">
              {t(type.note)}
            </span>
          </>
        );
        return (
          <li key={type.to} className="min-w-0">
            {/* A section of this page is a plain anchor: the browser scrolls to it. */}
            {to.startsWith('#') ? (
              <a href={to} onClick={onNavigate} className={TILE}>
                {body}
              </a>
            ) : (
              <Link to={to} onClick={onNavigate} className={TILE}>
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
