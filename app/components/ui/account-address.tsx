import type { Network } from '~/common/network';
import useClipboard from '~/hooks/use-clipboard';
import useRootLoaderData from '~/hooks/use-root-loader-data';

import CopyCheck from '../motion/icons/copy-check';
import { Badge } from './badge';
import { Button } from './button';
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from './preview-card';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

interface Props {
  address: string;
  network?: Network;
}

export default function AccountAddress({ address }: Props) {
  const { t } = useRootLoaderData();
  const { copy, isCopied } = useClipboard(1500);

  return (
    <PreviewCard>
      <PreviewCardTrigger
        delay={200}
        render={(props) => (
          <Badge variant="outline" {...props}>
            {address.substring(0, 6)}
          </Badge>
        )}
      />
      <PreviewCardContent className="flex w-auto items-center gap-2">
        <p className="text-xs">{address}</p>
        <Tooltip>
          <TooltipTrigger
            onClick={() => copy(address)}
            render={(props) => (
              <Button variant="ghost" size="icon-xs" {...props}>
                <CopyCheck className="" isCopied={isCopied} />
              </Button>
            )}
          />
          <TooltipContent>{t.words.copy}</TooltipContent>
        </Tooltip>
      </PreviewCardContent>
    </PreviewCard>
  );
}
