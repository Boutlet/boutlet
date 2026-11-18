import { useEffect, useState } from 'react';
import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { Button } from '~/components/ui/primitives/button';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { ResultDto, RunDto } from '~/lib/paid-services/types';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'history');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
export default function ServiceHistory() {
  const data = useLoaderData<typeof loader>();
  const copy = serviceCopy(data.language);
  const [list, setList] = useState(
    data.payload as { items: ResultDto[]; cursor: string | null },
  );
  const [error, setError] = useState(false);
  const [runs, setRuns] = useState<RunDto[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    void serviceRequest<{ items: RunDto[] }>('service-runs', {
      signal: controller.signal,
    })
      .then((next) => setRuns(next.items.filter((run) => !run.resultId)))
      .catch(() => {});
    return () => controller.abort();
  }, [data.viewerId]);
  async function more() {
    try {
      const next = await serviceRequest<typeof list>('service-results', {
        query: new URLSearchParams({ cursor: list.cursor! }),
      });
      setList({ items: [...list.items, ...next.items], cursor: next.cursor });
    } catch {
      setError(true);
    }
  }
  return (
    <ServiceShell title={copy.history}>
      <p className="text-sm text-muted-foreground">{copy.retained}</p>
      {error && <ServiceError message={copy.failed} />}
      <div className="space-y-3">
        {runs.map((run) => (
          <Link
            key={run.id}
            to={`/services/runs/${run.id}`}
            className="block rounded-xl border border-border-subtle p-4"
          >
            <span>
              {copy.status}: {run.status}
            </span>
            <small className="mt-1 block text-muted-foreground">{run.id}</small>
          </Link>
        ))}
        {list.items.map((result) => (
          <Link
            key={result.id}
            to={`/services/results/${result.id}`}
            className="block rounded-xl border border-border-subtle p-4"
          >
            <h2 className="font-semibold">{result.title || copy.results}</h2>
            <time dateTime={result.createdAt} className="text-xs text-muted-foreground">
              {new Intl.DateTimeFormat(data.language, {
                dateStyle: 'medium',
                timeZone: 'UTC',
              }).format(new Date(result.createdAt))}
            </time>
          </Link>
        ))}
        {!list.items.length && <p>{copy.empty}</p>}
      </div>
      {list.cursor && (
        <Button appearance="outline" onClick={() => void more()}>
          ＋
        </Button>
      )}
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
