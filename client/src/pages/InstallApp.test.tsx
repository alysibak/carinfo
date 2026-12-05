import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import InstallApp from './InstallApp';
import { __resetInstallStateForTests, listenForInstallPrompt } from '../utils/installPrompt';
import { USER_AGENTS, browseAs, offerInstall } from '../test/installOffer';

const renderPage = () =>
  render(
    <MemoryRouter>
      <InstallApp />
    </MemoryRouter>,
  );

beforeAll(() => listenForInstallPrompt());

afterEach(() => {
  __resetInstallStateForTests();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Install page', () => {
  it('gives an iPhone Safari’s steps first, and the other phones’ under a fold', () => {
    browseAs(USER_AGENTS.iphoneSafari);
    renderPage();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Put CarInfo on your phone' }),
    ).toBeInTheDocument();
    const steps = screen.getByRole('region', { name: 'iPhone or iPad, in Safari' });
    expect(within(steps).getByText('Add to Home Screen')).toBeInTheDocument();
    expect(within(steps).getAllByRole('listitem')).toHaveLength(3);
    // Safari has no install dialog to open, and a phone needs no code to scan.
    expect(screen.queryByRole('button', { name: 'Install' })).toBeNull();
    expect(screen.queryByRole('img', { name: /code that opens/i })).toBeNull();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Android, in Chrome' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 3, name: 'iPhone or iPad, in Safari' }),
    ).toBeNull();
  });

  it('opens Chrome’s own install dialog where Chrome offers one', async () => {
    browseAs(USER_AGENTS.androidChrome);
    const offer = offerInstall('accepted');
    renderPage();
    expect(screen.getByRole('region', { name: 'Android, in Chrome' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    expect(offer.prompt).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText('Installed. CarInfo is on your home screen, or with your apps.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install' })).toBeNull();
  });

  it('says the steps still work when the visitor says no to the dialog', async () => {
    browseAs(USER_AGENTS.androidChrome);
    offerInstall('dismissed');
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    expect(
      await screen.findByText('Not installed. The steps below do the same, any time.'),
    ).toBeInTheDocument();
  });

  it('offers the button only once Chrome makes its offer', () => {
    browseAs(USER_AGENTS.androidChrome);
    renderPage();
    expect(screen.queryByRole('button', { name: 'Install' })).toBeNull();
    act(() => {
      offerInstall();
    });
    expect(screen.getByRole('button', { name: 'Install' })).toBeInTheDocument();
  });

  it('shows a computer the code that opens the page on a phone, then its own steps', async () => {
    browseAs(USER_AGENTS.windowsChrome);
    renderPage();
    const code = await screen.findByRole('img', {
      name: 'A code that opens this page on your phone',
    });
    expect(code.querySelector('path')).not.toBeNull();
    const steps = screen.getByRole('region', { name: 'Or install it on this computer' });
    expect(within(steps).getByText('Computer, in Chrome or Edge')).toBeInTheDocument();
  });

  it('asks a visitor in an app’s own browser to open the page in theirs', () => {
    browseAs(USER_AGENTS.instagram);
    renderPage();
    expect(
      screen.getByRole('region', { name: 'Open this page in your browser first' }),
    ).toBeInTheDocument();
  });

  it('in the installed app, says so and keeps every phone’s steps for helping someone', () => {
    browseAs(USER_AGENTS.iphoneSafari);
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(display-mode: standalone)',
    }));
    renderPage();
    expect(screen.getByText('You are using CarInfo from your home screen.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'iPhone or iPad, in Safari' })).toBeNull();
    expect(
      screen.getByRole('heading', { level: 3, name: 'iPhone or iPad, in Safari' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Android, in Chrome' }),
    ).toBeInTheDocument();
  });
});
