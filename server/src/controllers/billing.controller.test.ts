import type Stripe from 'stripe';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { signUp, SITE, TEST_AUTH_SECRET, type TestUser } from '../__tests__/helpers/auth.js';
import {
  closeTestDatabase,
  hasTestDatabase,
  resetTables,
  useTestDatabase,
} from '../__tests__/helpers/testDb.js';
import app from '../app.js';
import { getUser, setStripeCustomerId } from '../db/user-store.js';
import { __setStripeFactoryForTests } from './billing.controller.js';

/** What Stripe's API reports the customer's subscriptions to be right now. */
let subscriptions: Array<{ status: Stripe.Subscription.Status }> = [];
const startCheckout = vi.fn(async () => ({ url: 'https://checkout.stripe.example/new' }));
const openPortal = vi.fn(async () => ({ url: 'https://billing.stripe.example/portal' }));

const stripe = {
  customers: { create: async () => ({ id: 'cus_1' }) },
  subscriptions: { list: async () => ({ data: subscriptions }) },
  checkout: { sessions: { create: startCheckout } },
  billingPortal: { sessions: { create: openPortal } },
} as unknown as Stripe;

const ENV = {
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  STRIPE_SECRET_KEY: 'sk_test_dummy',
  STRIPE_PRICE_ID: 'price_test',
};

describe.skipIf(!hasTestDatabase)('subscriptions Stripe may still charge', () => {
  let user: TestUser;
  const as = () => ({ cookie: user.cookie, origin: SITE });

  beforeAll(async () => {
    Object.assign(process.env, ENV);
    __setStripeFactoryForTests(() => stripe);
    await useTestDatabase();
  });
  beforeEach(async () => {
    await resetTables();
    vi.clearAllMocks();
    subscriptions = [];
    user = await signUp(app, 'driver@example.com');
  });
  afterAll(async () => {
    __setStripeFactoryForTests(null);
    for (const key of Object.keys(ENV)) delete process.env[key];
    await closeTestDatabase();
  });

  const checkout = () => request(app).post('/api/billing/checkout').set(as()).send({});
  const deleteAccount = () =>
    request(app)
      .post('/api/auth/delete-user')
      .set(as())
      .send({ password: 'correct horse battery' });

  it('starts a checkout for someone with none, or whose last one ended', async () => {
    expect((await checkout()).body.data.url).toMatch(/checkout/);
    expect((await getUser(user.id))?.stripeCustomerId).toBe('cus_1');

    subscriptions = [{ status: 'canceled' }, { status: 'incomplete_expired' }];
    expect((await checkout()).body.data.url).toMatch(/checkout/);
    expect(openPortal).not.toHaveBeenCalled();
  });

  it('opens billing, not a second subscription, while a payment is still open', async () => {
    // The card failed: Pro is off, and Stripe is retrying it.
    await checkout();
    startCheckout.mockClear();
    for (const status of ['past_due', 'unpaid', 'incomplete'] as const) {
      subscriptions = [{ status }];
      expect((await checkout()).body.data.url, status).toMatch(/portal/);
    }
    expect(startCheckout).not.toHaveBeenCalled();
  });

  it('keeps an account whose payment is still open until it is cancelled', async () => {
    await request(app).get('/api/me').set(as());
    await setStripeCustomerId(user.id, 'cus_1');
    subscriptions = [{ status: 'past_due' }];
    const refused = await deleteAccount();
    expect(refused.status).toBe(400);
    expect(refused.body.code).toBe('PRO_PAYMENT_OPEN');
    expect(await getUser(user.id)).toMatchObject({ plan: 'free' });

    subscriptions = [{ status: 'canceled' }];
    expect((await deleteAccount()).status).toBe(200);
    expect(await getUser(user.id)).toBeNull();
  });
});
