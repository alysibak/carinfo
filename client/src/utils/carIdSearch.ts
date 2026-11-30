/**
 * What to search for when a car's address finds nothing (renamed, or typed
 * from memory): its make, model and year, as the address begins.
 * "honda-civic-4dr-2024-civic-automatic-…" gives "honda civic 2024".
 */
export function searchFromCarId(id: string): string {
  const words = id
    .toLowerCase()
    .split(/[-_\s]+/)
    .filter(Boolean);
  const year = words.findIndex((word) => /^(19|20)\d{2}$/.test(word));
  return (year > 0 ? words.slice(0, year + 1) : words.slice(0, 3))
    .filter((word) => !/^(\d?dr|\dwd|awd|fwd|rwd|4x4|4x2)$/.test(word))
    .join(' ');
}
