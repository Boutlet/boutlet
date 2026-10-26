import { useQueryClient } from '@tanstack/react-query';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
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

import { composeLoader } from '~/.server/controllers/compose/compose.controller';
import type { ChannelPreview } from '~/common/types/data.types';
import { ComposeIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { DraftBundleResult } from '~/lib/api/posts/types/post.types';
import { uiText, useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import {
  composeChannelSearch,
  isComposeChannelNavigation,
} from '~/lib/posts/compose/compose-channel-location';
import { getQueryClient } from '~/lib/query-client';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { Route } from './+types/compose';

const PostEditor = lazy(() => import('~/components/domain/post/editor/post-editor'));
const subscribe = () => () => {};

export const meta: Route.MetaFunction = () => [];

export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => composeLoader(args);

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

export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
  Vary: 'Cookie',
});

export default function ComposePage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const queryClient = useQueryClient();
  const [initialGeneration] = useState(() => getListSession(queryClient).generation);
  const generation =
    'generation' in loaderData ? loaderData.generation : initialGeneration;
  const user = root?.user;
  const revalidator = useRevalidator();
  const clientReady = useSyncExternalStore(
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
      className="-mx-4 -mt-4 min-h-[calc(100dvh-1rem)] w-[calc(100%+2rem)] t:mx-0 t:-mt-6 t:min-h-[calc(100dvh-1.5rem)] t:w-full"
      aria-label={ui('editor.writeAPost_382e8')}
    >
      <PageSeo
        title={ui('editor.composeMetaTitle')}
        description={ui('editor.composeMetaDescription')}
        locale={root?.lang ?? 'en'}
        robots="noindex,nofollow"
      />
      {!user ? (
        <div className="flex flex-col items-center gap-5 py-24 text-center">
          <ComposeIcon className="size-10 text-muted-foreground" />
          <h1 className="text-xl font-semibold">
            {ui('editor.haveAStoryToShare_3ffeb')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {ui('editor.logInToWriteAPost_8ca38')}
          </p>
          <Button onClick={openLoginDialog}>{ui('editor.logIn_e225a')}</Button>
        </div>
      ) : !clientReady || !matchesViewer ? (
        <EditorPlaceholder />
      ) : (
        <Suspense fallback={<EditorPlaceholder />}>
          <ComposeSession
            key={`${user.id}:${generation}`}
            initialBundle={loaderData.draft}
            selection={loaderData}
            viewer={user}
          />
        </Suspense>
      )}
    </section>
  );
}

function ComposeSession({
  initialBundle,
  selection,
  viewer,
}: {
  initialBundle: DraftBundleResult | null;
  selection: { channel: ChannelPreview | null; initialChannel: ChannelPreview | null };
  viewer: NonNullable<ReturnType<typeof useRootLoaderData>['user']>;
}) {
  const [session, setSession] = useState({ bundle: initialBundle, sequence: 0 });
  const [initialSelection] = useState(selection);
  // Draft recovery is an initial seed. Subsequent loader results only select a
  // destination; they must not replace the draft ID, document, or upload state.
  const channel =
    selection === initialSelection ? selection.initialChannel : selection.channel;
  const location = useLocation();
  const navigation = useNavigation();
  const navigate = useNavigate();
  const changeChannel = useCallback(
    (next: ChannelPreview | null) => {
      void navigate(
        {
          pathname: location.pathname,
          search: composeChannelSearch(location.search, next?.slug ?? null),
          hash: location.hash,
        },
        { replace: true, preventScrollReset: true, state: location.state },
      );
    },
    [navigate, location],
  );
  useEffect(() => {
    // Canonicalize restored drafts and rejected/empty query values. Wait for an
    // explicit channel navigation to finish before correcting its URL.
    if (
      navigation.state === 'idle' &&
      location.search !== composeChannelSearch(location.search, channel?.slug ?? null)
    )
      changeChannel(channel);
  }, [channel, changeChannel, location.search, navigation.state]);
  const channelPending =
    !!navigation.location && isComposeChannelNavigation(location, navigation.location);
  return (
    <PostEditor
      key={session.sequence}
      allowPaywalls
      viewer={viewer}
      initialBundle={session.bundle}
      composeChannel={{
        value: channel,
        onChange: changeChannel,
        pending: channelPending,
      }}
      sessionKey={`${viewer.id}:${session.sequence}`}
      onDiscarded={() =>
        setSession((previous) => ({ bundle: null, sequence: previous.sequence + 1 }))
      }
    />
  );
}

function EditorPlaceholder() {
  const ui = useUiTranslation();
  return (
    <div
      role="status"
      className="space-y-8 px-5 py-6 text-sm text-muted-foreground t:px-0"
    >
      <div className="h-10 rounded-xl bg-muted/60" />
      <div className="h-14 w-48 rounded-xl bg-muted/60" />
      <p>{ui('editor.gettingYourEditorReady_4b8ae')}</p>
    </div>
  );
}

export function ErrorBoundary() {
  const ui = useUiTranslation();
  const error = useRouteError();
  const revalidator = useRevalidator();
  const channelError = isRouteErrorResponse(error) && [403, 404].includes(error.status);
  return (
    <div role="alert" className="mx-auto max-w-3xl space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">
        {channelError
          ? error.status === 403
            ? ui('editor.youDonTHavePermissionToPostInThisChannel_c5b77')
            : ui('editor.weCouldnTFindThisChannel_927c6')
          : ui('editor.weCouldnTLoadTheEditor_fdefe')}
      </h1>
      <p className="text-sm text-muted-foreground">
        {channelError
          ? ui('editor.pleaseCheckYourChannelMembershipAndPostingPermissions_4577e')
          : ui('editor.yourDraftIsSafePleaseTryAgainShortly_b6c82')}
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
