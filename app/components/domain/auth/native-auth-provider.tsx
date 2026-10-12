import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { useRevalidator } from 'react-router';

import { AuthError } from '~/lib/auth/auth.api';
import { mobileAuthApi } from '~/lib/auth/mobile-auth.api';
import { resetListSession } from '~/lib/lists/list-session';
import {
  AUTH_AVAILABLE_EVENT,
  AUTH_REQUEST_EVENT,
  AUTH_RESULT_EVENT,
  AUTH_SYNC_EVENT,
  nativeAuthCapabilities,
  sendNativeAuth,
} from '~/lib/native/auth-bridge';
import { NativeAuthController } from '~/lib/native/auth-controller';
import { createPushGeneration } from '~/lib/native/push-bridge';
import { closeLoginDialog } from '~/stores/use-login-dialog-store';

import { loginCopy } from './login-copy';

const AuthContext = createContext<NativeAuthController | null>(null);
const unavailable = {
  available: false,
  googleAvailable: false,
  appleAvailable: false,
  busy: false,
};
const serverSnapshot = () => unavailable;
const noSubscription = () => () => {};

function errorText(error: unknown, language: string) {
  const copy = loginCopy(language);
  if (error instanceof AuthError) {
    if (error.code === 'APPLE_PUBLIC_EMAIL_REQUIRED')
      return copy.applePublicEmailRequired;
    if (error.code === 'AUTH_ACCOUNT_LINK_REQUIRED') return copy.linkedMethodRequired;
    if (error.code === 'AUTH_FORBIDDEN') return copy.forbidden;
    if (error.code === 'AUTH_REQUEST_TIMEOUT') return copy.requestTimedOut;
    if (error.code === 'AUTH_INVALID_RESPONSE') return copy.invalidResponse;
  }
  return copy.requestFailed;
}

/** Cookie completion survives closing the dialog and changing the logged-in user. */
export function NativeAuthProvider({
  boutletApp,
  language,
  children,
}: {
  boutletApp: boolean;
  language: string;
  children: ReactNode;
}) {
  const client = useQueryClient();
  const { revalidate } = useRevalidator();
  const [controller] = useState(
    () =>
      new NativeAuthController({
        api: mobileAuthApi,
        send: sendNativeAuth,
        origin: () => window.location.origin,
        uuid: createPushGeneration,
        errorText: (error) => errorText(error, language),
        onCompleted: () => {
          resetListSession(client);
          closeLoginDialog();
        },
        onSessionRevoked: () => {
          resetListSession(client);
          closeLoginDialog();
          void revalidate();
        },
      }),
  );
  useEffect(() => {
    controller.setErrorText((error) => errorText(error, language));
  }, [controller, language]);
  useEffect(() => {
    const ready = () => {
      const capabilities = nativeAuthCapabilities();
      controller.activate(
        boutletApp && capabilities.available,
        capabilities.googleAvailable,
        capabilities.appleAvailable,
      );
    };
    const request = (event: Event) => {
      if (
        !boutletApp ||
        !nativeAuthCapabilities().available ||
        !(event instanceof CustomEvent)
      )
        return;
      void controller.receiveRequest(event.detail);
    };
    const result = (event: Event) => {
      if (
        !boutletApp ||
        !nativeAuthCapabilities().available ||
        !(event instanceof CustomEvent)
      )
        return;
      controller.receiveResult(event.detail);
    };
    window.addEventListener(AUTH_AVAILABLE_EVENT, ready);
    window.addEventListener(AUTH_SYNC_EVENT, ready);
    window.addEventListener(AUTH_REQUEST_EVENT, request);
    window.addEventListener(AUTH_RESULT_EVENT, result);
    ready();
    return () => {
      window.removeEventListener(AUTH_AVAILABLE_EVENT, ready);
      window.removeEventListener(AUTH_SYNC_EVENT, ready);
      window.removeEventListener(AUTH_REQUEST_EVENT, request);
      window.removeEventListener(AUTH_RESULT_EVENT, result);
      controller.dispose();
    };
  }, [boutletApp, controller]);
  return <AuthContext.Provider value={controller}>{children}</AuthContext.Provider>;
}

export function useNativeAuth() {
  const controller = useContext(AuthContext);
  const snapshot = useSyncExternalStore(
    controller?.subscribe ?? noSubscription,
    controller?.getSnapshot ?? serverSnapshot,
    serverSnapshot,
  );
  return {
    ...snapshot,
    startGoogle:
      controller?.startGoogle ??
      (() => Promise.reject(new AuthError('AUTH_REQUEST_FAILED'))),
    startApple:
      controller?.startApple ??
      (() => Promise.reject(new AuthError('AUTH_REQUEST_FAILED'))),
  };
}
