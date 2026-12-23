import { useState } from 'react';
import type { CarSpecs } from '../types/car.types';
import CarImage from './CarImage';
import CarPhotoButton from './CarPhotoButton';
import PhotoGlow from './PhotoGlow';
import VehiclePlaceholder from './VehiclePlaceholder';
import { PAGE_PHOTO_SIZES } from '../utils/carImages';
import { displayModelLabel } from '../utils/trimLabel';
import { t } from '../i18n';

type FigureCar = Pick<
  CarSpecs,
  'make' | 'model' | 'year' | 'bodyStyle' | 'trim' | 'engine' | 'variant' | 'photo'
>;

/**
 * The car's photo at the head of its page, opening larger, with what it is:
 * a car of this model year, or of another year of the generation, said
 * plainly where Commons has none of this one. Its author and licence below.
 * A photo that will not load (taken off Commons, or blocked where the reader
 * is) leaves the car's outline, with nothing to open, halo or credit: it
 * offered "Larger" and named a photographer over a grey drawing.
 */
export default function CarPhotoFigure({
  car,
  glow = false,
  stage = false,
}: {
  car: FigureCar;
  glow?: boolean;
  /** The head of a page: edge to edge on a phone, its caption kept off the edge. */
  stage?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const other = car.photo?.otherYear;
  const name = `${car.make} ${displayModelLabel(car)}`;
  return (
    <figure className="min-w-0">
      <div className="relative isolate">
        {/* A halo of the photo's own colours around it. */}
        {glow && !failed && (
          <PhotoGlow
            photo={car.photo}
            // The blur on the frame itself, so the halo's edges melt too.
            className="absolute -inset-3 -z-10 opacity-70 blur-2xl saturate-150"
          />
        )}
        <div
          // On a phone's car page, a shorter frame: the name and figures come sooner.
          className={`${stage ? 'aspect-2/1 sm:aspect-3/2 sm:border' : 'aspect-3/2 border'} overflow-hidden ${
            glow ? 'border-white/10 shadow-[0_50px_100px_-40px_rgb(0_0_0/0.95)]' : 'border-zinc-900'
          }`}
        >
          {failed ? (
            <VehiclePlaceholder car={car} hideCaption />
          ) : (
            <CarPhotoButton car={car} variant="tile" mark={t('Larger')} focusable>
              <CarImage
                car={car}
                eager
                markYear={false}
                sizes={PAGE_PHOTO_SIZES}
                onFail={() => setFailed(true)}
              />
            </CarPhotoButton>
          )}
        </div>
      </div>
      {!failed && (
        <figcaption
          className={`mt-1.5 text-xs text-zinc-400 leading-snug ${stage ? 'px-4 sm:px-0' : ''}`}
        >
          {other ? (
            <>
              <span className="text-amber-200/90">
                {t('A {otherYear} {name}, not a {year}:', {
                  otherYear: other.year,
                  name,
                  year: car.year,
                })}
              </span>{' '}
              {t('no photo of a {year} is on file. The same generation ({from}–{to}).', {
                year: car.year,
                from: other.generation[0],
                to: other.generation[1],
              })}
            </>
          ) : (
            <>{t('A {year} {name}; trim and colour may differ.', { year: car.year, name })}</>
          )}{' '}
          <span className="text-zinc-500">
            {t('Photo: {credit}', { credit: car.photo?.credit ?? '' })}
          </span>
        </figcaption>
      )}
    </figure>
  );
}
