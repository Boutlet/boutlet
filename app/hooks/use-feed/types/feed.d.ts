import type { loader as commentsListLoader } from '~/routes/apis/socials/comment-list';
import type {
  loader as newsListLoader,
  loader as socialListLoader,
} from '~/routes/apis/socials/social-list';

import type useFeed from '../use-feed';

export type FeedType = ReturnType<typeof useFeed>;

export type ClientSocial = Exclude<
  Awaited<ReturnType<typeof socialListLoader>>,
  Response
>['items'][number];

export type ClientNews = Exclude<
  Awaited<ReturnType<typeof newsListLoader>>,
  Response
>['items'][number];

export type ClientComment = Exclude<
  Awaited<ReturnType<typeof commentsListLoader>>,
  Response
>['items'][number];
