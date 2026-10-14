import { useQueryClient } from '@tanstack/react-query';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useLocation,
  useNavigate,
  useNavigation,
  useRevalidator,
  useRouteError,
} from 'react-router';

import { quoteComposeLoader } from '~/.server/controllers/compose/quote-compose.controller';
import type { ChannelPreview, UserSessionData } from '~/common/types/data.types';
import { SignalComposeReference as QuoteComposeReference } from '~/components/domain/post/editor/signal-compose-reference';
import { QuoteIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import {
  createQuoteComposePersistence,
  type QuoteComposeContext,
  quoteComposeRouteErrorKey,
} from '~/lib/api/compose/quote-compose.api';
import { uiText, useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import {
  composeChannelSearch,
  isComposeChannelNavigation,
} from '~/lib/posts/compose/compose-channel-location';
import { getQueryClient } from '~/lib/query-client';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { Route } from './+types/quote-compose';

const PostEditor = lazy(() => import('~/components/domain/post/editor/post-editor'));
const subscribe = () => () => {};
export const meta: Route.MetaFunction = () => [];
export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => quoteComposeLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
  Vary: 'Cookie',
});
export async function clientLoader({ serverLoader, request }: Route.ClientLoaderArgs) {
  const client = getQueryClient();
  const generation = getListSession(client).generation;
  const result = await serverLoader();
  request.signal.throwIfAborted();
  if (generation !== getListSession(client).generation)
    throw new Response(uiText('editor.yourLoginInformationHasChanged_708d2'), {
      status: 409,
    });
  return { ...result, generation };
}
export default function QuoteComposePage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const queryClient = useQueryClient();
  const [initialGeneration] = useState(() => getListSession(queryClient).generation);
  const generation =
    'generation' in loaderData ? loaderData.generation : initialGeneration;
  const user = root?.user;
  const revalidator = useRevalidator();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const matchesViewer =
    loaderData.viewerId === (user?.id ?? null) &&
    generation === getListSession(queryClient).generation;
  useEffect(() => {
    if (!user) openLoginDialog();
    else if (!matchesViewer && revalidator.state === 'idle')
      void revalidator.revalidate();
  }, [user, matchesViewer, revalidator]);
  return (
    <section
      className="-mx-4 -mt-4 min-h-[calc(100dvh-1rem)] w-[calc(100%+2rem)] t:mx-0 t:-mt-6 t:w-full"
      aria-label={ui('editor.writeQuote')}
    >
      <PageSeo
        title={ui('editor.quoteComposeMetaTitle')}
        description={ui('editor.quoteComposeMetaDescription')}
        locale={root?.lang ?? 'en'}
        robots="noindex,nofollow"
      />
      {!user ? (
        <div className="flex flex-col items-center gap-5 py-24 text-center">
          <QuoteIcon className="size-10 text-muted-foreground" />
          <h1 className="text-xl font-semibold">{ui('editor.writeQuote')}</h1>
          <p className="text-sm text-muted-foreground">
            {ui('editor.logInToWriteAPost_8ca38')}
          </p>
          <Button onClick={openLoginDialog}>{ui('editor.logIn_e225a')}</Button>
        </div>
      ) : !ready || !matchesViewer || !loaderData.context ? (
        <Placeholder />
      ) : (
        <Suspense fallback={<Placeholder />}>
          <QuoteSession
            key={`${user.id}:${generation}:${loaderData.context.quotePostId}`}
            viewer={user}
            initialContext={loaderData.context}
            selection={loaderData.channel}
          />
        </Suspense>
      )}
    </section>
  );
}
function QuoteSession({
  viewer,
  initialContext,
  selection,
}: {
  viewer: UserSessionData;
  initialContext: QuoteComposeContext;
  selection: ChannelPreview | null;
}) {
  const ui = useUiTranslation();
  const [session, setSession] = useState({ bundle: initialContext.bundle, sequence: 0 });
  // Keep the source-specific revision and retry keys through destination changes.
  const [persistence] = useState(() =>
    createQuoteComposePersistence(
      initialContext.quotePostId,
      initialContext.slot.revision,
      initialContext.requiredChannelId ?? null,
    ),
  );
  // Refresh source privacy before editor autosaves, without resetting draft/retry state.
  useLayoutEffect(() => {
    persistence.setRequiredChannelId(initialContext.requiredChannelId ?? null);
  }, [initialContext.requiredChannelId, persistence]);
  const location = useLocation();
  const navigation = useNavigation();
  const navigate = useNavigate();
  const changeChannel = useCallback(
    (channel: ChannelPreview | null) => {
      if (initialContext.requiredChannelId) return;
      // Explicit empty value means profile; absence means restore the context destination.
      const search = composeChannelSearch(location.search, channel?.slug ?? null);
      const params = new URLSearchParams(search);
      if (!channel) params.set('channelSlug', '');
      void navigate(
        { pathname: location.pathname, search: `?${params}`, hash: location.hash },
        { replace: true, preventScrollReset: true, state: location.state },
      );
    },
    [initialContext.requiredChannelId, location, navigate],
  );
  const channelPending =
    !!navigation.location && isComposeChannelNavigation(location, navigation.location);
  return (
    <PostEditor
      key={session.sequence}
      viewer={viewer}
      initialBundle={session.bundle}
      sessionKey={`${viewer.id}:quote:${initialContext.quotePostId}:${session.sequence}`}
      composeChannel={{
        value: initialContext.requiredChannelId
          ? initialContext.initialChannel
          : selection,
        onChange: changeChannel,
        pending: channelPending,
        readOnly: !!initialContext.requiredChannelId,
      }}
      persistence={persistence}
      publicChannelsOnly
      reference={
        <div className="space-y-3">
          <QuoteComposeReference
            quote={initialContext.quote}
            reward={{ status: 'NONE', bounty: null }}
          />
          {initialContext.requiredChannelId && (
            <p role="status" className="text-sm text-muted-foreground">
              {ui('editor.quotePrivateChannelOnly')}
            </p>
          )}
          {!selection && initialContext.destinationFallback && (
            <p role="status" className="text-sm text-muted-foreground">
              {ui(
                initialContext.destinationFallback === 'DRAFT_CHANNEL_UNWRITABLE'
                  ? 'editor.quoteDraftProfileFallback'
                  : 'editor.quoteSourceProfileFallback',
              )}
            </p>
          )}
        </div>
      }
      publishLabel={ui('editor.publishQuote')}
      publishSuccessLabel={ui('editor.quotePublished')}
      confirmPublish={false}
      onDiscarded={() =>
        setSession((previous) => ({
          bundle: {
            ...previous.bundle,
            draft: null,
            filesById: {},
            linkPreviewsById: {},
            paywallsByKey: {},
            attachments: [],
          },
          sequence: previous.sequence + 1,
        }))
      }
    />
  );
}
function Placeholder() {
  const ui = useUiTranslation();
  return (
    <div role="status" className="space-y-8 px-5 py-6 text-sm text-muted-foreground">
      <div className="h-10 rounded-xl bg-muted/60" />
      <div className="h-28 rounded-xl bg-muted/60" />
      <p>{ui('editor.gettingYourEditorReady_4b8ae')}</p>
    </div>
  );
}
export function ErrorBoundary() {
  const ui = useUiTranslation();
  const error = useRouteError();
  const revalidator = useRevalidator();
  const routeError = isRouteErrorResponse(error);
  const errorKey = routeError
    ? quoteComposeRouteErrorKey(error.status, error.data)
    : 'editor.weCouldnTLoadTheEditor_fdefe';
  return (
    <div role="alert" className="mx-auto max-w-3xl space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">{ui(errorKey)}</h1>
      <p className="text-sm text-muted-foreground">
        {ui(
          errorKey === 'editor.quoteTargetUnavailable'
            ? 'editor.quoteTargetUnavailableHelp'
            : 'editor.yourDraftIsSafePleaseTryAgainShortly_b6c82',
        )}
      </p>
      <Button
        loading={revalidator.state !== 'idle'}
        onClick={() => void revalidator.revalidate()}
      >
        {ui('editor.tryAgain_0c767')}
      </Button>
      <p>
        <Link to="/" className="text-sm text-brand-text">
          {ui('editor.backToHome_3614f')}
        </Link>
      </p>
    </div>
  );
}
