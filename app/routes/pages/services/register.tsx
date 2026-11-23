import { data, type LoaderFunctionArgs, useLoaderData, useNavigate } from 'react-router';
import { cn } from 'tailwind-variants';

import { getRequestContext } from '~/.server/lib/request-context';
import { loadServiceRegistrationChoices } from '~/.server/services/paid-services/registration-choices.server';
import {
  SERVICE_PRIVATE_HEADERS,
  serviceApi,
} from '~/.server/services/paid-services/service-api.server';
import { ServiceRegistration } from '~/components/domain/paid-services/service-registration';
import {
  privateServiceMeta,
  serviceContentClassName,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceCopy } from '~/lib/paid-services/copy';
import {
  readRegistrationDraft,
  SERVICE_REGISTRATION_DRAFT_PATH,
  type ServiceRegistrationDraft,
} from '~/lib/paid-services/registration-draft';
import {
  type SellerServiceDetail,
  sellerWorkspaceCopy,
} from '~/lib/paid-services/seller-workspace';
import type {
  RegistrationPaymentAsset,
  SellerExecutionAuth,
} from '~/lib/paid-services/types';
import { userProfilePath } from '~/lib/users/user-profile.types';

export async function loader(args: LoaderFunctionArgs) {
  const ctx = getRequestContext(args.context);
  const viewer = await ctx.getUser();
  if (!viewer)
    throw new Response('Unauthorized', { status: 401, headers: SERVICE_PRIVATE_HEADERS });
  const language = ctx.getLanguage();
  const serviceId = args.params.serviceId;
  const [choices, assetResponse, draftResponse, executionAuthResponse] =
    await Promise.all([
      loadServiceRegistrationChoices(viewer.id),
      serviceApi(args.request, 'seller/services/payment-assets', { locale: language }),
      serviceApi(args.request, SERVICE_REGISTRATION_DRAFT_PATH, {
        locale: language,
        registrationServiceId: serviceId ?? '',
      }),
      serviceApi(args.request, 'seller/services/execution-auth'),
    ]);
  if (!draftResponse.ok) throw draftResponse;
  const initialDraft = (await draftResponse.json()) as ServiceRegistrationDraft;
  let detail: SellerServiceDetail | null = null;
  if (serviceId) {
    const response = await serviceApi(args.request, 'seller/services/' + serviceId, {
      locale: language,
      registrationVersionId:
        readRegistrationDraft(initialDraft.data)?.baseVersionId ?? null,
    });
    if (!response.ok) throw response;
    detail = (await response.json()) as SellerServiceDetail;
  }
  const paymentAssets = assetResponse.ok
    ? ((await assetResponse.json()) as { assets: RegistrationPaymentAsset[] }).assets
    : [];
  const auth = executionAuthResponse.ok
    ? (
        (await executionAuthResponse.json()) as {
          executionAuth?: SellerExecutionAuth | null;
        } | null
      )?.executionAuth
    : null;
  const executionAuth =
    typeof auth?.kid === 'string' && typeof auth.publicKey === 'string'
      ? { kid: auth.kid, publicKey: auth.publicKey }
      : null;
  return data(
    {
      language,
      viewerId: viewer.id,
      walletPath: `${userProfilePath(viewer.handle)}/accounts`,
      choices: { ...choices, paymentAssets },
      detail,
      initialDraft,
      executionAuth,
    },
    { headers: SERVICE_PRIVATE_HEADERS },
  );
}
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true, fillAvailableHeight: true };

export default function RegisterServicePage() {
  const { language, viewerId, walletPath, choices, detail, initialDraft, executionAuth } =
    useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const copy = sellerWorkspaceCopy(language);
  const baseVersionId =
    readRegistrationDraft(initialDraft.data)?.baseVersionId ?? detail?.service.versionId;
  const version = detail?.versions.find((item) => item.id === baseVersionId);
  const settings = version?.settlementPolicy;
  const existing = detail && {
    ...detail.service,
    versionId: version?.id ?? detail.service.versionId,
    title: version?.i18n?.title ?? detail.service.title,
    description: version?.i18n?.description ?? detail.service.description,
    i18n: version?.i18n ?? detail.service.i18n,
    introduction:
      version && 'introduction' in version
        ? version.introduction
        : detail.service.introduction,
    plans: version?.plans ?? detail.service.plans,
    inputSchema: version?.inputSchema ?? detail.service.inputSchema,
    visibility: settings?.visibility ?? detail.service.visibility,
    embedPolicy: settings?.embedPolicy ?? detail.service.embedPolicy,
    trial: settings?.trialPolicy ?? detail.service.trial,
  };
  const back = detail ? '/services/seller/' + detail.service.id : '/services/seller';
  return (
    <ServiceShell fullWidthBody>
      <div className={cn(serviceContentClassName, 'space-y-6')}>
        <header>
          <h1 className="text-2xl font-bold">
            {existing
              ? version?.reviewStatus === 'DRAFT'
                ? copy.edit
                : serviceCopy(language).newVersion
              : copy.register}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{copy.registrationIntro}</p>
        </header>
      </div>
      <ServiceRegistration
        key={viewerId + ':' + (existing?.versionId ?? 'new')}
        draftOwnerId={viewerId}
        initialDraft={initialDraft}
        walletPath={walletPath}
        choices={choices}
        executionAuth={executionAuth}
        existing={existing ?? undefined}
        configuration={version}
        onDiscarded={() => void navigate(back, { replace: true })}
        onSaved={(service, outcome) => {
          void navigate('/services/seller/' + service.id, {
            replace: true,
            state: { savedVersionId: service.versionId, outcome },
          });
        }}
      />
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
