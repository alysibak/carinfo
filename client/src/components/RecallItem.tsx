import type { ReactNode } from 'react';
import RecallNotice from './RecallNotice';
import RecordRow from './RecordRow';
import { complaintPart, recallDate, recallHeadline, type Noticed } from '../utils/recalls';
import { fmtNumber } from '../i18n/format';
import { t } from '../i18n';

export interface RecallLike extends Noticed {
  number: string;
  date: string;
  system: string;
  kind: 'safety' | 'compliance';
  units?: number;
  /** The maker's own number for it. */
  maker?: string;
}

/**
 * One Transport Canada recall in a list: the part and what is wrong in a line,
 * the date and how many in Canada; the notice (issue, risk, remedy) a tap away.
 * Car pages and the other-vehicle pages list them alike.
 */
export default function RecallItem({
  recall,
  flag,
  extra,
  makerName,
}: {
  recall: RecallLike;
  /** Beside the title: " · Plug-in hybrid only". */
  flag?: ReactNode;
  /** After the date and count: " · 2014–2016 models". */
  extra?: ReactNode;
  /** "Harley-Davidson", for the maker's own number. */
  makerName?: string;
}) {
  const headline = recallHeadline(recall);
  return (
    <RecordRow
      title={complaintPart(recall.system)}
      flag={flag}
      lead={headline}
      meta={
        <>
          {recallDate(recall.date)}
          {recall.units ? t(' · {count} in Canada', { count: fmtNumber(recall.units) }) : ''}
          {extra}
        </>
      }
    >
      <RecallNotice recall={recall} headline={headline} />
      <p className="text-xs text-zinc-500">
        {t('Transport Canada recall {number}', { number: recall.number })}
        {recall.kind === 'compliance' ? t(' · compliance') : ''}
        {recall.maker && makerName
          ? t(' · {maker}’s number {number}', { maker: makerName, number: recall.maker })
          : ''}
      </p>
    </RecordRow>
  );
}
