import type { ReactNode } from 'react';
import { AudioPlayerProvider } from './AudioPlayerContext';

/**
 * Composes top-level application providers outside the router and shell.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return <AudioPlayerProvider>{children}</AudioPlayerProvider>;
}
