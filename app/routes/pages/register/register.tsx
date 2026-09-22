import { useNavigate } from 'react-router';

import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';

import type { Route } from './+types/register';

export const handle = pageSeoRouteHandle;
export const meta: Route.MetaFunction = () => [];

// The verified identity is retained by Server for the future registration form.
export default function RegisterPage() {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const navigate = useNavigate();
  return (
    <section className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 text-center">
      <PageSeo
        title={ui('shared.signUpIsGettingReady_79066')}
        description={ui('shared.weReGettingSignUpReadyPleaseCheckBackShortly_c419a')}
        locale={root.lang}
        robots="noindex,nofollow"
      />
      <h1 className="text-2xl font-bold">{ui('shared.signUpIsGettingReady_79066')}</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        {ui('shared.weReGettingSignUpReadyPleaseCheckBackShortly_c419a')}
      </p>
      <Button appearance="outline" tone="neutral" onClick={() => void navigate(-1)}>
        {ui('shared.back_7badb')}
      </Button>
    </section>
  );
}
