import { Mail } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import GoogleIcon from '~/components/svg/oauth/google-color.svg?react';
// import NaverIcon from '~/components/svg/oauth/naver.svg?react';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { OTPField, OTPFieldInput } from '~/components/ui/primitives/otp-field';
import {
  AuthError,
  type AuthLanguage,
  type EmailCodeChallenge,
  type OAuthProvider,
  sendEmailCode,
  startOAuth,
  verifyEmailCode,
} from '~/lib/auth/auth.api';
import { throwIfAborted } from '~/lib/fetch';

import { AppleLogo } from './apple-logo';
import { type LoginCopy, loginCopy } from './login-copy';

export const loginApi = {
  sendEmailCode,
  verifyEmailCode,
  startOAuth,
};
type Challenge = EmailCodeChallenge & { expiresAt: number };
type Busy = 'send' | 'verify' | OAuthProvider | 'apple' | null;

function errorText(error: unknown, copy: LoginCopy) {
  if (!(error instanceof AuthError)) return copy.requestFailed;
  switch (error.code) {
    case 'APPLE_PUBLIC_EMAIL_REQUIRED':
      return copy.applePublicEmailRequired;
    case 'EMAIL_CODE_INVALID':
      return copy.invalidCode;
    case 'EMAIL_CODE_EXPIRED':
      return copy.expired;
    case 'EMAIL_CODE_LOCKED':
      return copy.locked;
    case 'EMAIL_CODE_RATE_LIMITED':
      return copy.rateLimited;
    case 'EMAIL_CODE_SEND_FAILED':
      return copy.sendFailed;
    case 'AUTH_FORBIDDEN':
      return copy.forbidden;
    case 'AUTH_ACCOUNT_LINK_REQUIRED':
      return copy.linkedMethodRequired;
    case 'AUTH_INVALID_INPUT':
      return copy.invalidInput;
    case 'AUTH_REQUEST_TIMEOUT':
      return copy.requestTimedOut;
    case 'AUTH_INVALID_RESPONSE':
      return copy.invalidResponse;
    default:
      return copy.requestFailed;
  }
}

export function LoginForm({
  language,
  allowOAuth = true,
  allowApple = false,
  onNativeGoogle,
  onNativeApple,
  onBusyChange,
  onAuthenticated,
  api = loginApi,
}: {
  language: string;
  /** Native Google is shown only when the app advertises support. */
  allowOAuth?: boolean;
  /** Apple is native-only and requires an explicit iOS app capability. */
  allowApple?: boolean;
  /** Native login owns the WebView session completion and subsequent navigation. */
  onNativeGoogle?: (returnPath: string, signal: AbortSignal) => Promise<void>;
  onNativeApple?: (returnPath: string, signal: AbortSignal) => Promise<void>;
  onBusyChange?: (busy: boolean) => void;
  onAuthenticated: (redirect: string) => Promise<void>;
  /** Lets the development preview exercise the flow without sending email. */
  api?: typeof loginApi;
}) {
  const copy = loginCopy(language);
  const [email, setEmail] = useState('');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const requestRef = useRef<AbortController | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const emailId = useId();
  const codeLabelId = useId();
  const codeId = useId();
  const errorId = useId();
  const remaining = Math.max(0, Math.ceil(((challenge?.expiresAt ?? 0) - now) / 1000));
  const resendWait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (!challenge && !resendAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [challenge, resendAt]);
  useEffect(() => () => requestRef.current?.abort(), []);
  useEffect(() => {
    if (challenge) codeRef.current?.focus({ preventScroll: true });
    else emailRef.current?.focus({ preventScroll: true });
  }, [challenge]);

  const begin = (next: Busy) => {
    if (requestRef.current) return null;
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(next);
    onBusyChange?.(true);
    setError(null);
    return controller;
  };
  const finish = (controller: AbortController) => {
    if (requestRef.current !== controller) return;
    requestRef.current = null;
    if (!controller.signal.aborted) {
      setBusy(null);
      onBusyChange?.(false);
    }
  };
  const fail = (err: unknown) => {
    setError(errorText(err, copy));
    if (err instanceof AuthError && err.retryAfter) {
      setResendAt(Date.now() + err.retryAfter * 1000);
      setNow(Date.now());
    }
  };
  const send = async () => {
    if (!email.trim() || Date.now() < resendAt) return;
    const controller = begin('send');
    if (!controller) return;
    try {
      const result = await api.sendEmailCode(
        {
          email,
          lang: (['ja', 'ko'].includes(language) ? language : 'en') as AuthLanguage,
          finalRedirect: `${window.location.pathname}${window.location.search}${window.location.hash}`,
        },
        controller.signal,
      );
      throwIfAborted(controller.signal);
      const receivedAt = Date.now();
      setEmail(result.email);
      setChallenge({ ...result, expiresAt: receivedAt + result.expiresIn * 1000 });
      setResendAt(receivedAt + result.resendAfter * 1000);
      setNow(receivedAt);
      setCode('');
      setLocked(false);
    } catch (err) {
      if (!controller.signal.aborted) fail(err);
    } finally {
      finish(controller);
    }
  };
  const verify = async (value: string) => {
    if (
      !challenge ||
      locked ||
      Date.now() >= challenge.expiresAt ||
      !/^[0-9]{6}$/.test(value)
    )
      return;
    const controller = begin('verify');
    if (!controller) return;
    try {
      const result = await api.verifyEmailCode(
        {
          email: challenge.email,
          requestId: challenge.requestId,
          code: value,
        },
        controller.signal,
      );
      throwIfAborted(controller.signal);
      await onAuthenticated(result.redirect);
    } catch (err) {
      if (!controller.signal.aborted) {
        fail(err);
        setCode('');
        if (
          err instanceof AuthError &&
          ['EMAIL_CODE_LOCKED', 'EMAIL_CODE_EXPIRED'].includes(err.code)
        )
          setLocked(true);
        codeRef.current?.focus({ preventScroll: true });
      }
    } finally {
      finish(controller);
    }
  };
  const oauth = async (provider: OAuthProvider) => {
    const controller = begin(provider);
    if (!controller) return;
    try {
      if (provider === 'google' && onNativeGoogle) {
        await onNativeGoogle(
          `${window.location.pathname}${window.location.search}${window.location.hash}`,
          controller.signal,
        );
        throwIfAborted(controller.signal);
        return;
      }
      const redirect = await api.startOAuth(
        provider,
        window.location.href,
        controller.signal,
      );
      throwIfAborted(controller.signal);
      window.location.assign(redirect);
    } catch (err) {
      if (!controller.signal.aborted) fail(err);
    } finally {
      finish(controller);
    }
  };
  const apple = async () => {
    // Apple never falls through to the browser's Google/Naver OAuth endpoint.
    if (!onNativeApple) return;
    const controller = begin('apple');
    if (!controller) return;
    try {
      await onNativeApple(
        `${window.location.pathname}${window.location.search}${window.location.hash}`,
        controller.signal,
      );
      throwIfAborted(controller.signal);
    } catch (err) {
      if (!controller.signal.aborted) fail(err);
    } finally {
      finish(controller);
    }
  };

  return (
    <div className="w-full space-y-5">
      {challenge ? (
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void verify(code);
          }}
        >
          <div className="space-y-2 text-center">
            <h2 id={codeLabelId} className="text-lg font-semibold">
              {copy.codeTitle}
            </h2>
            <p className="text-sm text-muted-foreground">{copy.codeDescription}</p>
            <p className="text-sm font-medium break-all">{challenge.email}</p>
          </div>
          <label htmlFor={codeId} className="sr-only">
            {copy.code}
          </label>
          <OTPField
            id={codeId}
            length={6}
            value={code}
            validationType="numeric"
            autoComplete="one-time-code"
            readOnly={!!busy}
            disabled={locked || remaining === 0}
            aria-labelledby={codeLabelId}
            aria-describedby={error ? errorId : undefined}
            onValueChange={(value) => {
              setCode(value);
              setError(null);
            }}
            onValueComplete={(value) => void verify(value)}
            className="mx-auto [--otp-gap:0.375rem] [--otp-slot-size:clamp(1.75rem,9vw,2.5rem)]"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <OTPFieldInput
                key={index}
                ref={index === 0 ? codeRef : undefined}
                aria-label={index === 0 ? undefined : `${copy.code} ${index + 1}/6`}
              />
            ))}
          </OTPField>
          <p className="text-center text-xs text-muted-foreground tabular-nums">
            {remaining
              ? `${copy.expires} ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`
              : copy.expired}
          </p>
          <Button
            type="submit"
            className="h-11 w-full"
            loading={busy === 'verify'}
            disabled={!!busy || locked || !remaining || code.length !== 6}
          >
            {copy.verify}
          </Button>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              appearance="ghost"
              tone="neutral"
              size="sm"
              disabled={!!busy || resendWait > 0}
              loading={busy === 'send'}
              onClick={() => void send()}
            >
              {resendWait > 0 ? `${resendWait}${copy.resendWait}` : copy.resend}
            </Button>
            <Button
              type="button"
              appearance="ghost"
              tone="neutral"
              size="sm"
              disabled={!!busy}
              onClick={() => {
                setChallenge(null);
                setCode('');
                setError(null);
                setLocked(false);
              }}
            >
              {copy.changeEmail}
            </Button>
          </div>
        </form>
      ) : (
        <>
          {(allowOAuth || (allowApple && onNativeApple)) && (
            <>
              <div className="space-y-3">
                {allowOAuth && (
                  <Button
                    type="button"
                    appearance="outline"
                    tone="neutral"
                    className="h-11 w-full"
                    disabled={!!busy}
                    loading={busy === 'google'}
                    onClick={() => void oauth('google')}
                  >
                    <GoogleIcon aria-hidden="true" className="size-6" />
                    {copy.google}
                  </Button>
                )}
                {allowApple && onNativeApple && (
                  <Button
                    type="button"
                    appearance="outline"
                    tone="neutral"
                    className="h-11 w-full border-black bg-black text-white hover:bg-black/90 dark:border-white dark:bg-white dark:text-black dark:hover:bg-white/90"
                    disabled={!!busy}
                    loading={busy === 'apple'}
                    onClick={() => void apple()}
                  >
                    <AppleLogo />
                    {copy.apple}
                  </Button>
                )}
                {/* <Button
                  type="button"
                  className="h-11 w-full border-transparent bg-[#09aa5c] text-white hover:bg-[#089952]"
                  disabled={!!busy}
                  loading={busy === 'naver'}
                  onClick={() => void oauth('naver')}
                >
                  <NaverIcon aria-hidden="true" className="size-6" />
                  {copy.naver}
                </Button> */}
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span aria-hidden="true" className="h-px flex-1 bg-border" />
                {copy.orEmail}
                <span aria-hidden="true" className="h-px flex-1 bg-border" />
              </div>
            </>
          )}
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <label htmlFor={emailId} className="sr-only">
              {copy.email}
            </label>
            <Input
              ref={emailRef}
              id={emailId}
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setCode('');
                setError(null);
              }}
              placeholder={copy.emailPlaceholder}
              readOnly={!!busy}
              aria-describedby={error ? errorId : undefined}
              className="h-11"
            />
            <Button
              type="submit"
              appearance="outline"
              tone="neutral"
              className="h-11 w-full"
              disabled={!!busy || !email.trim() || resendWait > 0}
              loading={busy === 'send'}
            >
              <Mail aria-hidden="true" />
              {resendWait > 0 ? `${resendWait}${copy.resendWait}` : copy.send}
            </Button>
          </form>
        </>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-center text-sm text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
