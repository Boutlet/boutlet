import { memo } from 'react';

import { useLanguage } from '~/hooks/use-language';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface Props {
  crypto: CryptoAsset;
}

export default memo(function CryptoDesc({ crypto }: Props) {
  const { t } = useCryptoLoaderData();
  const [language] = useLanguage();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {crypto.asset.categories.map((category) => (
          <span
            key={category}
            className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70"
          >
            {t.categories[category] || category}
          </span>
        ))}
        {crypto.asset.tags.map((tag) => (
          <span
            key={tag}
            className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70"
          >
            {t.tags[tag] || tag}
          </span>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {language === 'en'
          ? crypto.asset.description
          : language === 'ko'
            ? crypto.asset.descriptionKo
            : crypto.asset.descriptionJa}
      </p>
    </div>
  );
});
