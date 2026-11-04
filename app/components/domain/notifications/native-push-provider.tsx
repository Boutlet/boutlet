import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { useNavigate } from 'react-router';

import { useNativeNotificationBadge } from '~/hooks/use-native-notification-badge';
import { useNotificationStream } from '~/hooks/use-notifications/use-notification-stream';
import { refreshActivityFromNotification } from '~/lib/activity/activity-notification-refresh';
import { uiLanguage } from '~/lib/i18n';
import { getListSession, LIST_SESSION_RESET_EVENT } from '~/lib/lists/list-session';
import {
  createPushGeneration,
  hasNativePushBridge,
  parseNativePushEvent,
  PUSH_NATIVE_EVENT,
  PUSH_READY_EVENT,
  PUSH_SYNC_EVENT,
  sendPushAction,
} from '~/lib/native/push-bridge';
import { NativePushController } from '~/lib/native/push-controller';
import { notificationsKey } from '~/lib/notifications/notifications.types';
import { pushApi } from '~/lib/notifications/push.api';
import {
  refreshNotificationUnreadCount,
  useNotificationUnreadCount,
} from '~/lib/notifications/use-notification-unread-count';

const PushContext = createContext<NativePushController | null>(null);

export { notificationUnreadCountKey } from '~/lib/notifications/notifications.types';

/** Native carries only installation metadata. All user authorization stays in WebView cookies. */
export function NativePushProvider({
  user,
  language,
  children,
}: {
  user: { id: string } | null;
  language: string;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const { data: unreadCount } = useNotificationUnreadCount(user?.id ?? null, {
    enabled: true,
  });
  useNativeNotificationBadge(user?.id ?? null, unreadCount);
  useNotificationStream(user?.id ?? null);
  const navigate = useNavigate();
  const [controller] = useState(
    () =>
      new NativePushController({
        api: pushApi,
        send: sendPushAction,
        uuid: createPushGeneration,
        navigate: (path) => navigate(path),
        refresh: async (viewerId, signal) => {
          if (
            signal.aborted ||
            getListSession(queryClient).session?.viewerId !== viewerId
          )
            return;
          const generation = getListSession(queryClient).generation;
          await queryClient.invalidateQueries({
            queryKey: notificationsKey(viewerId),
          });
          if (
            signal.aborted ||
            getListSession(queryClient).session?.viewerId !== viewerId ||
            generation !== getListSession(queryClient).generation
          )
            return;
          refreshActivityFromNotification(queryClient, viewerId);
          await refreshNotificationUnreadCount(queryClient, viewerId, signal);
        },
      }),
  );
  useEffect(() => {
    controller.setContext(user?.id ?? null, uiLanguage(language));
  }, [controller, user, language]);
  useEffect(() => {
    const ready = () => controller.activate(hasNativePushBridge());
    const sync = () => {
      ready();
      controller.sync();
    };
    const native = (event: Event) => {
      if (!hasNativePushBridge() || !(event instanceof CustomEvent)) return;
      const data = parseNativePushEvent(event.detail);
      if (data) controller.receive(data);
    };
    const suspend = () => controller.suspend();
    window.addEventListener(PUSH_READY_EVENT, ready);
    window.addEventListener(PUSH_SYNC_EVENT, sync);
    window.addEventListener(PUSH_NATIVE_EVENT, native);
    window.addEventListener(LIST_SESSION_RESET_EVENT, suspend);
    ready();
    return () => {
      window.removeEventListener(PUSH_READY_EVENT, ready);
      window.removeEventListener(PUSH_SYNC_EVENT, sync);
      window.removeEventListener(PUSH_NATIVE_EVENT, native);
      window.removeEventListener(LIST_SESSION_RESET_EVENT, suspend);
      controller.dispose();
    };
  }, [controller]);
  return <PushContext.Provider value={controller}>{children}</PushContext.Provider>;
}

const unavailableSnapshot = {
  available: false,
  viewerId: null,
  native: null,
  preferences: null,
  busy: false,
  error: false,
};
const noSubscription = () => () => {};
const unavailable = () => unavailableSnapshot;

export function useNativePush() {
  const controller = useContext(PushContext);
  const snapshot = useSyncExternalStore(
    controller?.subscribe ?? noSubscription,
    controller?.getSnapshot ?? unavailable,
    unavailable,
  );
  return { controller, snapshot };
}
