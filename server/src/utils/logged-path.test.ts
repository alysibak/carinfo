import { describe, expect, it } from 'vitest';
import { loggedPath, withoutSerial } from './logged-path.js';

describe('loggedPath', () => {
  it('leaves out the serial number of a VIN', () => {
    expect(loggedPath('/api/vin/1HGCM82633A004352')).toBe('/api/vin/1HGCM82633A…');
    expect(loggedPath('/API/VIN/1hgcm82633a004352?year=2003')).toBe(
      '/API/VIN/1hgcm82633a…?year=2003',
    );
    // A partial VIN names no one car.
    expect(loggedPath('/api/vin/1HGCM82633A')).toBe('/api/vin/1HGCM82633A');
    expect(withoutSerial('1HGCM82633A004352')).toBe('1HGCM82633A…');
  });

  it('leaves out what would sign someone in, or act for them', () => {
    // A slow or failed request logged a working password-reset link.
    expect(loggedPath('/api/auth/reset-password/s3cret?callbackURL=%2Freset-password')).toBe(
      '/api/auth/reset-password',
    );
    expect(loggedPath('/api/auth/verify-email?token=s3cret&callbackURL=%2F')).toBe(
      '/api/auth/verify-email',
    );
    expect(loggedPath('/api/auth/callback/google?code=s3cret&state=s3cret')).toBe(
      '/api/auth/callback',
    );
    expect(loggedPath('/api/alerts/unsubscribe?token=s3cret')).toBe(
      '/api/alerts/unsubscribe?token=…',
    );
    expect(loggedPath('/reset-password?next=1&token=s3cret')).toBe(
      '/reset-password?next=1&token=…',
    );
  });

  it('keeps every other address whole, search words included', () => {
    const search = '/api/cars/search?q=seven+seat+hybrid&limit=20';
    expect(loggedPath(search)).toBe(search);
  });
});
