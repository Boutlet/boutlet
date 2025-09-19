import type { useLoaderData } from 'react-router';

import type { loader } from '~/routes/apis/collectibles/collection-list';

export type ClientCollection = Awaited<
  ReturnType<typeof useLoaderData<typeof loader>>
>['items'][number];
