/**
 * A stand-in for NHTSA's vPIC API, for the end-to-end tests. Playwright starts
 * it and points the server at it with VPIC_URL (playwright.config.ts), so the
 * VIN test runs the server's own decode and catalog match without depending
 * on NHTSA's servers being up.
 *
 * It knows one VIN, the sample the VIN page offers, and answers in the shape
 * of vPIC's DecodeVinValues with the fields the server reads. Any other VIN
 * is a 404, which the server reports as NHTSA being unreachable.
 */
import { createServer } from 'node:http';
import process from 'node:process';

const PORT = Number(process.env.VPIC_STUB_PORT ?? 5055);

const DECODES = {
  // The VIN page's sample (SAMPLE_VIN in client/src/pages/VinDecoder.tsx).
  '1HGCM82633A004352': {
    ErrorCode: '0',
    ErrorText: '0 - VIN decoded clean. Check Digit (9th position) is correct',
    ModelYear: '2003',
    Make: 'HONDA',
    Manufacturer: 'AMERICAN HONDA MOTOR CO., INC.',
    Model: 'Accord',
    Trim: 'EX-V6',
    BodyClass: 'Coupe',
    Doors: '2',
    VehicleType: 'PASSENGER CAR',
    EngineCylinders: '6',
    EngineConfiguration: 'V-Shaped',
    DisplacementL: '3.0',
    EngineHP: '',
    EngineKW: '179',
    Turbo: 'Not Applicable',
    FuelTypePrimary: 'Gasoline',
    PlantCity: 'MARYSVILLE',
    PlantCountry: 'UNITED STATES (USA)',
  },
};

const DECODE_PATH = /^\/api\/vehicles\/DecodeVinValues\/([^/]+)$/;

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');
  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
    return;
  }
  const vin = decodeURIComponent(DECODE_PATH.exec(pathname)?.[1] ?? '').toUpperCase();
  const decode = DECODES[vin];
  if (!decode) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end(`No stand-in decode for ${pathname}`);
    return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' }).end(
    JSON.stringify({
      Count: 1,
      Message: 'Results returned successfully',
      SearchCriteria: `VIN:${vin}`,
      Results: [decode],
    }),
  );
}).listen(PORT, () => console.log(`vPIC stand-in listening on http://localhost:${PORT}`));
