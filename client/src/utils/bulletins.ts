import type { BulletinSummary, ServiceBulletin } from '../types/car.types';
import { bulletinPartFamily, bulletinSplit, bulletinText } from '@carinfo/shared/bulletins';

/**
 * A line to scan, in characters: about a line on a computer, two on a phone.
 * Titles ran to 30 words, a paragraph each down the list.
 */
const LINE = 72;

/** The text cut at a word before `LINE`, with an ellipsis. */
function clipLine(text: string): string {
  if (text.length <= LINE) return text;
  const cut = text.slice(0, LINE);
  const space = cut.lastIndexOf(' ');
  return `${(space > LINE / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.–-]+$/, '')}…`;
}

/**
 * A bulletin as read on the page: its title (or first sentence) as the line
 * to scan, the rest a tap away. NHTSA's capitals are put in sentence case,
 * with the car's own names (make, model) spelled as the site spells them.
 */
export function bulletinReading(
  bulletin: Pick<ServiceBulletin, 'summary'>,
  names: string[] = [],
): { headline: string; rest: string } {
  // Split before the spacing is tidied: a wide gap marks where a title ends.
  const split = bulletinSplit(bulletin.summary);
  const headline = bulletinText(split.headline, names);
  const rest = bulletinText(split.rest, names);
  if (headline.length <= LINE) return { headline, rest };
  // Too long to scan: a line of it, the whole a tap away. A title already
  // cut from the text ("Some 2018–2021 model year…") has the whole in the rest.
  const whole = headline.endsWith('…') ? rest : [headline, rest].filter(Boolean).join(' ');
  return { headline: clipLine(whole), rest: whole };
}

export interface BulletinGroups {
  /** Warranty extensions and free repair programs, newest first. */
  programs: ServiceBulletin[];
  /** Whether the parts below are those owners complain about most. */
  fromComplaints: boolean;
  /** The bulletins on each of those parts, with how many the part has in all. */
  byPart: Array<{ part: string; count: number; items: ServiceBulletin[] }>;
  /** The year's other parts with bulletins, most first: named, not listed. */
  otherParts: Array<[string, number]>;
}

/**
 * A year's bulletins as the page lists them: the programs first, then the
 * parts owners complain about most (in their order), each bulletin once,
 * under the first of its parts listed. A system NHTSA has had two names for
 * ("ENGINE", "ENGINE AND ENGINE COOLING") is one part here.
 */
export function bulletinGroups(
  bulletins: BulletinSummary,
  complainedParts: string[] = [],
): BulletinGroups {
  const programs = bulletins.shown.filter((b) => b.kind);
  const rest = bulletins.shown.filter((b) => !b.kind);
  const counts = new Map(bulletins.parts);
  const fromComplaints = complainedParts.some((part) => rest.some((b) => b.parts.includes(part)));
  const order = fromComplaints ? complainedParts : bulletins.parts.map(([part]) => part);
  const placed = new Set<string>();
  const named = new Set<string>();
  const byPart: BulletinGroups['byPart'] = [];
  for (const part of order) {
    const family = bulletinPartFamily(part);
    if (named.has(family)) continue;
    const items = rest.filter((b) => !placed.has(b.id) && b.parts.includes(part));
    if (!items.length) continue;
    named.add(family);
    for (const b of items) placed.add(b.id);
    byPart.push({ part, count: counts.get(part) ?? items.length, items });
  }
  // Most first, so each system keeps the count of its name used most.
  const otherParts = bulletins.parts.filter(([part]) => {
    const family = bulletinPartFamily(part);
    if (named.has(family) || /^UNKNOWN/i.test(part)) return false;
    named.add(family);
    return true;
  });
  return { programs, fromComplaints, byPart, otherParts };
}
