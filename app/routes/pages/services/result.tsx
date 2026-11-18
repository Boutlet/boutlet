import { type LoaderFunctionArgs, useLoaderData, useRevalidator } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { ServiceResultDocument } from '~/components/domain/paid-services/service-result';
import {
  privateServiceMeta,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { Button } from '~/components/ui/primitives/button';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { ResultDto } from '~/lib/paid-services/types';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'result');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
export default function ServiceResultPage() {
  const data = useLoaderData<typeof loader>();
  const result = data.payload as ResultDto;
  const copy = serviceCopy(data.language);
  const revalidator = useRevalidator();
  return (
    <ServiceShell title={result.title || copy.results}>
      <p className="text-sm text-muted-foreground">{copy.retained}</p>
      <ServiceResultDocument
        result={result}
        onRefresh={() => {
          void revalidator.revalidate();
        }}
      />
      <Button
        appearance="outline"
        disabled={revalidator.state !== 'idle'}
        onClick={() => {
          void revalidator.revalidate();
        }}
      >
        {copy.retry}
      </Button>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
