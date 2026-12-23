/** "1HGCM82633A004352" → "1HGCM82633A…": the kind of car, without the serial number of one. */
export function withoutSerial(vin: string): string {
  return vin.length > 11 ? `${vin.slice(0, 11)}…` : vin;
}

/**
 * A request's address as the logs keep it. A VIN loses the serial number that
 * makes it one person's car. A sign-in address keeps only its first word
 * ("/api/auth/reset-password"): what follows is the secret half of a link in
 * an email, or a provider's one-time code. So does an unsubscribe link. A
 * search keeps its words, which say why it was slow.
 */
export function loggedPath(url: string): string {
  const auth = /^\/api\/auth\/[^/?]*/i.exec(url);
  if (auth) return auth[0];
  return url
    .replace(
      /^(\/api\/vin\/)([^/?]+)/i,
      (_match, base: string, vin: string) => base + withoutSerial(vin),
    )
    .replace(/([?&]token=)[^&]+/gi, '$1…');
}
