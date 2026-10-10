import { useNativeShell } from '~/components/domain/native-shell-provider';
import { NotificationIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { uiLanguage } from '~/lib/i18n';
import en from '~/locales/en/notifications/push.json';
import ja from '~/locales/ja/notifications/push.json';
import ko from '~/locales/ko/notifications/push.json';

import { useNativePush } from './native-push-provider';

const copies = { en, ja, ko };

/** A confirmed OFF preference can direct the user to native setup without requesting permission here. */
export function NativePushSetupPrompt({
  language,
  viewerId,
}: {
  language: string;
  viewerId: string;
}) {
  const shell = useNativeShell();
  const { controller, snapshot } = useNativePush();
  if (
    !shell.available ||
    !controller ||
    !snapshot.available ||
    snapshot.viewerId !== viewerId ||
    !snapshot.preferences ||
    snapshot.preferences.some((preference) => preference.mobilePushEnabled)
  )
    return null;
  const copy = copies[uiLanguage(language)];
  return (
    <section
      aria-label={copy.title}
      aria-busy={snapshot.busy || undefined}
      className="rounded-2xl border border-border-subtle bg-surface p-4 t:p-5"
    >
      <div className="flex items-start gap-3">
        <NotificationIcon
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-brand"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-sm font-semibold">{copy.title}</h2>
          <p className="text-sm leading-6 text-muted-foreground">{copy.description}</p>
          <Button
            size="sm"
            className="h-11"
            disabled={snapshot.busy}
            onClick={() => shell.open('push-settings')}
          >
            {copy.setupAction}
          </Button>
        </div>
      </div>
    </section>
  );
}
