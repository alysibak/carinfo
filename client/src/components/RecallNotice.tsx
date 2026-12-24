import { recallIssueRest, recallNotice, type Noticed } from '../utils/recalls';
import { t } from '../i18n';

/** A web or e-mail address among a notice's words. */
const ADDRESS = /((?:https?:\/\/|\bwww\.)[^\s()<>«»"“”]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/gi;

function addressHref(address: string): string {
  if (/^https?:/i.test(address)) return address;
  return address.includes('@') ? `mailto:${address}` : `https://${address}`;
}

/**
 * A notice's words, its addresses links as on Transport Canada's own page:
 * they are where to ask for the repair kit. One wider than a phone breaks.
 */
function NoticeText({ text }: { text: string }) {
  return text.split(ADDRESS).map((part, i) => {
    if (i % 2 === 0) return part;
    // The full stop after an address ends its sentence.
    const address = part.replace(/[.,;:!?]+$/, '');
    return (
      <span key={i}>
        <a
          href={addressHref(address)}
          target="_blank"
          rel="noreferrer"
          className="break-words underline underline-offset-4 decoration-zinc-700 hover:text-white"
        >
          {address}
        </a>
        {part.slice(address.length)}
      </span>
    );
  });
}

/**
 * A recall's notice in its parts: the issue, the risk and the remedy, a
 * paragraph each. Under a line that already says what is wrong (`headline`,
 * whole), the issue goes on from there rather than say it twice.
 */
export default function RecallNotice({
  recall,
  headline = null,
}: {
  recall: Noticed;
  /** The line shown above it: recallHeadline's. */
  headline?: string | null;
}) {
  const notice = recallNotice(recall);
  const issue = headline && !headline.endsWith('…') ? recallIssueRest(notice.issue) : notice.issue;
  return (
    <>
      {issue && (
        <p>
          <NoticeText text={issue} />
        </p>
      )}
      {notice.risk && (
        <p>
          <span className="text-zinc-500">{t('Risk: ')}</span>
          <NoticeText text={notice.risk} />
        </p>
      )}
      {notice.remedy && (
        <p>
          <span className="text-zinc-500">{t('Remedy: ')}</span>
          <NoticeText text={notice.remedy} />
        </p>
      )}
    </>
  );
}
