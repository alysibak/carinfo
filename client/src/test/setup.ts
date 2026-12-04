import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import type * as AuthClient from '../services/authClient';
import { resetFakeAuth } from './fakeAuthClient';

// Pages load lazily: under a full parallel run, one loaded after the default
// second of waiting now and then ("watches the year in view" in
// VehicleModel.test.tsx). A page that never comes still fails, five seconds on.
configure({ asyncUtilTimeout: 5000 });

// No test talks to a sign-in server: see fakeAuthClient.ts.
vi.mock('../services/authClient', async (importOriginal) => {
  const actual = await importOriginal<typeof AuthClient>();
  const { fakeAuthClient } = await import('./fakeAuthClient');
  return { ...actual, authClient: fakeAuthClient };
});

afterEach(() => {
  cleanup();
  resetFakeAuth();
});
