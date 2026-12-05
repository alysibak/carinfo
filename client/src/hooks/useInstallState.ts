import { useSyncExternalStore } from 'react';
import { installState, subscribeInstallState, type InstallState } from '../utils/installPrompt';

const NONE: InstallState = { prompt: null, installed: false };

/** Whether the browser offers its install dialog, and whether this visit installed the app. */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribeInstallState, installState, () => NONE);
}
