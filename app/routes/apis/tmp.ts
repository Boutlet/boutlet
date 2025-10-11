// import AssetModel, { type SearchableAsset } from '~/.server/db/mongoose/models/asset';
// import SocialModel from '~/.server/db/mongoose/models/social';
// import prisma from '~/.server/db/prisma/prisma';
// import prisma from '~/.server/db/prisma/prisma';
// import { socialIndex } from '~/.server/lib/meilisearch';
// import prisma from '~/.server/db/prisma/prisma';
import { env } from '~/.server/lib/utils';

export const loader = async () => {
  if (env('NODE_ENV') !== 'development') {
    return {};
  }

  // await resetAgents();

  // await assetIndex.deleteDocuments(
  //   meiliSocials.hits.map((s) => (s as { _id: string })._id),
  // );
  // await prisma.social.deleteMany({
  //   where: {
  //     docId: {
  //       in: pgSocials.map((s) => s.docId),
  //     },
  //   },
  // });
  // await SocialModel().deleteMany({
  //   _id: { $in: pgSocials.map((s) => s.docId) },
  // });

  // await prisma.user.create({
  //   data: {
  //     email: `test${Date.now()}@example.com`,
  //     name: `Test User ${Date.now()}`,
  //   },
  // });

  // const users = await prisma.user.findMany();
  // console.log('users', users.length);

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

  // const data = await AssetModel().findOne({
  //   symbol: 'ALPINE',
  // });
  // console.log('data', data);

  // const searchable: SearchableAsset = {
  //   _id: data._id.toString(),
  //   volumeListingUsd24h: 10,
  // };
  // const result = await assetIndex.updateDocuments([searchable]);
  // console.log('result', result);

  return { status: 'ok' };
};

// const resetSocials = async () => {
//   const meiliSocials = await socialIndex.search('', {
//     filter: `type = post`,
//     limit: 1000,
//   });
//   console.log('meiliSocials', meiliSocials.hits);
//   const socials = await SocialModel().find({
//     _id: { $in: meiliSocials.hits.map((s) => (s as { _id: string })._id) },
//   });
//   console.log('socials', socials.length);

//   for (const hit of meiliSocials.hits) {
//     await SocialModel().findOneAndDelete({ _id: hit._id });
//     await prisma.social.delete({
//       where: {
//         docId: hit._id,
//       },
//     });
//     await socialIndex.deleteDocuments([(hit as { _id: string })._id]);
//     console.log('delete', (hit as { _id: string })._id);
//     continue;
//   }
// };

// const resetAgents = async () => {
//   await prisma.user.deleteMany({
//     where: {
//       kind: 'agent',
//     },
//   });
// };
