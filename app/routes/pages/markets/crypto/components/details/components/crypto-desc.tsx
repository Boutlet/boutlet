import { memo } from 'react';

import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

interface Props {
  crypto: ClientAssetStat;
}

export default memo(function CryptoDesc({ crypto }: Props) {
  return (
    <div>
      <p className="mt-2 text-sm text-muted-foreground">{crypto.asset.descriptionKo}</p>
    </div>
  );
});
