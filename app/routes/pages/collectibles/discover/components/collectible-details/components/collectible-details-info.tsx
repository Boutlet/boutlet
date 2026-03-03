import { Language } from '~/common/config';
import { CollectibleType } from '~/common/constants';
import AccountAddress from '~/components/ui/account-address';
import MarkDown from '~/components/ui/mark-down';
import NetworkIcon from '~/components/ui/network-icon';
import { Skeleton } from '~/components/ui/skeleton';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import type { Collectible } from '~/lib/warehouse/types/collectibles/warehouse-collectibles.types';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

interface Props {
  isLoading: boolean;
  collectible?: Collectible;
  collection?: Collection;
}

export default function CollectibleDetailsInfo({
  isLoading,
  collectible,
  collection,
}: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const [translatedDesc, translateLoading] = useCachedTranslate(
    collectible?.description ?? collection?.description ?? '',
    language !== Language.EN && language,
  );

  if (!collectible) return null;
  return (
    <div className="space-y-8 pt-4">
      <div className="space-y-2 px-2">
        <div className="flex justify-between">
          <h6 className="text-sm tracking-tight text-secondary-foreground">
            {t.words.networks}
          </h6>
          <div className="flex items-center gap-2">
            <NetworkIcon className="size-4" network={collectible?.network} />
            <p>{t.networks[collectible?.network]}</p>
          </div>
        </div>
        {collectible?.type !== CollectibleType.ORDINALS && (
          <div className="flex justify-between">
            <h6 className="text-sm tracking-tight text-secondary-foreground">
              {t.words.contract}
            </h6>
            <AccountAddress address={collectible?.contract?.address} />
          </div>
        )}
        <div className="flex justify-between">
          <h6 className="text-sm tracking-tight text-secondary-foreground">
            {t.words.standard}
          </h6>
          <p>
            {collectible?.type === CollectibleType.EVM_NFT
              ? 'NFT (ERC-721)'
              : t.words.ordinals}
          </p>
        </div>
        {collectible?.type !== CollectibleType.ORDINALS && (
          <div className="flex justify-between">
            <h6 className="text-sm tracking-tight text-secondary-foreground">
              {t.words.tokenId}
            </h6>
            <p>{collectible?.itemId}</p>
          </div>
        )}
        {collectible?.type === CollectibleType.ORDINALS && (
          <div className="flex justify-between">
            <h6 className="text-sm tracking-tight text-secondary-foreground">
              {t.words.ordNumber}
            </h6>
            <p>{collectible?.itemNumber}</p>
          </div>
        )}
        {collectible?.type === CollectibleType.ORDINALS && (
          <div className="flex justify-between">
            <h6 className="text-sm tracking-tight text-secondary-foreground">
              {t.words.ordId}
            </h6>
            <AccountAddress address={collectible?.itemId} />
          </div>
        )}
      </div>
      <div>
        {(isLoading || translateLoading || !collectible) && (
          <div className="pt-4">
            <Skeleton className="mb-2 h-4 w-4/5" />
            <Skeleton className="mb-4 h-4 w-2/5" />
            <Skeleton className="mb-2 h-4 w-5/5" />
            <Skeleton className="mb-4 h-4 w-3/5" />
            <Skeleton className="mb-4 h-4 w-1/5" />
          </div>
        )}
        <MarkDown
          className="text-secondary-foreground"
          content={!isLoading && translatedDesc ? translatedDesc : ''}
        />
      </div>
    </div>
  );
}
