import { useState } from 'react';
import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { ServiceThumbnailImage } from '~/components/domain/paid-services/service-thumbnail-image';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import {
  servicePrice,
  serviceText,
} from '~/components/domain/paid-services/service-widget';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { ServiceDto } from '~/lib/paid-services/types';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'catalog');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
export default function ServiceCatalog() {
  const data = useLoaderData<typeof loader>();
  const copy = serviceCopy(data.language);
  const initial = data.payload as { items: ServiceDto[]; cursor: string | null };
  const [listing, setListing] = useState(initial);
  const [q, setQ] = useState('');
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  async function search(cursor?: string) {
    setLoading(true);
    setError(false);
    try {
      const next = await serviceRequest<typeof initial>('services', {
        query: new URLSearchParams({ q, ...(cursor ? { cursor } : {}) }),
      });
      setListing({
        items: cursor
          ? [
              ...listing.items,
              ...next.items.filter(
                (item) => !listing.items.some((old) => old.id === item.id),
              ),
            ]
          : next.items,
        cursor: next.cursor,
      });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <ServiceShell title={copy.title}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
        className="flex gap-2"
      >
        <Input
          aria-label={copy.search}
          placeholder={copy.search}
          value={q}
          onChange={(event) => setQ(event.target.value)}
          maxLength={200}
        />
        <Button type="submit" disabled={loading}>
          {copy.search}
        </Button>
      </form>
      {error && <ServiceError message={copy.failed} />}
      {!listing.items.length && <p className="text-muted-foreground">{copy.empty}</p>}
      <div className="grid gap-4 t:grid-cols-2 d:grid-cols-3">
        {listing.items.map((service) => (
          <Link
            key={service.id}
            to={`/services/${service.id}`}
            className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-5"
          >
            <ServiceThumbnailImage
              thumbnail={service.thumbnail}
              className="aspect-[2.6] w-full rounded-lg bg-neutral-soft object-cover"
            />
            <span className="text-xs text-brand-text">{copy.service}</span>
            <h2 className="font-semibold">{serviceText(service.title, data.language)}</h2>
            <p className="line-clamp-3 text-sm text-muted-foreground">
              {serviceText(service.description, data.language)}
            </p>
            <p className="mt-auto pt-3 font-semibold">
              {service.plans[0] ? servicePrice(service.plans[0]) : '—'}{' '}
              <span className="text-xs font-normal text-muted-foreground">
                / {copy.perRun}
              </span>
            </p>
          </Link>
        ))}
      </div>
      {listing.cursor && (
        <Button
          appearance="outline"
          disabled={loading}
          onClick={() => void search(listing.cursor!)}
        >
          {copy.loading.replace('…', '')} +
        </Button>
      )}
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
