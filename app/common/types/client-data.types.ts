import type { Avatar } from '@prisma/client';
import type { useLoaderData } from 'react-router';

import type { defaultLoader } from '~/.server/controllers/default.controller';
import type { loader as tickersListLoader } from '~/routes/apis/exchanges/ticker-list';
import type { loader as commentsListLoader } from '~/routes/apis/socials/comment-list';
import type {
  loader as newsListLoader,
  loader as socialListLoader,
} from '~/routes/apis/socials/social-list';

import type { HandledError } from './common.types';
import type { ToSafeJson } from './serialize.types';

export type LoaderReturnType<T> = Exclude<
  ReturnType<typeof useLoaderData<T>>,
  HandledError
>;

export type ClientTicker = LoaderReturnType<typeof tickersListLoader>['items'][number];

export type ClientSocial = LoaderReturnType<typeof socialListLoader>['items'][number];

export type ClientNews = LoaderReturnType<typeof newsListLoader>['items'][number];

export type ClientSocialDraft = Awaited<
  LoaderReturnType<typeof defaultLoader>['socialDraft']
>['social'];

export type ClientPaywallContent = Awaited<
  LoaderReturnType<typeof defaultLoader>['socialDraft']
>['paywallContents'][number];

export type ClientComment = LoaderReturnType<typeof commentsListLoader>['items'][number];

// V1.0
export type ClientAvatar = ToSafeJson<Avatar>;
