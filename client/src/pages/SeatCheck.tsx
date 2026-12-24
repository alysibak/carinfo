import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { getVehicleKind, getVehicleMake, getVehicleModel, searchVehicles } from '../services/api';
import type { VehicleModelPage } from '@carinfo/types/vehicle.types';
import RecallNotice from '../components/RecallNotice';
import { usePageMeta } from '../utils/pageMeta';
import { readPictureText, type ReaderStage } from '../utils/pictureText';
import {
  expired,
  readSeatLabel,
  seatModelFrom,
  type SeatDate,
  type SeatLabel,
} from '../utils/seatLabel';
import { t, tp } from '../i18n';
import { fmtDate, fmtNumber } from '../i18n/format';

const KIND = 'car-seats';

type Maker = { name: string; slug: string };

type Answer =
  | { step: 'looking' }
  | { step: 'found'; model: VehicleModelPage }
  | { step: 'none'; maker?: Maker };

const field =
  'w-full min-h-[44px] bg-zinc-950 border border-zinc-700 focus:border-zinc-300 px-3 text-white focus:outline-hidden rounded-none';
const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400';

/** "May 12, 2021", "May 2021", "2021": as much of a date as the label gave. */
function dateText(date: SeatDate): string {
  if (!date.month) return String(date.year);
  const iso = `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day ?? 1).padStart(2, '0')}`;
  return date.day ? fmtDate(iso) : fmtDate(iso, { month: 'long', year: 'numeric' });
}

/** Whether the seat is past its date, or when it will be; what to look for where the label gave neither. */
function ExpiryLine({ label }: { label: SeatLabel }) {
  if (label.expires) {
    return expired(label.expires) ? (
      <p className="text-[15px] font-semibold text-red-300">
        {t('Expired {date}: a seat past its date should not be used.', {
          date: dateText(label.expires),
        })}
      </p>
    ) : (
      <p className="text-[15px] text-zinc-200">
        {t('Good to use until {date}, by its label.', { date: dateText(label.expires) })}
      </p>
    );
  }
  return (
    <p className="text-sm text-zinc-300">
      {label.made
        ? t(
            'Made {date}. Most seats expire 6 to 10 years after they were made: the label or the manual says when.',
            { date: dateText(label.made) },
          )
        : t(
            'Look on the label for the date it was made: most seats expire 6 to 10 years after it.',
          )}
    </p>
  );
}

/**
 * Car seat check: a photo of the label on a child's car seat, read on the
 * device, then its model's recalls in Canada from Transport Canada's records,
 * which list recalled seats by maker and model number, and whether the seat
 * is past its date. Or the maker and model number typed in.
 */
export default function SeatCheck() {
  usePageMeta(
    t('Car seat check'),
    t(
      'Take a photo of the label on a child’s car seat: CarInfo reads its maker, model number and dates, and checks Transport Canada’s recalls and its expiry.',
    ),
  );
  const ids = useId();
  const [makers, setMakers] = useState<Maker[]>([]);
  const [image, setImage] = useState<string | null>(null);
  const [stage, setStage] = useState<ReaderStage | 'failed' | null>(null);
  const [text, setText] = useState('');
  const [label, setLabel] = useState<SeatLabel | null>(null);
  const [maker, setMaker] = useState('');
  const [number, setNumber] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    getVehicleKind(KIND)
      .then((page) => setMakers(page.makes.map(({ name, slug }) => ({ name, slug }))))
      .catch(() => setMakers([]));
  }, []);

  const read = async (file: File) => {
    setImage(URL.createObjectURL(file));
    setAnswer(null);
    setStage('starting');
    try {
      const words = await readPictureText(file, setStage);
      const seen = readSeatLabel(
        words,
        makers.map((entry) => entry.name),
      );
      setStage(null);
      setText(words);
      setLabel(seen);
      setMaker(seen.make ?? '');
      setNumber(seen.numbers[0] ?? '');
      await lookUp(seen.make ?? '', seen.numbers, words);
    } catch {
      setStage('failed');
    }
  };

  /** The model the maker and numbers name, by the maker's models or, without a maker, by search. */
  const lookUp = async (makeName: string, numbers: string[], words: string) => {
    setAnswer({ step: 'looking' });
    try {
      const known = makers.find((entry) => entry.name === makeName);
      let path: string | undefined;
      if (known) {
        const page = await getVehicleMake(KIND, known.slug);
        path = seatModelFrom({ numbers }, words, page.models)?.path;
      } else {
        for (const candidate of numbers.slice(0, 4)) {
          const hits = await searchVehicles(candidate, { kind: KIND, limit: 3 });
          path = hits.find((hit) => hit.type === 'model' && hit.exact)?.path;
          if (path) break;
        }
      }
      if (!path) {
        setAnswer({ step: 'none', ...(known ? { maker: known } : {}) });
        return;
      }
      const [, , makeSlug, modelSlug] = path.split('/');
      setAnswer({ step: 'found', model: await getVehicleModel(KIND, makeSlug, modelSlug) });
    } catch {
      setAnswer({ step: 'none' });
    }
  };

  const check = () => {
    const numbers = number.trim() ? [number.trim().toUpperCase()] : [];
    const current = label ?? { numbers };
    setLabel({ ...current, numbers, ...(maker ? { make: maker } : {}) });
    void lookUp(maker, numbers, `${maker} ${number}`);
  };

  return (
    <div className="page-wrap section-y">
      <p className="text-xs text-zinc-400 mb-3">{t('Tools')}</p>
      <h1 className="page-title mb-3">{t('Car seat check')}</h1>
      <p className="text-sm text-zinc-300 leading-relaxed max-w-2xl">
        {t(
          'Take a photo of the label on your child’s car seat. CarInfo reads its maker, model number and dates, then checks Transport Canada’s recalls for it, and its expiry.',
        )}
      </p>
      <p className="mt-1 text-xs text-zinc-500 max-w-2xl">
        {t(
          'The label is a white sticker on the side, back or bottom of the seat, or under its base. The photo is read on this device and never uploaded.',
        )}
      </p>

      <div className="mt-6 max-w-2xl flex flex-col sm:flex-row gap-3">
        <label className="btn-primary cursor-pointer focus-within:ring-2 focus-within:ring-accent/60">
          {t('Photograph the label')}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void read(file);
            }}
          />
        </label>
        <label className="btn-secondary cursor-pointer focus-within:ring-2 focus-within:ring-accent/60">
          {t('Choose a photo')}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void read(file);
            }}
          />
        </label>
      </div>

      <div className="mt-8 max-w-3xl space-y-6">
        {stage === 'failed' ? (
          <p role="alert" className="text-sm text-amber-300">
            {t('That photo could not be read. Try one closer to the label, or type it below.')}
          </p>
        ) : stage ? (
          <div className="flex gap-4 items-start">
            {image && <img src={image} alt="" className="w-20 border border-zinc-800" />}
            <p role="status" className="text-sm text-zinc-300">
              {stage === 'starting'
                ? t('Getting the reader ready: about 7 MB the first time, kept after.')
                : t('Reading the label…')}
            </p>
          </div>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            check();
          }}
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end"
        >
          <div>
            <label htmlFor={`${ids}-maker`} className="block text-[13px] text-zinc-400 mb-1">
              {t('Maker')}
            </label>
            <select
              id={`${ids}-maker`}
              value={maker}
              onChange={(e) => setMaker(e.target.value)}
              className={field}
            >
              <option value="">{t('Choose a maker')}</option>
              {makers.map((entry) => (
                <option key={entry.slug} value={entry.name}>
                  {entry.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${ids}-number`} className="block text-[13px] text-zinc-400 mb-1">
              {t('Model number or name')}
            </label>
            <input
              id={`${ids}-number`}
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={t('As on the label')}
              className={`${field} font-mono tracking-[0.04em] placeholder:font-sans placeholder:tracking-normal placeholder:text-zinc-500`}
            />
          </div>
          <button
            type="submit"
            disabled={!number.trim()}
            className="h-[44px] px-5 bg-white text-black font-semibold disabled:bg-zinc-800 disabled:text-zinc-500"
          >
            {t('Check')}
          </button>
        </form>

        {label && text && (
          <p className="text-xs text-zinc-500">
            {t('Read from the photo: correct the maker or the number if they were read wrong.')}
          </p>
        )}

        {answer?.step === 'looking' && (
          <div aria-hidden className="h-32 border-y border-zinc-800 animate-pulse" />
        )}

        {answer?.step === 'found' && (
          <section
            aria-labelledby="seat-answer"
            className={`border-l-4 px-5 py-6 ${
              answer.model.recalls.length
                ? 'border-amber-400/60 bg-amber-500/[0.07]'
                : 'border-accent/60 bg-accent/[0.07]'
            }`}
          >
            <p className="text-xs text-zinc-300">
              {answer.model.make.name} {answer.model.name}
            </p>
            <h2
              id="seat-answer"
              className={`mt-1 text-2xl sm:text-3xl font-bold ${
                answer.model.recalls.length ? 'text-amber-200' : 'text-accent'
              }`}
            >
              {answer.model.recalls.length
                ? tp(
                    answer.model.recalls.length,
                    '{count} recall on file for this seat',
                    '{count} recalls on file for this seat',
                    { count: answer.model.recalls.length },
                  )
                : t('No recalls on file for this seat')}
            </h2>
            {answer.model.recalls.length > 0 && (
              <>
                <p className="mt-2 text-sm text-zinc-200 leading-relaxed max-w-2xl">
                  {label?.made
                    ? t(
                        'A recall covers seats made between certain dates: yours was made {date}. Each notice below says which; the maker can tell you from its model number and date.',
                        { date: dateText(label.made) },
                      )
                    : t(
                        'A recall covers seats made between certain dates: each notice below says which. The maker can tell you from its model number and date of manufacture.',
                      )}
                </p>
                <ul className="mt-3 max-w-2xl">
                  {answer.model.recalls.map((recall) => (
                    <li key={recall.number} className="py-3 border-t border-white/10">
                      <div className="space-y-2 text-sm text-zinc-200 leading-relaxed">
                        <RecallNotice recall={recall} />
                      </div>
                      <p className="mt-1 text-xs tabular-nums text-zinc-500">
                        {t('Recall {number}', { number: recall.number })} · {fmtDate(recall.date)}
                        {recall.units != null &&
                          ` · ${tp(
                            recall.units,
                            '{count} seat in Canada',
                            '{count} seats in Canada',
                            {
                              count: fmtNumber(recall.units),
                            },
                          )}`}
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="mt-4">{label && <ExpiryLine label={label} />}</div>
            <p className="mt-4 text-sm">
              <Link to={answer.model.path} className={linkClass}>
                {t('This seat’s page')}
              </Link>
            </p>
          </section>
        )}

        {answer?.step === 'none' && (
          <section
            aria-labelledby="seat-answer"
            className="border-l-4 border-accent/60 bg-accent/[0.07] px-5 py-6"
          >
            <h2 id="seat-answer" className="text-2xl sm:text-3xl font-bold text-accent">
              {t('No recall on file for this model')}
            </h2>
            <p className="mt-2 text-sm text-zinc-200 leading-relaxed max-w-2xl">
              {answer.maker
                ? t(
                    'None of {maker}’s recalls in Canada names it. Check the number against the label, and register the seat with {maker} to hear of any recall.',
                    { maker: answer.maker.name },
                  )
                : t(
                    'No recall in Canada names it. Check the number against the label, and register the seat with its maker to hear of any recall.',
                  )}
            </p>
            {label && (
              <div className="mt-4">
                <ExpiryLine label={label} />
              </div>
            )}
            {answer.maker && (
              <p className="mt-4 text-sm">
                <Link to={`/car-seats/${answer.maker.slug}`} className={linkClass}>
                  {t('Every {maker} seat recalled in Canada', { maker: answer.maker.name })}
                </Link>
              </p>
            )}
          </section>
        )}
      </div>

      <p className="mt-10 text-xs text-zinc-500 leading-relaxed max-w-2xl">
        {t(
          'From Transport Canada’s recall records, which list recalled seats by maker and model. Transport Canada advises replacing a seat that was in a collision, even with no damage to see.',
        )}{' '}
        <Link to="/car-seats" className={linkClass}>
          {t('Every car seat recall')}
        </Link>
      </p>
    </div>
  );
}
