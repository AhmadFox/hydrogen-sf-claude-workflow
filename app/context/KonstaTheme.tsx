/**
 * Konsta UI theme context.
 *
 * Extracted into its own module to break the circular import between
 * `PageLayout` (which provides the context) and `ToolBar` / `CartFlouid`
 * (which consume it). Both sides import from this neutral file.
 */
import {createContext, useContext} from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

export type KonstaTheme = 'ios' | 'material';

export interface KonstaThemeContextValue {
  /** Active Konsta UI theme — 'ios' on Apple devices, 'material' on Android/Desktop */
  theme: KonstaTheme;
  /** Whether dark mode is currently active */
  dark: boolean;
  /** Toggle dark/light mode manually */
  toggleDark: () => void;
  /** Set dark mode explicitly */
  setDark: (value: boolean) => void;
  /** Whether the ToolBar is currently hidden (slid off-screen) */
  toolbarHidden: boolean;
  /** Called by ToolBar to broadcast its visibility state to sibling components */
  setToolbarHidden: (hidden: boolean) => void;
}

// ─── Context ──────────────────────────────────────────────────────────────────

export const KonstaThemeContext = createContext<KonstaThemeContextValue>({
  theme: 'material',
  dark: false,
  toggleDark: () => {},
  setDark: () => {},
  toolbarHidden: false,
  setToolbarHidden: () => {},
});

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Access the active Konsta theme and dark-mode state from any component
 * inside `<KonstaThemeContext.Provider>`.
 *
 * @returns `{ theme, dark, toggleDark, setDark, toolbarHidden, setToolbarHidden }`
 */
export function useKonstaTheme(): KonstaThemeContextValue {
  return useContext(KonstaThemeContext);
}
