import { BellIcon } from 'lucide-react';

import { Button } from '~/components/ui/primitives/button';
import { uiLanguage } from '~/lib/i18n';
import en from '~/locales/en/notifications/push.json';
import ja from '~/locales/ja/notifications/push.json';
import ko from '~/locales/ko/notifications/push.json';

import { useNativePush } from './native-push-provider';

const copies = { en, ja, ko };
const touchButtonClassName = 'h-11 d:h-8';

/** Browser and older App builds have no push capability and show no permission prompt/UI. */
export function PushSettings({
  language,
  viewerId,
}: {
  language: string;
  viewerId: string;
}) {
  const { controller, snapshot } = useNativePush();
  if (!snapshot.available || snapshot.viewerId !== viewerId || !controller) return null;
  const copy = copies[uiLanguage(language)];
  const native = snapshot.native;
  const enabled = snapshot.preferences?.some((item) => item.mobilePushEnabled) === true;
  const denied = native?.permissionStatus === 'DENIED';
  const unavailable = native?.supported === false;
  const hasError = snapshot.error || !!native?.error;
  const permissionAllowed =
    !!native && ['GRANTED', 'PROVISIONAL', 'EPHEMERAL'].includes(native.permissionStatus);
  const needsPermission = native?.permissionStatus === 'NOT_DETERMINED';
  const awaitingState =
    !snapshot.preferences ||
    !native ||
    native.permissionStatus === 'UNKNOWN' ||
    (enabled && permissionAllowed && !native.expoToken);
  // This describes the receiving preference and native readiness, not a delivery guarantee.
  const compact =
    !!snapshot.preferences &&
    native?.supported === true &&
    permissionAllowed &&
    (!enabled || !!native.expoToken) &&
    !hasError;

  if (compact) {
    return (
      <section
        aria-label={copy.title}
        aria-busy={snapshot.busy || undefined}
        className="flex min-h-11 items-center gap-3 d:px-5"
      >
        <BellIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <p
          role="status"
          className="min-w-0 flex-1 truncate text-sm text-muted-foreground"
        >
          {snapshot.busy
            ? copy.loading
            : enabled
              ? copy.enabledState
              : copy.disabledState}
        </p>
        <Button
          size="sm"
          appearance="ghost"
          tone="neutral"
          className={touchButtonClassName}
          aria-label={enabled ? copy.disable : copy.enable}
          loading={snapshot.busy}
          disabled={snapshot.busy}
          onClick={() => void controller.setEnabled(!enabled)}
        >
          {enabled ? copy.disableShort : copy.enableShort}
        </Button>
      </section>
    );
  }

  const description = unavailable
    ? copy.unavailable
    : denied
      ? copy.denied
      : awaitingState || snapshot.busy
        ? copy.loading
        : needsPermission
          ? copy.description
          : null;
  const canEnable =
    !!snapshot.preferences &&
    !unavailable &&
    !denied &&
    !awaitingState &&
    (!enabled || needsPermission);

  return (
    <section
      aria-label={copy.title}
      aria-busy={snapshot.busy || (awaitingState && !hasError) || undefined}
      className="rounded-2xl border border-border-subtle p-4 t:p-5"
    >
      <div className="flex items-start gap-3">
        <BellIcon
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-muted-foreground"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-sm font-semibold">{copy.title}</h2>
          {description && (
            <p className="text-sm leading-6 text-muted-foreground">{description}</p>
          )}
          {hasError && (
            <p role="alert" className="text-sm text-danger-text">
              {copy.error}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {denied && (
              <Button
                size="sm"
                appearance="outline"
                tone="neutral"
                className={touchButtonClassName}
                disabled={snapshot.busy}
                onClick={() => controller.openSettings()}
              >
                {copy.openSettings}
              </Button>
            )}
            {canEnable && (
              <Button
                size="sm"
                className={touchButtonClassName}
                loading={snapshot.busy}
                disabled={snapshot.busy}
                onClick={() => void controller.setEnabled(true)}
              >
                {copy.enable}
              </Button>
            )}
            {(hasError || awaitingState) && (
              <Button
                size="sm"
                appearance="outline"
                tone="neutral"
                className={touchButtonClassName}
                disabled={snapshot.busy}
                onClick={() => controller.sync()}
              >
                {copy.retry}
              </Button>
            )}
            {snapshot.preferences && enabled && (
              <Button
                size="sm"
                appearance="outline"
                tone="neutral"
                className={touchButtonClassName}
                loading={snapshot.busy}
                disabled={snapshot.busy}
                onClick={() => void controller.setEnabled(false)}
              >
                {copy.disable}
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
