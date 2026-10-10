// https://www.npmjs.com/package/remix-themes
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { createThemePersistence } from '~/lib/theme/theme-persistence';

// * theme
export enum Theme {
  dark = 'dark',
  light = 'light',
}

function withoutTransition(callback: () => void) {
  const css = document.createElement('style');

  css.appendChild(
    document.createTextNode(
      `* {
       -webkit-transition: none !important;
       -moz-transition: none !important;
       -o-transition: none !important;
       -ms-transition: none !important;
       transition: none !important;
    }`,
    ),
  );
  document.head.appendChild(css);

  callback();

  setTimeout(() => {
    // Calling getComputedStyle forces the browser to redraw
    const _ = window.getComputedStyle(css).transition;
    document.head.removeChild(css);
  }, 0);
}

export function useCorrectCssTransition({
  disableTransitions = false,
}: { disableTransitions?: boolean } = {}) {
  return useCallback(
    (callback: () => void) => {
      if (disableTransitions) {
        withoutTransition(() => {
          callback();
        });
      } else {
        callback();
      }
    },
    [disableTransitions],
  );
}

export function useBroadcastChannel<T = string>(
  channelName: string,
  handleMessage?: (event: MessageEvent) => void,
  handleMessageError?: (event: MessageEvent) => void,
): (data: T) => void {
  const channelRef = useRef<BroadcastChannel | null>(null);
  const handlers = useRef({ handleMessage, handleMessageError });
  useEffect(() => {
    handlers.current = { handleMessage, handleMessageError };
  }, [handleMessage, handleMessageError]);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(`${channelName}-channel`);
    channelRef.current = channel;
    channel.onmessage = (event) => handlers.current.handleMessage?.(event);
    channel.onmessageerror = (event) => handlers.current.handleMessageError?.(event);
    return () => {
      channelRef.current = null;
      channel.close();
    };
  }, [channelName]);
  return useCallback((data: T) => channelRef.current?.postMessage(data), []);
}

export const themes: Array<Theme> = Object.values(Theme);

type ThemeContextType = [
  Theme | null,
  Dispatch<SetStateAction<Theme | null>>,
  (theme: Theme, signal?: AbortSignal) => Promise<void>,
];

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);
ThemeContext.displayName = 'ThemeContext';

const prefersLightMQ = '(prefers-color-scheme: light)';

const getPreferredTheme = () =>
  window.matchMedia(prefersLightMQ).matches ? Theme.light : Theme.dark;

export const mediaQuery =
  typeof window !== 'undefined' ? window.matchMedia(prefersLightMQ) : null;

export type ThemeProviderProps = {
  children: ReactNode;
  specifiedTheme: Theme | null;
  themeAction: string;
  disableTransitionOnThemeChange?: boolean;
};

export function ThemeProvider({
  children,
  specifiedTheme,
  themeAction,
  disableTransitionOnThemeChange = false,
}: ThemeProviderProps) {
  const ensureCorrectTransition = useCorrectCssTransition({
    disableTransitions: disableTransitionOnThemeChange,
  });

  const [theme, setTheme] = useState<Theme | null>(() => {
    // On the server, if we don't have a specified theme then we should
    // return null and the clientThemeCode will set the theme for us
    // before hydration. Then (during hydration), this code will get the same
    // value that clientThemeCode got so hydration is happy.
    if (specifiedTheme) {
      return themes.includes(specifiedTheme) ? specifiedTheme : null;
    }

    // there's no way for us to know what the theme should be in this context
    // the client will have to figure it out before hydration.
    if (typeof window !== 'object') return null;

    return getPreferredTheme();
  });

  const currentTheme = useRef(theme);
  const persistTheme = useMemo(() => createThemePersistence(themeAction), [themeAction]);
  const broadcastThemeChange = useBroadcastChannel<Theme>('themes', (event) => {
    if (!isTheme(event.data) || event.data === currentTheme.current) return;
    currentTheme.current = event.data;
    // The originating tab owns the shared cookie write. Do not echo or save again.
    ensureCorrectTransition(() => setTheme(event.data));
  });
  const commitTheme = useCallback(
    (value: SetStateAction<Theme | null>, signal?: AbortSignal) => {
      const next = typeof value === 'function' ? value(currentTheme.current) : value;
      if (next !== null && !isTheme(next)) return Promise.resolve();
      if (next !== currentTheme.current) {
        currentTheme.current = next;
        ensureCorrectTransition(() => setTheme(next));
        if (next) broadcastThemeChange(next);
      }
      if (!next) return Promise.resolve();
      // Cookie-only actions do not need router submission or loader revalidation.
      return persistTheme(next, signal);
    },
    [broadcastThemeChange, ensureCorrectTransition, persistTheme],
  );
  const changeTheme = useCallback<Dispatch<SetStateAction<Theme | null>>>(
    (value) => {
      const next = typeof value === 'function' ? value(currentTheme.current) : value;
      if (next === currentTheme.current) return;
      void commitTheme(next).catch((error: unknown) => {
        console.error('Failed to save theme preference', error);
      });
    },
    [commitTheme],
  );

  useEffect(() => {
    const handleChange = (event: MediaQueryListEvent) => {
      changeTheme(event.matches ? Theme.light : Theme.dark);
    };
    mediaQuery?.addEventListener('change', handleChange);
    return () => mediaQuery?.removeEventListener('change', handleChange);
  }, [changeTheme]);

  return (
    <ThemeContext.Provider value={[theme, changeTheme, commitTheme]}>
      {children}
    </ThemeContext.Provider>
  );
}

const clientThemeCode = `
(() => {
  const theme = window.matchMedia(${JSON.stringify(prefersLightMQ)}).matches
    ? 'light'
    : 'dark';
  const cl = document.documentElement.classList;
  const themeAlreadyApplied = cl.contains('light') || cl.contains('dark');
  if (!themeAlreadyApplied) {
    cl.add(theme);
  }
  const meta = document.querySelector('meta[name=color-scheme]');
  if (meta) {
    if (theme === 'dark') {
      meta.content = 'dark light';
    } else if (theme === 'light') {
      meta.content = 'light dark';
    }
  }
})();
`;

type PreventFlashOnWrongThemeProps = {
  ssrTheme: boolean;
  nonce?: string;
};

export function PreventFlashOnWrongTheme({
  ssrTheme,
  nonce,
}: PreventFlashOnWrongThemeProps) {
  const [theme] = useTheme();

  return (
    <>
      {/*
        On the server, "theme" might be `null`, so clientThemeCode ensures that
        this is correct before hydration.
      */}
      <meta
        name="color-scheme"
        content={theme === 'light' ? 'light dark' : 'dark light'}
      />
      {/*
        If we know what the theme is from the server then we don't need
        to do fancy tricks prior to hydration to make things match.
      */}
      {ssrTheme ? null : (
        <script
          // NOTE: we cannot use type="module" because that automatically makes
          // the script "defer". That doesn't work for us because we need
          // this script to run synchronously before the rest of the document
          // is finished loading.
          dangerouslySetInnerHTML={{ __html: clientThemeCode }}
          nonce={nonce}
        />
      )}
    </>
  );
}

/** Read theme when present without making theme-neutral renderers require a provider. */
export function useOptionalTheme() {
  return use(ThemeContext)?.[0] ?? null;
}

export function useTheme() {
  const context = use(ThemeContext);

  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && themes.includes(value as Theme);
}
