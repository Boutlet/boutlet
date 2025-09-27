// import AssetModel, { type SearchableAsset } from '~/.server/db/mongoose/models/asset';
// import { assetIndex } from '~/.server/lib/meilisearch';
import { env } from '~/.server/lib/utils';

export const loader = async () => {
  if (env('NODE_ENV') !== 'development') {
    return {};
  }

  // const data = await AssetModel().findOneAndUpdate(
  //   { symbol: 'FDUSD' },
  //   {
  //     $set: {
  //       // types: ['native', 'token'],
  //       // descriptionKo:
  //       //   '비트코인 캐시(BCH)는 2017년 비트코인에서 분리되었습니다. 큰 블록 크기로 빠르고 저렴한 수수료 거래를 목표로 합니다.',
  //       networks: ['ethereum', 'solana', 'arbitrum', 'sui', 'ton', 'bsc'],
  //       categories: ['layer-1', 'ai'],
  //       // tags: ['bitcoin-forked', 'utxo', 'mineable'],
  //     },
  //   },
  // );
  // console.log('data', data);

  // const searchable: SearchableAsset = {
  //   _id: data._id.toString(),
  //   types: data.types,
  //   networks: data.networks,
  //   categories: data.categories,
  //   tags: data.tags,
  // };
  // const result = await assetIndex.updateDocuments([searchable]);
  // console.log('result', result);

  return { status: 'ok' };
};
