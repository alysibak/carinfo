import type { ReactNode } from 'react';
import type { VehicleKindSlug } from '@carinfo/shared/vehicle-kinds';
import type { VehicleModelPage, VehicleRecall } from '../types/vehicle.types';
import { KIND_COPY, yearSpan } from '../utils/vehicleKinds';
import {
  complaintsFor,
  recalledParts,
  recalledSizes,
  worstComplaintYear,
} from '../utils/vehicleRecords';
import { complaintPart, recallDate, recallHeadline } from '../utils/recalls';
import { fmtNumber } from '../i18n/format';
import { t, tp } from '../i18n';

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9.5rem_1fr] sm:grid-cols-[11rem_1fr] gap-3 py-2.5 border-b border-zinc-900">
      <dt className="text-[13px] text-zinc-500">{label}</dt>
      <dd className="text-sm text-zinc-200 min-w-0">{children}</dd>
    </div>
  );
}

/**
 * What the records say of a model, or of one of its years, in a few lines:
 * what it is, the years and codes on file, how often and where it has been
 * recalled, what owners complain of, and the newest recall.
 */
export default function VehicleGlance({
  page,
  kind,
  year,
  recalls,
}: {
  page: VehicleModelPage;
  kind: VehicleKindSlug;
  year: number | null;
  /** The recalls shown: the year's, or every one. */
  recalls: VehicleRecall[];
}) {
  const copy = KIND_COPY[kind];
  const complaints =
    kind === 'car-seats' || kind === 'tires' ? undefined : complaintsFor(page, year);
  const parts = recalledParts(recalls);
  const sizes = kind === 'tires' ? recalledSizes(recalls) : [];
  const worst = year == null ? worstComplaintYear(page) : null;
  const biggest = recalls.reduce<VehicleRecall | null>(
    (most, r) => ((r.units ?? 0) > (most?.units ?? 0) ? r : most),
    null,
  );
  const latest = recalls[0];
  const latestLine = latest ? recallHeadline(latest.summary) : null;

  return (
    <section aria-labelledby="vehicle-glance" className="mt-8 max-w-3xl">
      <h2 id="vehicle-glance" className="eyebrow mb-1">
        {t('At a glance')}
      </h2>
      <dl className="border-t border-zinc-900">
        <Fact label={t('What it is')}>
          {t(copy.one)} · {page.make.name}
        </Fact>
        <Fact label={copy.made ? t('Made, on file') : t('Model years on file')}>
          <span className="tabular-nums">{yearSpan(page.first, page.last)}</span>
          {year != null && (
            <span className="text-zinc-500">
              {' · '}
              {t('showing {year}', { year })}
            </span>
          )}
        </Fact>
        {page.aka && page.aka.length > 0 && (
          <Fact label={t('Maker’s codes')}>{page.aka.join(', ')}</Fact>
        )}
        <Fact label={t('Recalls in Canada')}>
          <span className={recalls.length ? 'text-amber-300 font-semibold' : ''}>
            {recalls.length
              ? tp(recalls.length, '{count} recall', '{count} recalls')
              : t('None on file')}
          </span>
          {biggest?.units ? (
            <span className="text-zinc-500 tabular-nums">
              {' · '}
              {t('the largest took in {count} in Canada', { count: fmtNumber(biggest.units) })}
            </span>
          ) : null}
        </Fact>
        {parts.length > 0 && (
          <Fact label={t('Recalled most for')}>
            {parts.map(([part, n]) => `${complaintPart(part)} (${n})`).join(', ')}
          </Fact>
        )}
        {sizes.length > 0 && <Fact label={t('Sizes recalled')}>{sizes.join(', ')}</Fact>}
        {latest && (
          <Fact label={t('Newest recall')}>
            <span className="tabular-nums text-zinc-400">{recallDate(latest.date)}</span>
            {latestLine ? `: ${latestLine}` : ''}
          </Fact>
        )}
        {complaints && complaints.complaints > 0 && (
          <Fact label={t('Owner complaints (U.S.)')}>
            <span className="tabular-nums">
              {[
                tp(complaints.complaints, '{count} complaint', '{count} complaints', {
                  count: fmtNumber(complaints.complaints),
                }),
                complaints.crashes
                  ? tp(complaints.crashes, '{count} crash', '{count} crashes')
                  : null,
                complaints.fires ? tp(complaints.fires, '{count} fire', '{count} fires') : null,
                complaints.injuries
                  ? tp(complaints.injuries, '{count} injury', '{count} injuries')
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {complaints.parts.length > 0 && (
              <span className="block text-[13px] text-zinc-400 mt-0.5">
                {t('Most about {parts}', {
                  parts: complaints.parts
                    .slice(0, 3)
                    .map(([part]) => complaintPart(part).toLowerCase())
                    .join(', '),
                })}
              </span>
            )}
          </Fact>
        )}
        {worst && (
          <Fact label={t('Most complaints')}>
            <span className="tabular-nums">
              {tp(
                worst.complaints,
                'the {year} model, {count} complaint',
                'the {year} model, {count} complaints',
                {
                  year: worst.year,
                  count: fmtNumber(worst.complaints),
                },
              )}
            </span>
          </Fact>
        )}
      </dl>
    </section>
  );
}
