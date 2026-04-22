import CopyCheck from '~/components/motion/icons/copy-check';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useClipboard from '~/hooks/use-clipboard';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { truncateString } from '~/lib/utils';

interface Props {
  address: string;
  className?: string;
}

export default function CopyAddress({ address, className }: Props) {
  const { t } = useRootLoaderData();
  const { copy, isCopied } = useClipboard(1500);

  return (
    <div className="flex items-center gap-1.5">
      <p className="block @5xl:hidden">{truncateString(address, 12, true)}</p>
      <p className="hidden @5xl:block">{address}</p>
      <Tooltip>
        <TooltipTrigger
          render={(props) => (
            <Button
              {...props}
              className={className}
              variant="ghost"
              size="icon-xs"
              onClick={() => copy(address)}
            >
              <CopyCheck className="" isCopied={isCopied} />
            </Button>
          )}
        />
        <TooltipContent>{t.words.copy}</TooltipContent>
      </Tooltip>
    </div>
  );
}

export function CopyDataUri({ uri, className }: { uri: string; className?: string }) {
  const { t } = useRootLoaderData();
  const { copy, isCopied } = useClipboard(1500);

  return (
    <div className="flex items-center gap-1.5">
      <Badge className="px-1.5 py-px" variant="outline">
        {uri.split(',')[0]}
      </Badge>
      <Tooltip>
        <TooltipTrigger
          render={(props) => (
            <Button
              {...props}
              className={className}
              variant="ghost"
              size="icon-xs"
              onClick={() => copy(uri)}
            >
              <CopyCheck className="" isCopied={isCopied} />
            </Button>
          )}
        />
        <TooltipContent>{t.words.copy}</TooltipContent>
      </Tooltip>
    </div>
  );
}
