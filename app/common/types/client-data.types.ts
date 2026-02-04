import type { useLoaderData } from 'react-router';

import type { defaultLoader } from '~/.server/controllers/default.controller';
import type { loader as collectiblesLoader } from '~/routes/apis/collectibles/collectibles';
import type { loader as collectionListLoader } from '~/routes/apis/collectibles/collection-list';
import type { loader as tickersListLoader } from '~/routes/apis/exchanges/ticker-list';
import type { loader as assetStatsListLoader } from '~/routes/apis/markets/asset-stat-list';
import type { loader as commentsListLoader } from '~/routes/apis/socials/comment-list';
import type {
  loader as newsListLoader,
  loader as socialListLoader,
} from '~/routes/apis/socials/social-list';

import type { ServerException } from './common.types';

export type LoaderReturnType<T> = Exclude<
  ReturnType<typeof useLoaderData<T>>,
  { error: ServerException }
>;

export type ClientCollectible = LoaderReturnType<
  typeof collectiblesLoader
>['items'][number];

export type ClientCollection = LoaderReturnType<
  typeof collectionListLoader
>['items'][number];

export type ClientTicker = LoaderReturnType<typeof tickersListLoader>['items'][number];

export type ClientAssetStat = LoaderReturnType<
  typeof assetStatsListLoader
>['items'][number];

export type ClientAsset = LoaderReturnType<
  typeof assetStatsListLoader
>['items'][number]['asset'];

export type ClientSocial = LoaderReturnType<typeof socialListLoader>['items'][number];

export type ClientNews = LoaderReturnType<typeof newsListLoader>['items'][number];

export type ClientSocialDraft = Awaited<
  LoaderReturnType<typeof defaultLoader>['socialDraft']
>['social'];

export type ClientPaywallContent = Awaited<
  LoaderReturnType<typeof defaultLoader>['socialDraft']
>['paywallContents'][number];

export type ClientComment = LoaderReturnType<typeof commentsListLoader>['items'][number];
