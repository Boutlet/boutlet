import { memo } from 'react';

import { AssetType } from '~/common/constants';
import NetworkIcon from '~/components/ui/network-icon';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import type { ClientAsset } from '~/routes/pages/markets/types/crypto';

interface Props {
  asset: ClientAsset;
}

export default memo(function CryptoNetworks({ asset }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();

  return (
    <div
      className={cn('flex max-w-26 shrink-1 flex-wrap justify-end gap-1', {
        '-ml-4': asset.networks.length > 4,
        '-ml-6': asset.networks.length > 5,
      })}
    >
      {asset.networks.length === 0 && asset.types.includes(AssetType.NATIVE) && (
        <div className="flex items-center gap-1">
          <NetworkIcon network={asset.slug} className="size-3.5 text-foreground/80" />
          <span className="text-[13px] leading-[13px]">
            {language === 'ko' ? asset.nameKo : asset.name}
          </span>
        </div>
      )}
      {asset.networks.length === 1 && (
        <div className="flex items-center gap-0.5">
          <NetworkIcon
            network={asset.networks[0]}
            className="size-3.5 text-foreground/80"
          />
          <span className="text-[13px] leading-[13px] tracking-tight">
            {t.networks[asset.networks[0]] ??
              (language === 'ko' ? asset.nameKo : asset.name)}
          </span>
        </div>
      )}
      {asset.networks.length > 1 && (
        <TooltipProvider>
          {asset.networks.map((network, i) => (
            <Tooltip key={i}>
              <TooltipTrigger>
                <NetworkIcon
                  key={i}
                  network={network}
                  className="size-3.5 min-w-0 text-foreground/80"
                />
              </TooltipTrigger>
              <TooltipContent>
                {t.networks[network] ?? (language === 'ko' ? asset.nameKo : asset.name)}
              </TooltipContent>
            </Tooltip>
          ))}
        </TooltipProvider>
      )}
    </div>
  );
});
