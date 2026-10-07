import { BellIcon } from 'lucide-react';

import { Button } from '~/components/ui/primitives/button';
import { uiLanguage } from '~/lib/i18n';
import en from '~/locales/en/notifications/push.json';
import ja from '~/locales/ja/notifications/push.json';
import ko from '~/locales/ko/notifications/push.json';

import { useNativePush } from './native-push-provider';

const copies = { en, ja, ko };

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
  const enabled = snapshot.preferences?.some((item) => item.mobilePushEnabled) === true;
  const denied = snapshot.native?.permissionStatus === 'DENIED';
  const unavailable = snapshot.native?.supported === false;
  return (
    <section
      aria-label={copy.title}
      className="rounded-2xl border border-border-subtle p-4 t:p-5"
    >
      <div className="flex items-start gap-3">
        <BellIcon
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-muted-foreground"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-sm font-semibold">{copy.title}</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {unavailable
              ? copy.unavailable
              : denied
                ? copy.denied
                : enabled
                  ? copy.enabled
                  : copy.description}
          </p>
          {snapshot.error && (
            <p role="alert" className="text-sm text-danger-text">
              {copy.error}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {snapshot.preferences ? (
              <Button
                size="sm"
                appearance={enabled ? 'outline' : 'solid'}
                tone={enabled ? 'neutral' : 'brand'}
                loading={snapshot.busy}
                disabled={snapshot.busy || (unavailable && !enabled)}
                onClick={() => void controller.setEnabled(!enabled)}
              >
                {enabled ? copy.disable : copy.enable}
              </Button>
            ) : (
              <Button
                size="sm"
                appearance="outline"
                tone="neutral"
                onClick={() => controller.sync()}
              >
                {snapshot.error ? copy.retry : copy.loading}
              </Button>
            )}
            {denied && (
              <Button
                size="sm"
                appearance="outline"
                tone="neutral"
                onClick={() => controller.openSettings()}
              >
                {copy.openSettings}
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
