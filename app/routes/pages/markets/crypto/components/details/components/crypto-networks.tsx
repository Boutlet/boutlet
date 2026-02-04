import { memo, useState } from 'react';

import { AssetType } from '~/common/constants';
import type { ClientAsset } from '~/common/types/client-data.types';
import NetworkIcon from '~/components/ui/network-icon';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  asset: ClientAsset;
}

export default memo(function CryptoNetworks({ asset }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <div
      className={cn('flex shrink-1 items-center justify-end', {
        '-ml-4': asset.networks.length > 4,
      })}
    >
      {asset.networks.length === 0 && asset.types.includes(AssetType.NATIVE) && (
        <div className="flex items-center gap-1">
          <NetworkIcon network={asset.slug} className="size-3.5 text-foreground/80" />
          <span className="text-[13px] leading-[13px]">
            {language === 'en'
              ? asset.name
              : language === 'ko'
                ? asset.nameKo
                : asset.nameJa}
          </span>
        </div>
      )}
      {asset.networks.length === 1 && (
        <div className="flex items-center gap-1">
          <NetworkIcon
            network={asset.networks[0]}
            className="size-4 text-foreground/80"
          />
          <span className="text-[13px] leading-[13px] tracking-tight">
            {t.networks[asset.networks[0]] ??
              (language === 'en'
                ? asset.name
                : language === 'ko'
                  ? asset.nameKo
                  : asset.nameJa)}
          </span>
        </div>
      )}
      {asset.networks.length > 1 && asset.networks.length < 6 && (
        <PreviewCard open={open} onOpenChange={setOpen}>
          <PreviewCardTrigger
            delay={200}
            onClick={() => setOpen(!open)}
            render={(props) => (
              <div className="flex items-center gap-1" {...props}>
                {asset.networks.map((network, i) => (
                  <NetworkIcon
                    key={i}
                    network={network}
                    className="size-4 min-w-0 text-foreground/80"
                    {...props}
                  />
                ))}
              </div>
            )}
          />
          <PreviewCardContent className="grid grid-cols-2 gap-2 p-4">
            {asset.networks.map((network, i) => (
              <div key={i} className="flex items-center gap-1">
                <NetworkIcon network={network} className="size-3.5 text-foreground/80" />
                <span className="text-[13px] leading-[13px]">
                  {t.networks[network] ?? network}
                </span>
              </div>
            ))}
          </PreviewCardContent>
        </PreviewCard>
      )}
      {asset.networks.length >= 6 && (
        <PreviewCard open={open} onOpenChange={setOpen}>
          <PreviewCardTrigger
            delay={200}
            onClick={() => setOpen(!open)}
            render={(props) => (
              <div className="flex items-center gap-1" {...props}>
                {asset.networks.slice(0, 4).map((network, i) => (
                  <NetworkIcon
                    key={i}
                    network={network}
                    className="size-4 min-w-0 text-foreground/80"
                    {...props}
                  />
                ))}
                <span
                  className="text-[10px] leading-[10px] tracking-tighter text-foreground/90 select-none"
                  {...props}
                >
                  +{asset.networks.length - 4}
                </span>
              </div>
            )}
          />
          <PreviewCardContent className="grid grid-cols-2 gap-2 p-4">
            {asset.networks.map((network, i) => (
              <div key={i} className="flex items-center gap-1">
                <NetworkIcon network={network} className="size-3.5 text-foreground/80" />
                <span className="text-[13px] leading-[13px]">
                  {t.networks[network] ?? network}
                </span>
              </div>
            ))}
          </PreviewCardContent>
        </PreviewCard>
      )}
    </div>
  );
});
