import { memo, useState } from 'react';

import { AssetType } from '~/common/constants';
import NetworkIcon from '~/components/ui/network-icon';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

interface Props {
  crypto: CryptoAsset;
}

export default memo(function CryptoNetworks({ crypto }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <div
      className={cn('flex shrink items-center justify-end', {
        '-ml-4': crypto.asset.networks.length > 4,
      })}
    >
      {crypto.asset.networks.length === 0 &&
        crypto.asset.types.includes(AssetType.NATIVE) && (
          <div className="flex items-center gap-1">
            <NetworkIcon
              network={crypto.asset.slug}
              className="size-3.5 text-foreground/80"
            />
            <span className="text-[13px] leading-3.25">
              {language === 'en'
                ? crypto.asset.name
                : language === 'ko'
                  ? crypto.asset.nameKo
                  : crypto.asset.nameJa}
            </span>
          </div>
        )}
      {crypto.asset.networks.length === 1 && (
        <div className="flex items-center gap-1">
          <NetworkIcon
            network={crypto.asset.networks[0]}
            className="size-4 text-foreground/80"
          />
          <span className="text-[13px] leading-3.25 tracking-tight">
            {t.networks[crypto.asset.networks[0]] ??
              (language === 'en'
                ? crypto.asset.name
                : language === 'ko'
                  ? crypto.asset.nameKo
                  : crypto.asset.nameJa)}
          </span>
        </div>
      )}
      {crypto.asset.networks.length > 1 && crypto.asset.networks.length < 6 && (
        <PreviewCard open={open} onOpenChange={setOpen}>
          <PreviewCardTrigger
            delay={200}
            onClick={() => setOpen(!open)}
            render={(props) => (
              <div className="flex items-center gap-1" {...props}>
                {crypto.asset.networks.map((network, i) => (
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
            {crypto.asset.networks.map((network, i) => (
              <div key={i} className="flex items-center gap-1">
                <NetworkIcon network={network} className="size-3.5 text-foreground/80" />
                <span className="text-[13px] leading-3.25">
                  {t.networks[network] ?? network}
                </span>
              </div>
            ))}
          </PreviewCardContent>
        </PreviewCard>
      )}
      {crypto.asset.networks.length >= 6 && (
        <PreviewCard open={open} onOpenChange={setOpen}>
          <PreviewCardTrigger
            delay={200}
            onClick={() => setOpen(!open)}
            render={(props) => (
              <div className="flex items-center gap-1" {...props}>
                {crypto.asset.networks.slice(0, 4).map((network, i) => (
                  <NetworkIcon
                    key={i}
                    network={network}
                    className="size-4 min-w-0 text-foreground/80"
                    {...props}
                  />
                ))}
                <span
                  className="text-[10px] leading-2.5 tracking-tighter text-foreground/90 select-none"
                  {...props}
                >
                  +{crypto.asset.networks.length - 4}
                </span>
              </div>
            )}
          />
          <PreviewCardContent className="grid grid-cols-2 gap-2 p-4">
            {crypto.asset.networks.map((network, i) => (
              <div key={i} className="flex items-center gap-1">
                <NetworkIcon network={network} className="size-3.5 text-foreground/80" />
                <span className="text-[13px] leading-3.25">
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
