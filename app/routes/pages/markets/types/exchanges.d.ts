import type { useLoaderData } from 'react-router';

import type { loader } from '~/routes/apis/exchanges/ticker-list';

export type ClientTicker = Awaited<
  ReturnType<typeof useLoaderData<typeof loader>>
>['items'][number];
