import { Link } from 'react-router';

import { ComposeIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

export function ComposePostButton({ channelSlug }: { channelSlug?: string }) {
  const ui = useUiTranslation();
  const to = channelSlug
    ? `/compose?${new URLSearchParams({ channelSlug })}`
    : '/compose';
  return (
    <Button
      nativeButton={false}
      render={<Link to={to} />}
      appearance="outline"
      tone="neutral"
      size="md"
      className="shrink-0"
    >
      <ComposeIcon className="size-4" />
      {ui('editor.writeAPost_b22f3')}
    </Button>
  );
}
