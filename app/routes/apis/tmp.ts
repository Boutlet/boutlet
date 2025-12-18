import AssetModel from '~/.server/db/mongoose/models/asset';
import { assetIndex } from '~/.server/lib/meilisearch';
import { env } from '~/.server/lib/utils';

export const loader = async () => {
  if (env('NODE_ENV') !== 'development') {
    return {};
  }

  await deleteAsset('68ba5aa33f77bdd05f709c96');

  // await deleteSocial('68f0c699c99ccd6bb4407ce7');
  // await deleteUserAndSocials('cmgqh8f1y0000ms101cjtc4u9');
  // await resetSocials();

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
//     // await prisma.social.delete({
//     //   where: {
//     //     docId: hit._id,
//     //   },
//     // });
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

// const deleteUserAndSocials = async (userId: string) => {
//   const user = await prisma.user.findUnique({
//     where: { id: userId },
//   });
//   if (!user) {
//     console.log('User not found');
//     return;
//   }

//   const socials = await prisma.social.findMany({
//     where: {
//       authorId: user.id,
//     },
//   });

//   for (const social of socials) {
//     await SocialModel().findOneAndDelete({ _id: social.docId });
//     await socialIndex.deleteDocuments([social.docId]);
//     await prisma.social.delete({
//       where: { id: social.id },
//     });
//     console.log('Deleted social', social.id);
//   }

//   await prisma.user.delete({
//     where: { id: user.id },
//   });
//   console.log('Deleted user', user.id);
// };

// const deleteSocial = async (docId: string) => {
//   const social = await prisma.social.findUnique({
//     where: { docId },
//   });

//   if (!social) {
//     console.log('Social not found');
//     return;
//   }

//   const isDeleted = await SocialModel().updateOne(
//     { _id: social.docId },
//     { $set: { visibility: false } },
//   );
//   console.log('isDeleted', isDeleted);

//   await socialIndex.updateDocuments([{ _id: social.docId, visibility: false }]);

//   await prisma.social.update({
//     where: { id: social.id },
//     data: { visibility: false },
//   });
//   console.log('Updated MeiliSearch index for social', social.docId);
// };

const deleteAsset = async (docId: string) => {
  const asset = await AssetModel().findById(docId);
  if (!asset) {
    console.log('Asset not found');
    return;
  }

  const isDeleted = await AssetModel().updateOne(
    { _id: asset._id },
    { $set: { visibility: false } },
  );
  console.log('isDeleted', isDeleted);

  await assetIndex.updateDocuments([{ _id: asset._id.toString(), visibility: false }]);
  // await assetIndex.deleteDocuments([asset._id.toString()]);
  // await AssetStatModel().deleteMany({ asset: asset._id });
  // await AssetModel().deleteOne({ _id: asset._id });
  console.log('Deleted asset from MongoDB', asset._id);
};
