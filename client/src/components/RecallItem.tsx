import type { ReactNode } from 'react';
import RecordRow from './RecordRow';
import {
  complaintPart,
  recallDate,
  recallHeadline,
  recallIssueRest,
  recallNotice,
} from '../utils/recalls';
import { fmtNumber } from '../i18n/format';
import { t } from '../i18n';

export interface RecallLike {
  number: string;
  date: string;
  system: string;
  kind: 'safety' | 'compliance';
  units?: number;
  summary: string;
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
  const notice = recallNotice(recall.summary);
  const headline = recallHeadline(recall.summary);
  // The line under the title is the notice's first sentence, whole: the
  // notice goes on from there rather than say it twice.
  const issue = headline && !headline.endsWith('…') ? recallIssueRest(notice.issue) : notice.issue;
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
      {issue && <p>{issue}</p>}
      {notice.risk && (
        <p>
          <span className="text-zinc-500">{t('Risk: ')}</span>
          {notice.risk}
        </p>
      )}
      {notice.remedy && (
        <p>
          <span className="text-zinc-500">{t('Remedy: ')}</span>
          {notice.remedy}
        </p>
      )}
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
