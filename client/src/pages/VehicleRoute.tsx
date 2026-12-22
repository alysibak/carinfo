import { lazy } from 'react';
import { useParams } from 'react-router-dom';
import { isRetiredVehicleKind, isVehicleKind } from '@carinfo/shared/vehicle-kinds';

const VehicleKind = lazy(() => import('./VehicleKind'));
const VehicleMake = lazy(() => import('./VehicleMake'));
const VehicleModel = lazy(() => import('./VehicleModel'));
const NotFound = lazy(() => import('./NotFound'));
const NoLongerCovered = lazy(() => import('./NoLongerCovered'));

/**
 * The pages past the cars, each kind at its own address (/heavy-duty,
 * /heavy-duty/ford, …/f-250, …/f-250/2019). The kinds are known here rather
 * than in the app's first download: a kind no longer covered says where its
 * recalls are, and any other first word is a page not found.
 */
export default function VehicleRoute() {
  const { kind = '', make, model } = useParams<{ kind: string; make?: string; model?: string }>();
  if (isRetiredVehicleKind(kind)) return <NoLongerCovered />;
  if (!isVehicleKind(kind)) return <NotFound />;
  if (model) return <VehicleModel kind={kind} />;
  if (make) return <VehicleMake kind={kind} />;
  return <VehicleKind kind={kind} />;
}
