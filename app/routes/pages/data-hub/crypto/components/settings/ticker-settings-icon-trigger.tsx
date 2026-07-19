import Settings from '~/components/svg/settings.svg?react';
import { Button } from '~/components/ui/button';
import { SheetTrigger } from '~/components/ui/sheet';
import { cn } from '~/lib/utils';

import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';

interface Props {
  className?: string;
}

export default function TickerSettingsIconTrigger({ className }: Props) {
  const { t } = useCryptoLoaderData();

  return (
    <SheetTrigger
      render={(props) => (
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={t.words.settings}
          className={cn(
            'size-6.5 text-muted-foreground @2xl:size-8 [&_svg:not([class*="size-"])]:size-4 @2xl:[&_svg:not([class*="size-"])]:size-4',
            className,
          )}
          {...props}
        >
          <Settings />
        </Button>
      )}
    />
  );
}
