import { type Request, type Response } from 'express';
import { decodeVin } from '../services/nhtsa.service.js';
import { catalogCarsForVin } from '../services/vin-match.service.js';
import { vehicleForVin } from '../services/vehicles.service.js';
import { uncache } from '../middleware/cache.js';
import { withoutSerial } from '../utils/logged-path.js';

// VIN charset excludes I, O, Q; allow '*' so NHTSA can decode partial VINs.
const VIN_RE = /^[A-HJ-NPR-Z0-9*]{11,17}$/;

/**
 * Decode a VIN via NHTSA's free vPIC database and return curated specs
 * (engine horsepower included when NHTSA has it), with the versions in the
 * catalog it fits.
 */
export async function decodeVinHandler(req: Request, res: Response) {
  const raw = String(req.params.vin ?? '')
    .trim()
    .toUpperCase();
  if (!raw) {
    return res.status(400).json({ success: false, error: 'A VIN is required.' });
  }
  if (!VIN_RE.test(raw)) {
    return res.status(400).json({
      success: false,
      error:
        'That doesn’t look like a valid VIN. A VIN is 17 characters (letters and numbers, no I, O, or Q).',
    });
  }

  const yearRaw = req.query.year != null ? Number(req.query.year) : undefined;
  // 17-character VINs start in 1981; model years run up to a year ahead of the
  // calendar (a fixed ceiling here would have silently expired).
  const maxModelYear = new Date().getFullYear() + 2;
  const modelYear =
    yearRaw != null && Number.isInteger(yearRaw) && yearRaw >= 1981 && yearRaw <= maxModelYear
      ? yearRaw
      : undefined;

  try {
    const result = await decodeVin(raw, modelYear);
    // The cars here the VIN is, for a link straight to its page (see vin-match.service);
    // or, for a heavy-duty pickup or van, its page among the other vehicles.
    const catalog = catalogCarsForVin(result);
    const other = catalog ? null : vehicleForVin(result);
    res.json({ success: true, data: { ...result, catalog, ...(other ? { other } : {}) } });
  } catch (error) {
    console.error(`VIN decode failed for ${withoutSerial(raw)}:`, error);
    uncache(res);
    res.status(502).json({
      success: false,
      error: 'NHTSA VIN service is unavailable right now. Please try again.',
    });
  }
}
