import { registerLoader } from '~/.server/controllers/auth/register.controller';
import { registerCopy } from '~/components/domain/auth/register-copy';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiLanguage } from '~/lib/i18n';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';

import type { Route } from './+types/register';
import { RegisterForm } from './components/register-form';
import { RegisterIntro } from './components/register-intro';

export const handle = pageSeoRouteHandle;
export const meta: Route.MetaFunction = () => [];
export const loader = registerLoader;

export default function RegisterPage({ loaderData }: Route.ComponentProps) {
  const language = useRootLoaderData()?.lang;
  const copy = registerCopy(language);
  const homePath = getLocalizedSitePath('/', uiLanguage(language));

  return (
    <div className="flex min-h-full w-full">
      <PageSeo
        title={copy.form.title}
        description={copy.intro.description}
        locale={language ?? 'en'}
        robots="noindex,nofollow"
      />
      <RegisterIntro intro={copy.intro} homePath={homePath} />
      <RegisterForm
        copy={copy}
        homePath={homePath}
        registration={loaderData.registration}
        terms={loaderData.terms}
        privacy={loaderData.privacy}
      />
    </div>
  );
}
