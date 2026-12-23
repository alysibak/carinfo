import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import * as api from '../services/api';
import type { CarRecordsSummary, CarSpecs } from '../types/car.types';
import { useGarageStore } from '../stores/garageStore';
import ToolPageHeader from '../components/ToolPageHeader';
import { ErrorState, LoadingScreen, StatusToast } from '../components/ui';
import CarCard from '../components/CarCard';
import CarRecordsNote from '../components/CarRecordsNote';
import { MAX_COMPARE as MAX_COMPARED, MAX_SHARED_CARS, parseCompareIds } from '../utils/compareIds';
import { differentiateCars } from '../utils/differentiateCars';
import { displayVehicleTitle } from '../utils/trimLabel';
import { t, tp } from '../i18n';
import { usePageMeta } from '../utils/pageMeta';

export default function SharedGarage() {
  usePageMeta(t('Cars shared with you'));
  const [searchParams] = useSearchParams();
  const [cars, setCars] = useState<CarSpecs[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const mergeIntoGarage = useGarageStore((s) => s.mergeMany);
  const [recordsById, setRecordsById] = useState<Record<string, CarRecordsSummary>>({});

  useEffect(() => {
    const ids = parseCompareIds(searchParams.get('cars'), MAX_SHARED_CARS);

    if (ids.length === 0) {
      setError(t('This shared garage link is empty or invalid.'));
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        // The records answer five cars at a time; a garage holds more. A
        // garage of six or more came to its visitor as "Unable to load".
        const batches: string[][] = [];
        for (let i = 0; i < ids.length; i += MAX_COMPARED) {
          batches.push(ids.slice(i, i + MAX_COMPARED));
        }
        const results = (await Promise.all(batches.map((batch) => api.compareCars(batch)))).flat();
        if (!results || results.length === 0) {
          setError(t('None of the cars in this shared garage are on file.'));
          setCars([]);
        } else {
          setCars(results);
        }
      } catch (e) {
        console.error('Failed to load shared garage cars:', e);
        setError(t('Unable to load this shared garage right now.'));
        setCars([]);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const ids = cars.map((car) => car.id);
    if (ids.length === 0) {
      setRecordsById({});
      return;
    }
    Promise.all(
      ids.map(async (id) => {
        try {
          return [id, await api.getCarRecords(id)] as const;
        } catch {
          return [id, null] as const;
        }
      }),
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, CarRecordsSummary> = {};
      for (const [id, records] of entries) {
        if (records) next[id] = records;
      }
      setRecordsById(next);
    });
    return () => {
      active = false;
    };
  }, [cars]);

  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const saveAllToLocalGarage = () => {
    if (cars.length === 0) {
      setSaveMessage(t('There are no cars to save from this shared garage.'));
      return;
    }
    try {
      mergeIntoGarage(cars);
      navigate('/garage');
    } catch (e) {
      console.error('Failed to save shared garage to local store:', e);
      setSaveMessage(t('Could not save these cars to your garage.'));
    }
  };

  useEffect(() => {
    if (!saveMessage) return;
    const timer = setTimeout(() => setSaveMessage(null), 2800);
    return () => clearTimeout(timer);
  }, [saveMessage]);

  const shortlistDiff = useMemo(() => differentiateCars(cars), [cars]);
  const recallAlerts = useMemo(() => {
    return cars
      .map((car) => {
        const recalls = recordsById[car.id]?.recalls;
        if (!recalls) return null;
        return { car, recalls };
      })
      .filter((row): row is { car: CarSpecs; recalls: number } => row != null);
  }, [cars, recordsById]);

  if (loading) {
    return <LoadingScreen label={t('Loading shared garage')} />;
  }

  if (error) {
    return (
      <ErrorState
        title={t('Shared garage unavailable')}
        message={error}
        backTo="/search"
        backLabel={t('Search cars')}
      />
    );
  }

  const compareIds = cars.slice(0, MAX_COMPARED).map((car) => car.id);

  return (
    <div className="min-h-screen bg-black text-white">
      <StatusToast message={saveMessage} />
      <ToolPageHeader
        wide
        backTo="/"
        backLabel={t('Home')}
        title={t('Cars shared with you')}
        subtitle={tp(
          cars.length,
          '{count} car from someone’s CarInfo garage',
          '{count} cars from someone’s CarInfo garage',
        )}
      />

      <div className="pt-8 pb-16 page-wrap-wide">
        {cars.length === 0 ? (
          <div className="max-w-xl py-16">
            <h2 className="text-2xl font-bold tracking-tight mb-2">
              {t('No cars in this garage')}
            </h2>
            <p className="text-[15px] text-zinc-400 mb-6">
              {t('This shared garage link holds no cars.')}
            </p>
            <Link to="/search" className="btn-primary">
              {t('Search cars')}
            </Link>
          </div>
        ) : (
          <>
            {recallAlerts.length > 0 && (
              <div className="mb-6 border border-amber-900/60 bg-zinc-950 px-4 py-3">
                <p className="text-sm text-amber-100/90 font-medium mb-1">
                  {recallAlerts.length === 1
                    ? t('One shared car has recalls in Canada')
                    : t('{count} shared cars have recalls in Canada', {
                        count: recallAlerts.length,
                      })}
                </p>
                <ul className="space-y-1">
                  {recallAlerts.map(({ car, recalls }) => (
                    <li key={car.id} className="text-xs text-zinc-400">
                      <Link
                        to={`/car/${encodeURIComponent(car.id)}#recalls`}
                        className="underline underline-offset-4 decoration-zinc-700 hover:text-white hover:decoration-zinc-400"
                      >
                        {displayVehicleTitle(car)}
                      </Link>
                      {`: ${tp(recalls, '{count} recall — check yours by VIN', '{count} recalls — check yours by VIN')}`}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {shortlistDiff.axes.length > 0 && (
              <div className="mb-6 pb-5 border-b border-zinc-800">
                <p className="text-xs text-zinc-500 mb-2">{t('How these cars differ')}</p>
                <ul className="space-y-2">
                  {shortlistDiff.axes.map((axis) => (
                    <li key={axis} className="text-base text-zinc-200 leading-snug">
                      {axis}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 mb-8">
              {cars.length > 1 && (
                <Link to={`/compare?cars=${compareIds.join(',')}`} className="btn-primary">
                  {cars.length > MAX_COMPARED
                    ? t('Compare the first {n}', { n: MAX_COMPARED })
                    : t('Compare them side by side')}
                </Link>
              )}
              <button type="button" onClick={saveAllToLocalGarage} className="btn-secondary">
                {t('Save all to my garage')}
              </button>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {cars.map((car) => (
                <li key={car.id}>
                  <CarCard
                    car={car}
                    notes={
                      <div className="space-y-1">
                        {shortlistDiff.byCarId[car.id]?.edge && (
                          <p className="text-sm text-zinc-100 font-medium leading-snug">
                            {shortlistDiff.byCarId[car.id].edge}
                          </p>
                        )}
                        <CarRecordsNote carId={car.id} />
                      </div>
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
