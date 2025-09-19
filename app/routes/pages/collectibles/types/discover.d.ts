import type { useLoaderData } from 'react-router';

import type { loader as ActivityListLoader } from '~/routes/apis/collectibles/activity-list';
import type { loader as CollectionLoader } from '~/routes/apis/collectibles/collection';

import type { loader } from '../discover/discover';

export type ClientCollectible = Awaited<
  ReturnType<typeof useLoaderData<typeof loader>>['collectibles']
>['items'][number];

export type ClientCollection = Exclude<
  Awaited<ReturnType<typeof CollectionLoader>>,
  Response
>;

export type ClientActivity = Awaited<
  ReturnType<typeof useLoaderData<typeof ActivityListLoader>>
>['items'][number];
