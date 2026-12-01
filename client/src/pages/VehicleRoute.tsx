import { lazy } from 'react';
import { useParams } from 'react-router-dom';
import { isVehicleKind } from '@carinfo/shared/vehicle-kinds';

const VehicleKind = lazy(() => import('./VehicleKind'));
const VehicleMake = lazy(() => import('./VehicleMake'));
const VehicleModel = lazy(() => import('./VehicleModel'));
const NotFound = lazy(() => import('./NotFound'));

/**
 * The pages past the cars, each kind at its own address (/motorcycles,
 * /motorcycles/harley-davidson, …/street-glide, …/street-glide/2014). The
 * kinds are known here rather than in the app's first download: any other
 * first word is a page not found.
 */
export default function VehicleRoute() {
  const { kind = '', make, model } = useParams<{ kind: string; make?: string; model?: string }>();
  if (!isVehicleKind(kind)) return <NotFound />;
  if (model) return <VehicleModel kind={kind} />;
  if (make) return <VehicleMake kind={kind} />;
  return <VehicleKind kind={kind} />;
}
