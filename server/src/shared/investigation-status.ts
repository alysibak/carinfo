/**
 * Whether one of NHTSA's investigations is open now. NHTSA's file leaves
 * some without a closing date for decades: a 1999 query into an Explorer's
 * lift gate still reads open. One opened more than this long ago is not
 * counted as open; the Takata inflator investigations, opened in 2015 and
 * 2021, still are. Shared by the server's lists and the site's car pages, so
 * every page counts alike.
 */
export const STILL_OPEN_YEARS = 15;

export function stillOpen(
  record: { opened: string; closed?: string },
  now: Date = new Date(),
): boolean {
  return !record.closed && Number(record.opened.slice(0, 4)) > now.getFullYear() - STILL_OPEN_YEARS;
}
