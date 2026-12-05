/**
 * Installing the site as an app. Chrome, Edge and Samsung Internet offer
 * their install dialog once, early, as a "beforeinstallprompt" event; it is
 * kept here from the first moment (main.tsx) so the Install page's button
 * can open it later. Safari has no such event: its steps are on the page.
 *
 * The browser's own offer (Chrome's bar at the bottom of a phone's screen)
 * is left as it is: the event is kept, not cancelled.
 */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallState {
  /** The browser's install dialog, while it is on offer and unused. */
  prompt: InstallPromptEvent | null;
  /** Installed during this visit. */
  installed: boolean;
}

let state: InstallState = { prompt: null, installed: false };
const listeners = new Set<() => void>();

function update(next: Partial<InstallState>): void {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export function listenForInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (event) => {
    update({ prompt: event as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => update({ prompt: null, installed: true }));
}

/** The same object until something changes, as useSyncExternalStore needs. */
export const installState = (): InstallState => state;

export function subscribeInstallState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Opens the browser's install dialog, which each event does once only.
 * Called straight from a tap: browsers open it only in answer to one.
 */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = state.prompt;
  if (!event) return 'unavailable';
  update({ prompt: null });
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    return outcome;
  } catch {
    return 'unavailable';
  }
}

/** Running from the home screen, as the installed app. */
export function isInstalledApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

/** Test seam: as on a fresh visit. */
export function __resetInstallStateForTests(): void {
  update({ prompt: null, installed: false });
}
