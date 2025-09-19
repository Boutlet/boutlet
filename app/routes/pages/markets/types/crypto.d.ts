import type { useLoaderData } from 'react-router';

import type { loader } from '../crypto/crypto';

export type ClientAssetStat = Awaited<
  ReturnType<typeof useLoaderData<typeof loader>>['crypto']
>['assetStats']['items'][number];

export type ClientAsset = ClientAssetStat['asset'];
