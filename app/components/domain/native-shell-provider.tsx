import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate, useRevalidator } from 'react-router';

import { Currency, Language } from '~/common/config';
import { logoutCopy } from '~/components/domain/auth/logout-copy';
import { LogoutDialog } from '~/components/domain/auth/logout-dialog';
import { useNativePush } from '~/components/domain/notifications/native-push-provider';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { Theme, useTheme } from '~/hooks/use-theme';
import { uiLanguage, useUiTranslation } from '~/lib/i18n';
import { getLanguageTargetPath } from '~/lib/i18n/language-target';
import { getHomePathLanguage, getLocalizedSitePath } from '~/lib/i18n/site-path';
import { LIST_SESSION_RESET_EVENT } from '~/lib/lists/list-session';
import {
  appHeaderKind,
  hasNativeShell,
  isCurrentShellAction,
  NATIVE_PROFILE_ACTION,
  NATIVE_SHELL_ACTION,
  NATIVE_SHELL_CLOSED,
  NATIVE_SHELL_OPENED,
  NATIVE_SHELL_READY,
  NATIVE_SHELL_REQUEST,
  parseShellAction,
  sendNativeShell,
  type ShellItem,
  type ShellSnapshot,
  type ShellSurface,
} from '~/lib/native/native-shell';
import {
  saveNativeShellPreference,
  waitForNativePreference,
} from '~/lib/native/native-shell-settings';
import { createPushGeneration } from '~/lib/native/push-bridge';
import { PUSH_CATEGORY_KINDS } from '~/lib/notifications/push.api';
import { userProfilePath } from '~/lib/users/user-profile.types';
import {
  openAccountSwitchDialog,
  openLoginDialog,
} from '~/stores/use-login-dialog-store';

const ShellContext = createContext<{
  available: boolean;
  open: (surface: ShellSurface) => boolean;
}>({
  available: false,
  open: (_surface: ShellSurface) => false,
});
export const useNativeShell = () => useContext(ShellContext);

/** Web owns authorization and routing; native receives public display data only. */
export function NativeShellProvider({ children }: { children: ReactNode }) {
  const root = useRootLoaderData();
  const location = useLocation();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const ui = useUiTranslation();
  const [theme, , commitTheme] = useTheme();
  const language = root.lang;
  const currency = root.currency;
  const [settingBusy, setSettingBusy] = useState(false);
  const settingsPending = useRef(false);
  const settingsRequest = useRef<AbortController | null>(null);
  const { controller, snapshot: push } = useNativePush();
  const [available, setAvailable] = useState(false);
  const [session, setSession] = useState({ viewer: root?.user?.id ?? null, key: '' });
  const [suspended, setSuspended] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const activeSurface = useRef<ShellSurface | null>(null);
  const releaseViewport = useRef<(() => void) | null>(null);
  const user = suspended ? null : (root?.user ?? null);
  const sessionMatches = session.viewer === (root?.user?.id ?? null) && !suspended;
  const cache = user?.currentAvatar?.renderCache;
  const locale = uiLanguage(language);
  const accountCopy = logoutCopy(locale);
  const snapshot = useMemo<ShellSnapshot>(
    () => ({
      routeKey: location.key,
      sessionKey: session.key,
      url:
        typeof window === 'undefined' ? 'https://www.boutlet.io/' : window.location.href,
      language: locale,
      theme: theme === 'dark' ? 'dark' : 'light',
      currency,
      viewer:
        user && sessionMatches
          ? {
              handle: user.handle,
              displayName: user.displayName || user.handle,
              avatarUrl: cache?.derivatives?.md?.url || cache?.original?.url || null,
            }
          : null,
      loginAvailable: !user && sessionMatches,
      mainMenu: [
        {
          id: 'leaderboard',
          label: ui('shell.leaderboard_0fd6f'),
          icon: 'leaderboard',
          group: 0,
        },
        {
          id: 'activity',
          label: ui('shell.myActivity_6bc62'),
          icon: 'activity',
          group: 0,
        },
        {
          id: 'bookmarks',
          label: ui('shell.bookmarks_7a910'),
          icon: 'bookmark',
          group: 0,
        },
        { id: 'markets', label: ui('markets.title'), icon: 'market', group: 1 },
        {
          id: 'compose',
          label: ui('editor.writeAPost_b22f3'),
          icon: 'compose',
          group: 2,
        },
      ],
      profileMenu:
        user && sessionMatches
          ? ([
              {
                id: 'profile-edit',
                label: ui('profile.editProfile_d8c7b'),
                icon: 'profile',
                group: 0,
              },
              {
                id: 'wallets',
                label: ui('profile.walletManagement'),
                icon: 'wallet',
                group: 0,
              },
              {
                id: 'blocked-users',
                label: ui('profile.blockedUsers_ecf44'),
                icon: 'block',
                group: 0,
              },
              {
                id: 'set-theme',
                label: ui('shell.theme_5d8fe'),
                icon: 'theme',
                group: 1,
              },
              {
                id: 'set-language',
                label: ui('shell.languages_1a723'),
                icon: 'language',
                group: 1,
              },
              {
                id: 'set-currency',
                label: ui('shell.currency_9e09f'),
                icon: 'currency',
                group: 1,
              },
              {
                id: 'account-delete',
                label: ui('profile.deleteAccount_3a0c2'),
                icon: 'account',
                group: 2,
              },
              {
                id: 'switch-account',
                label: accountCopy.switchAccount,
                icon: 'account',
                group: 3,
              },
              { id: 'logout', label: accountCopy.logout, icon: 'logout', group: 3 },
            ] as ShellItem[])
          : [],
      push: {
        ready:
          !!push.preferences && !!user && sessionMatches && push.viewerId === user.id,
        available: push.available,
        authenticated: !!user && sessionMatches && push.viewerId === user.id,
        busy: push.busy || settingBusy,
        error: push.error || !!push.native?.error,
        enabled:
          !!user &&
          sessionMatches &&
          push.viewerId === user.id &&
          push.preferences?.some((preference) => preference.mobilePushEnabled) === true,
        categories: {
          ...Object.fromEntries(
            (['recruitments', 'rewards'] as const).flatMap((category) =>
              !!user &&
              sessionMatches &&
              push.viewerId === user.id &&
              PUSH_CATEGORY_KINDS[category].every((kind) =>
                push.preferences?.some((preference) => preference.kind === kind),
              )
                ? [
                    [
                      category,
                      push.preferences?.some(
                        (preference) =>
                          PUSH_CATEGORY_KINDS[category].some(
                            (kind) => kind === preference.kind,
                          ) && preference.mobilePushEnabled,
                      ) === true,
                    ],
                  ]
                : [],
            ),
          ),
          comments:
            !!user &&
            sessionMatches &&
            push.viewerId === user.id &&
            push.preferences?.some(
              (preference) =>
                PUSH_CATEGORY_KINDS.comments.some((kind) => kind === preference.kind) &&
                preference.mobilePushEnabled,
            ) === true,
          mentions:
            !!user &&
            sessionMatches &&
            push.viewerId === user.id &&
            push.preferences?.some(
              (preference) =>
                PUSH_CATEGORY_KINDS.mentions.some((kind) => kind === preference.kind) &&
                preference.mobilePushEnabled,
            ) === true,
          channels:
            !!user &&
            sessionMatches &&
            push.viewerId === user.id &&
            push.preferences?.some(
              (preference) =>
                PUSH_CATEGORY_KINDS.channels.some((kind) => kind === preference.kind) &&
                preference.mobilePushEnabled,
            ) === true,
        },
        permissionStatus: push.native?.permissionStatus ?? 'UNKNOWN',
        permissionRequestAvailable: !!controller && sessionMatches,
        supported: push.native?.supported ?? true,
      },
    }),
    [
      location,
      session.key,
      locale,
      theme,
      currency,
      user,
      sessionMatches,
      cache,
      ui,
      accountCopy.switchAccount,
      accountCopy.logout,
      push,
      controller,
      settingBusy,
    ],
  );
  const latest = useRef(snapshot);
  latest.current = snapshot;
  const seen = useRef(new Set<string>());

  useEffect(() => {
    activeSurface.current = null;
    releaseViewport.current?.();
    releaseViewport.current = null;
  }, [location.key, session.key]);
  useEffect(() => {
    if (!root?.boutletApp) return;
    if (session.viewer === (root.user?.id ?? null) && session.key && !suspended) return;
    setSuspended(false);
    setSession({ viewer: root.user?.id ?? null, key: createPushGeneration() });
    seen.current.clear();
    settingsRequest.current?.abort();
    settingsPending.current = false;
    setSettingBusy(false);
    activeSurface.current = null;
    releaseViewport.current?.();
    releaseViewport.current = null;
    setLogoutOpen(false);
    sendNativeShell('reset', {});
    // Resume only after verified loader data commits. Depending on suspended would
    // immediately restore stale authorization after an explicit session reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root]);
  useEffect(() => {
    const ready = () => setAvailable(root?.boutletApp === true && hasNativeShell());
    const reset = () => {
      latest.current = {
        ...latest.current,
        sessionKey: createPushGeneration(),
        viewer: null,
        profileMenu: [],
        push: { ...latest.current.push, authenticated: false },
      };
      setSuspended(true);
      activeSurface.current = null;
      releaseViewport.current?.();
      releaseViewport.current = null;
      seen.current.clear();
      settingsRequest.current?.abort();
      settingsPending.current = false;
      setSettingBusy(false);
      setLogoutOpen(false);
      sendNativeShell('reset', {});
    };
    window.addEventListener(NATIVE_SHELL_READY, ready);
    window.addEventListener(LIST_SESSION_RESET_EVENT, reset);
    ready();
    return () => {
      window.removeEventListener(NATIVE_SHELL_READY, ready);
      window.removeEventListener(LIST_SESSION_RESET_EVENT, reset);
      settingsRequest.current?.abort();
      releaseViewport.current?.();
      releaseViewport.current = null;
      sendNativeShell('reset', {});
    };
  }, [root?.boutletApp]);
  useEffect(() => {
    if (!available || !snapshot.sessionKey) return;
    const report = () => sendNativeShell('state', latest.current);
    report();
    window.addEventListener(NATIVE_SHELL_REQUEST, report);
    return () => window.removeEventListener(NATIVE_SHELL_REQUEST, report);
  }, [available, snapshot]);
  useEffect(() => {
    if (!available) return;
    const back = () => {
      if (!hasNativeShell()) return;
      // Router POP honors editor blockers; WebView history.goBack does not.
      if ((window.history.state?.idx ?? 0) > 0) void navigate(-1);
      else if (
        location.pathname !== '/' &&
        getHomePathLanguage(location.pathname) === null
      )
        void navigate(getLocalizedSitePath('/', locale));
    };
    const opened = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      const value = event.detail;
      if (
        value?.routeKey === latest.current.routeKey &&
        value?.sessionKey === latest.current.sessionKey &&
        ['main-menu', 'profile-menu', 'push-settings'].includes(value.surface)
      ) {
        activeSurface.current = value.surface;
        if (!releaseViewport.current) {
          const element = document.getElementById('root');
          const focused =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          if (element) {
            const inert = element.inert;
            const overflow = element.style.overflow;
            const routeKey = value.routeKey;
            const sessionKey = value.sessionKey;
            element.inert = true;
            element.style.overflow = 'hidden';
            focused?.blur();
            releaseViewport.current = () => {
              element.inert = inert;
              element.style.overflow = overflow;
              if (
                routeKey === latest.current.routeKey &&
                sessionKey === latest.current.sessionKey &&
                focused?.isConnected
              )
                focused.focus({ preventScroll: true });
            };
          }
        }
      }
    };
    const closed = (event: Event) => {
      if (
        !(event instanceof CustomEvent) ||
        event.detail?.routeKey !== latest.current.routeKey ||
        event.detail?.sessionKey !== latest.current.sessionKey ||
        event.detail?.surface !== activeSurface.current
      )
        return;
      activeSurface.current = null;
      releaseViewport.current?.();
      releaseViewport.current = null;
    };
    const action = (event: Event) => {
      if (!(event instanceof CustomEvent) || !hasNativeShell()) return;
      const value = parseShellAction(event.detail);
      if (
        !value ||
        !isCurrentShellAction(value, latest.current) ||
        !sessionMatches ||
        seen.current.has(value.requestId)
      )
        return;
      seen.current.add(value.requestId);
      if (seen.current.size > 100)
        seen.current.delete(seen.current.values().next().value!);
      const respond = (ok: boolean, error?: string) => {
        if (isCurrentShellAction(value, latest.current))
          sendNativeShell('result', {
            requestId: value.requestId,
            routeKey: value.routeKey,
            sessionKey: value.sessionKey,
            ok,
            ...(error ? { error } : {}),
          });
      };
      void (async () => {
        if (value.id.startsWith('push-')) {
          if (!user || !controller || push.viewerId !== user.id)
            throw new Error('UNAVAILABLE');
          if (value.id === 'push-enable') {
            if (typeof value.value !== 'boolean') throw new Error('INVALID_ACTION');
            await controller.setEnabled(value.value);
            if (controller.getSnapshot().error) throw new Error('PUSH_SAVE_FAILED');
          } else if (
            value.id === 'push-comments' ||
            value.id === 'push-mentions' ||
            value.id === 'push-channels' ||
            value.id === 'push-recruitments' ||
            value.id === 'push-rewards'
          ) {
            if (
              typeof value.value !== 'boolean' ||
              activeSurface.current !== 'push-settings' ||
              !latest.current.push.ready
            )
              throw new Error('INVALID_ACTION');
            const category = {
              'push-comments': 'comments',
              'push-mentions': 'mentions',
              'push-channels': 'channels',
              'push-recruitments': 'recruitments',
              'push-rewards': 'rewards',
            } as const;
            await controller.setCategoryEnabled(category[value.id], value.value);
          } else if (value.id === 'push-request-permission') {
            if (activeSurface.current !== 'push-settings' || !latest.current.push.ready)
              throw new Error('INVALID_ACTION');
            await controller.requestPermission();
            if (controller.getSnapshot().error) throw new Error('PUSH_PERMISSION_FAILED');
          } else if (value.id === 'push-retry') controller.sync();
          else controller.openSettings();
        } else if (value.id.startsWith('set-')) {
          if (!user) throw new Error('UNAVAILABLE');
          if (settingsPending.current) throw new Error('BUSY');
          settingsPending.current = true;
          setSettingBusy(true);
          const request = new AbortController();
          settingsRequest.current = request;
          const timeout = setTimeout(() => request.abort(), 10_000);
          try {
            if (
              value.id === 'set-theme' &&
              (value.value === 'light' || value.value === 'dark')
            )
              await waitForNativePreference(
                commitTheme(value.value as Theme, request.signal),
                request.signal,
              );
            else if (
              value.id === 'set-language' &&
              Object.values(Language).includes(value.value as Language)
            ) {
              await waitForNativePreference(
                saveNativeShellPreference(
                  'language',
                  value.value as string,
                  request.signal,
                ),
                request.signal,
              );
              if (!isCurrentShellAction(value, latest.current)) return;
              const current = `${location.pathname}${location.search}${location.hash}`;
              const target = getLanguageTargetPath(current, value.value as string);
              if (
                location.pathname === '/' ||
                getHomePathLanguage(location.pathname) !== null
              )
                await waitForNativePreference(
                  Promise.resolve(navigate(target)),
                  request.signal,
                );
              else {
                await waitForNativePreference(
                  Promise.resolve(revalidator.revalidate()),
                  request.signal,
                );
                if (target !== current && isCurrentShellAction(value, latest.current))
                  await waitForNativePreference(
                    Promise.resolve(navigate(target)),
                    request.signal,
                  );
              }
            } else if (
              value.id === 'set-currency' &&
              Object.values(Currency).includes(value.value as Currency)
            ) {
              await waitForNativePreference(
                saveNativeShellPreference(
                  'currency',
                  value.value as string,
                  request.signal,
                ),
                request.signal,
              );
              if (isCurrentShellAction(value, latest.current))
                await waitForNativePreference(
                  Promise.resolve(revalidator.revalidate()),
                  request.signal,
                );
            } else throw new Error('INVALID_ACTION');
          } finally {
            clearTimeout(timeout);
            if (settingsRequest.current === request) {
              settingsPending.current = false;
              settingsRequest.current = null;
              setSettingBusy(false);
            }
          }
        } else if (value.id === 'profile-edit' || value.id === 'account-delete') {
          if (!user || appHeaderKind(location.pathname, user.handle) !== 'profile')
            throw new Error('UNAVAILABLE');
          window.dispatchEvent(
            new CustomEvent(NATIVE_PROFILE_ACTION, {
              detail: { id: value.id, handle: user.handle },
            }),
          );
        } else if (value.id === 'logout') {
          if (!user) throw new Error('UNAVAILABLE');
          setLogoutOpen(true);
        } else if (value.id === 'login') {
          // Native releases the viewport after closing its drawer before this action.
          if (user || !latest.current.loginAvailable || activeSurface.current)
            throw new Error('UNAVAILABLE');
          openLoginDialog();
        } else if (value.id === 'switch-account') {
          if (!user || activeSurface.current) throw new Error('UNAVAILABLE');
          openAccountSwitchDialog();
        } else {
          const paths: Partial<Record<typeof value.id, string>> = {
            leaderboard: '/leaderboard',
            activity: '/activity',
            bookmarks: '/bookmarks',
            markets: '/markets',
            compose: '/compose',
            wallets: user ? `${userProfilePath(user.handle)}/accounts` : '',
            'blocked-users': user ? `${userProfilePath(user.handle)}/block-users` : '',
          };
          if (
            ['activity', 'bookmarks', 'compose', 'wallets', 'blocked-users'].includes(
              value.id,
            ) &&
            !user
          )
            openLoginDialog();
          else if (paths[value.id]) await navigate(paths[value.id]!);
          else throw new Error('INVALID_ACTION');
        }
        respond(true);
      })().catch(() => respond(false, 'ACTION_FAILED'));
    };
    window.addEventListener(NATIVE_SHELL_OPENED, opened);
    window.addEventListener(NATIVE_SHELL_CLOSED, closed);
    window.addEventListener(NATIVE_SHELL_ACTION, action);
    window.addEventListener('boutlet:native-shell-back', back);
    return () => {
      window.removeEventListener(NATIVE_SHELL_OPENED, opened);
      window.removeEventListener(NATIVE_SHELL_CLOSED, closed);
      window.removeEventListener(NATIVE_SHELL_ACTION, action);
      window.removeEventListener('boutlet:native-shell-back', back);
    };
  }, [
    available,
    controller,
    user,
    push.viewerId,
    sessionMatches,
    commitTheme,
    navigate,
    location,
    locale,
    revalidator,
  ]);
  const open = useCallback(
    (surface: ShellSurface) => {
      if (
        !available ||
        !sessionMatches ||
        !latest.current.sessionKey ||
        !hasNativeShell()
      )
        return false;
      if (
        surface === 'profile-menu' &&
        (!user || appHeaderKind(location.pathname, user.handle) !== 'profile')
      )
        return false;
      return sendNativeShell('open', {
        requestId: createPushGeneration(),
        routeKey: latest.current.routeKey,
        sessionKey: latest.current.sessionKey,
        surface,
      });
    },
    [available, sessionMatches, user, location.pathname],
  );
  return (
    <ShellContext.Provider value={{ available, open }}>
      {children}
      <LogoutDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
    </ShellContext.Provider>
  );
}
