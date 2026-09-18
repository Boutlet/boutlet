import { Link } from 'react-router';

import { ComposeIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';

export function ComposePostButton({ channelSlug }: { channelSlug?: string }) {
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
      글쓰기
    </Button>
  );
}
