import { useEffect, useState } from 'react';
import {
  type LoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { bazaarLoader } from '~/.server/controllers/store/bazaar.controller';
import { control } from '~/.server/lib/utils';
import type { ClientListing } from '~/common/types';
import { mergeMeta } from '~/lib/meta';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(bazaarLoader, args);
};

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  const paramsToCheck = ['orderBy', 'keyword'];
  return paramsToCheck.some((key) => {
    const currentVal = currentUrl.searchParams.get(key);
    const nextVal = nextUrl.searchParams.get(key);
    return currentVal !== nextVal;
  });
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function BazaarPage() {
  const { listings: promiseListings } = useLoaderData<typeof loader>();
  const [listings, setListings] = useState<ClientListing[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);

  // * 초기화
  useEffect(() => {
    if (promiseListings instanceof Promise && listings === null) {
      promiseListings
        .then(({ items, cursor }) => {
          if (items) {
            setListings(items);
            setCursor(cursor || null);
          }
        })
        .catch((error) => console.error(error));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseListings]);

  // ? 디버그
  useEffect(() => {
    console.log('Listings:', listings);
    console.log('Cursor:', cursor);
  }, [listings, cursor]);

  return <div>Bazaar Store Page</div>;
}
