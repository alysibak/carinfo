import { plainPartName } from '@carinfo/shared/part-names';
import { fmtDate } from '../i18n/format';
import { locale, t } from '../i18n';
import { unbroken } from '../i18n/store';

/** A recall as the API gives it: its notice in English, and in French where the page asked. */
export interface Noticed {
  summary: string;
  french?: string;
}

/** Transport Canada's notice in the page's language: it writes each in both. */
export function noticeText(recall: Noticed): string {
  return locale() === 'fr' && recall.french ? unbroken(recall.french) : recall.summary;
}

/**
 * A Transport Canada recall notice in its parts. Notices since about 2017 are
 * written "Issue: … Safety Risk: … Corrective Actions: …" ("Problème : …
 * Risques pour la sécurité : … Mesures correctives : …"); older ones are one
 * paragraph ending "Correction: …".
 */
export interface RecallNotice {
  issue: string;
  risk?: string;
  remedy?: string;
}

/** What the parts are headed in either language: the issue, the risk, then the remedy. */
const HEADED =
  '(?:(Issue|Problème)' +
  '|(Safety [Rr]isk|Risques?(?: (?:pour la|de|en matière de) (?:sécurité|santé))?|Mesure de sécurité)' +
  '|Corrective [Aa]ctions?|Mesures? correct(?:ives?|rice)|Action corrective' +
  '|[Cc]orrection|CORRECTION|Correctif|Coorection|Corection)';
/**
 * A heading in a notice, by its colon: "… may corrode. Correction: …", "… en
 * marche.Correction : …". Some French ones have none, alone on their line.
 */
const HEADING = new RegExp(
  `(?:^"?|\\s|(?<=[.!?"”»)]))\\s*${HEADED}\\s*:\\s*|(?:^|\\n)\\s*${HEADED}\\s*\\n\\s*`,
  'g',
);

export function recallNotice(recall: Noticed): RecallNotice {
  const text = noticeText(recall).replace(/\r/g, '').trim();
  const parts: Record<string, string> = {};
  const matches = [...text.matchAll(HEADING)];
  if (!matches.length) return { issue: tidy(text) };
  const lead = text.slice(0, matches[0].index).trim();
  matches.forEach((match, i) => {
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const body = tidy(text.slice(match.index! + match[0].length, end));
    const key = match[1] || match[3] ? 'issue' : match[2] || match[4] ? 'risk' : 'remedy';
    if (body) parts[key] = parts[key] ? `${parts[key]} ${body}` : body;
  });
  return {
    issue: [lead, parts.issue].filter(Boolean).map(tidy).join(' ') || tidy(text),
    ...(parts.risk ? { risk: parts.risk } : {}),
    ...(parts.remedy ? { remedy: parts.remedy } : {}),
  };
}

/**
 * A recall in a line, from its notice's first sentence: "The high-pressure
 * fuel pump may not have been manufactured properly." Transport Canada's
 * system ("Fuel system", "Other") says where the fault is, not what it is.
 * None for a notice written in capitals, which a line of would shout.
 */
const OPENING =
  /^(?:on|in)\s+(?:certain|some)\s+(?:[a-z-]+\s+){0,4}?(?:vehicles|models|vans|pickups|motorcycles|trikes|scooters|mopeds|trailers|motorhomes|coaches|buses|trucks|tires|seats|boosters|snowmobiles|atvs|utvs|side-by-sides|chassis|campers|units)(?:\s*[,.]\s*|\s+(?=(?:the|a|an)\s))/i;
/** The same in French, which names the kind after the noun: "Sur certains sièges d'auto pour bébés, …". */
const OPENING_FR =
  /^(?:sur|dans)\s+(?:certaine?s?|quelques)\s+(?:véhicules|voitures|automobiles|modèles|camion(?:nette)?s|fourgon(?:nette)?s|motocyclettes|pneus|sièges|remorques|unités)(?:\s+(?:électriques|hybrides|rechargeables|branchables|utilitaires|sport|de tourisme|de voiture|de motocyclette|d[’']auto|d[’']appoint|(?:pour|et) (?:bébés?|enfants?))){0,4}(?:\s*[,.]\s*|\s+(?=(?:(?:le|la|les|un|une|il)\s|l[’'])))/i;
const SENTENCE = /(?<=[.!?])\s+(?=[A-ZÀ-Ý])/;

export function recallHeadline(recall: Noticed, max = 120): string | null {
  const { issue } = recallNotice(recall);
  const letters = issue.replace(/[^A-Za-z]/g, '');
  if (!letters || letters.replace(/[^A-Z]/g, '').length > letters.length * 0.6) return null;
  const [first] = issue.split(SENTENCE);
  // "On certain vehicles, the fuel pump could fail." Some notices have a full
  // stop there, a few nothing ("On certain vehicles the pump"); others name
  // what they are about: "On certain motorcycles,", "On certain travel
  // trailers,", "On certain infant car seats,".
  let line = first.replace(OPENING, '').replace(OPENING_FR, '');
  if (!line) return null;
  line = line[0].toUpperCase() + line.slice(1);
  // The same notice runs about a third longer in French.
  const room = locale() === 'fr' ? Math.round(max * 1.3) : max;
  if (line.length <= room) return line;
  const cut = line.slice(0, room);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '')}…`;
}

/** A notice's issue after its first sentence, the one recallHeadline gives in a line. */
export function recallIssueRest(issue: string): string {
  return issue.split(SENTENCE).slice(1).join(' ');
}

function tidy(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** "Nov 17, 2021", from Transport Canada's "2021-11-17". */
export function recallDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return fmtDate(iso, { year: 'numeric', month: 'short', day: 'numeric' });
}

/**
 * Government part and system names in plain words: NHTSA's "POWER TRAIN" and
 * Transport Canada's "Seats And Restraints" read "Transmission and
 * drivetrain" and "Seats and restraints"; in French, from i18n/fr/parts.ts.
 */
export function complaintPart(name: string): string {
  const plain = plainPartName(name);
  const key = `part:${plain}`;
  const translated = t(key);
  return translated === key ? plain : translated;
}
