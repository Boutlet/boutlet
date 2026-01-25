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
import type { PaywallPreviewsByKey } from '~/lib/social-note/types/social-block';
import { bts } from '~/lib/utils';

import CryptoGrid from '../../markets/crypto/components/grid/crypto-grid';
import { PaywallPreviewCard } from './components/paywall-preview-card';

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
  const [previewsByKey, setPreviewsByKey] = useState<PaywallPreviewsByKey | null>(null);
  const [allowedPaywallKeys, setAllowedPaywallKeys] = useState<Set<string> | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);

  // * 초기화
  useEffect(() => {
    if (promiseListings instanceof Promise && listings === null) {
      promiseListings
        .then(({ items, paywallContentPreviews, allowedPaywallContentKeys, cursor }) => {
          if (items) {
            setListings(items);
            setCursor(cursor || null);
          }
          if (paywallContentPreviews) {
            setPreviewsByKey(
              paywallContentPreviews.reduce((acc, preview) => {
                preview.socialDocId = bts(preview.socialDocId);
                if (preview.key) {
                  const docKey = `${preview.socialDocId}:${preview.key}`;
                  acc[docKey] = preview;
                }
                return acc;
              }, {} as PaywallPreviewsByKey),
            );
          }
          if (allowedPaywallContentKeys) {
            setAllowedPaywallKeys(new Set(allowedPaywallContentKeys));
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
    console.log('Previews By Key:', previewsByKey);
    console.log('Allowed Paywall Keys:', allowedPaywallKeys);
  }, [listings, cursor, previewsByKey, allowedPaywallKeys]);

  return (
    <div className="relative pb-8">
      <div className="px-4 py-8">
        <h1 className="text-2xl font-bold">Paywall Bazaar</h1>
        <CryptoGrid className="mt-5">
          {listings?.map((listing) => {
            const previewKey = `${bts(listing.socialDocId)}:${listing.paywallKey}`;
            const preview = previewsByKey ? previewsByKey[previewKey] : undefined;
            const isAllowed = allowedPaywallKeys && allowedPaywallKeys.has(previewKey);
            return (
              <PaywallPreviewCard
                key={listing.id}
                listing={listing}
                preview={preview}
                isAllowed={isAllowed}
              />
            );
          })}
        </CryptoGrid>
      </div>
    </div>
  );
}
