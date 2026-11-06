import { useQueryClient } from '@tanstack/react-query';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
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

import { signalComposeLoader } from '~/.server/controllers/compose/signal-compose.controller';
import type { ChoiceContext } from '~/common/choices/participation-choice';
import type { ChannelPreview, UserSessionData } from '~/common/types/data.types';
import { SignalComposeReference } from '~/components/domain/post/editor/signal-compose-reference';
import { ParticipationChoiceSelector } from '~/components/domain/post/participation-choice';
import { SignalIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import {
  createSignalComposePersistence,
  type SignalComposeContext,
} from '~/lib/api/compose/signal-compose.api';
import { uiText, useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import {
  composeChannelSearch,
  isComposeChannelNavigation,
} from '~/lib/posts/compose/compose-channel-location';
import {
  choiceContextIdentity,
  choiceDraft,
  consumeChoicePreference,
  initialChoiceSelection,
} from '~/lib/posts/participation-choice';
import { getQueryClient } from '~/lib/query-client';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { Route } from './+types/signal-compose';

const PostEditor = lazy(() => import('~/components/domain/post/editor/post-editor'));
const subscribe = () => () => {};
export const meta: Route.MetaFunction = () => [];
export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => signalComposeLoader(args);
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
export default function SignalComposePage({ loaderData }: Route.ComponentProps) {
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
      aria-label={ui('editor.writeContribution')}
    >
      <PageSeo
        title={ui('editor.signalComposeMetaTitle')}
        description={ui('editor.signalComposeMetaDescription')}
        locale={root?.lang ?? 'en'}
        robots="noindex,nofollow"
      />
      {!user ? (
        <div className="flex flex-col items-center gap-5 py-24 text-center">
          <SignalIcon className="size-10 text-muted-foreground" />
          <h1 className="text-xl font-semibold">{ui('editor.writeContribution')}</h1>
          <p className="text-sm text-muted-foreground">
            {ui('editor.logInToWriteAPost_8ca38')}
          </p>
          <Button onClick={openLoginDialog}>{ui('editor.logIn_e225a')}</Button>
        </div>
      ) : !ready || !matchesViewer || !loaderData.context ? (
        <Placeholder />
      ) : (
        <Suspense fallback={<Placeholder />}>
          <SignalSession
            key={`${user.id}:${generation}:${loaderData.context.boutId}:${loaderData.context.missionId ?? ''}`}
            viewer={user}
            initialContext={loaderData.context}
            selection={loaderData.channel}
          />
        </Suspense>
      )}
    </section>
  );
}
export function SignalSession({
  viewer,
  initialContext,
  selection,
}: {
  viewer: UserSessionData;
  initialContext: SignalComposeContext;
  selection: ChannelPreview | null;
}) {
  const ui = useUiTranslation();
  const location = useLocation();
  const [choiceLocked, setChoiceLocked] = useState(false);
  const [choice, setChoice] = useState<ChoiceContext | null>(
    initialContext.choice ?? null,
  );
  const [selectedOptionId, setSelectedOptionId] = useState(() =>
    initialChoiceSelection(
      initialContext.choice,
      Boolean(initialContext.slot.postId || initialContext.bundle.draft),
      location.search,
      location.state,
    ),
  );
  const nextChoiceIdentity = choiceContextIdentity(initialContext.choice);
  const [choiceSeedIdentity, setChoiceSeedIdentity] = useState(nextChoiceIdentity);
  if (choiceSeedIdentity !== nextChoiceIdentity) {
    setChoiceSeedIdentity(nextChoiceIdentity);
    // Explicit context recovery may already have advanced this mounted editor.
    // A later loader response for that same identity must keep newer local edits.
    if (choiceContextIdentity(choice) !== nextChoiceIdentity) {
      setChoice(initialContext.choice ?? null);
      setSelectedOptionId(
        initialChoiceSelection(
          initialContext.choice,
          Boolean(initialContext.slot.postId || initialContext.bundle.draft),
          location.search,
          location.state,
        ),
      );
    }
  }
  const draftMetadata = useMemo(
    () => (choice ? { choice: choiceDraft(choice, selectedOptionId) } : undefined),
    [choice, selectedOptionId],
  );
  const [session, setSession] = useState(() => ({
    bundle: initialContext.bundle,
    sequence: 0,
    initialDraftMetadata: initialContext.choice
      ? {
          choice: choiceDraft(
            initialContext.choice,
            initialContext.choice.selectedOptionId,
          ),
        }
      : undefined,
  }));
  const [reward, setReward] = useState(initialContext.reward);
  const [rewardSeed, setRewardSeed] = useState(initialContext.reward);
  // Revalidation can hide a changed round; ordered persistence responses select its replacement.
  if (rewardSeed !== initialContext.reward) {
    setRewardSeed(initialContext.reward);
    if (initialContext.reward.status === 'CHANGED') setReward(initialContext.reward);
  }
  // Keep revision and retry keys through destination changes and draft deletion.
  const [persistence] = useState(() =>
    createSignalComposePersistence(
      initialContext,
      initialContext.slot.revision,
      setReward,
      (next) => {
        setChoice(next);
        setSelectedOptionId(next?.selectedOptionId ?? null);
      },
    ),
  );
  const navigation = useNavigation();
  const navigate = useNavigate();
  const consumeChoiceHint = useCallback(() => {
    const state = consumeChoicePreference(choice, location.search, location.state);
    if (state === location.state) return;
    void navigate(
      { pathname: location.pathname, search: location.search, hash: location.hash },
      { replace: true, preventScrollReset: true, state },
    );
  }, [choice, location, navigate]);
  const changeChannel = useCallback(
    (channel: ChannelPreview | null) => {
      // Explicit empty value means profile; absence means restore the context destination.
      const search = composeChannelSearch(location.search, channel?.slug ?? null);
      const params = new URLSearchParams(search);
      if (!channel) params.set('channelSlug', '');
      void navigate(
        { pathname: location.pathname, search: `?${params}`, hash: location.hash },
        { replace: true, preventScrollReset: true, state: location.state },
      );
    },
    [location, navigate],
  );
  const channelPending =
    !!navigation.location && isComposeChannelNavigation(location, navigation.location);
  return (
    <PostEditor
      key={session.sequence}
      viewer={viewer}
      initialBundle={session.bundle}
      sessionKey={`${viewer.id}:signal:${initialContext.boutId}:${initialContext.missionId ?? ''}:${session.sequence}`}
      composeChannel={{
        value: selection,
        onChange: changeChannel,
        pending: channelPending,
      }}
      persistence={persistence}
      draftMetadata={draftMetadata}
      initialDraftMetadata={session.initialDraftMetadata}
      onLockedChange={choice ? setChoiceLocked : undefined}
      publishDisabled={Boolean(choice?.selectionRequired && !selectedOptionId)}
      publicChannelsOnly
      reference={
        <>
          <SignalComposeReference quote={initialContext.quote} reward={reward} />
          {choice && (
            <div className="mt-5 space-y-3" data-slot="signal-compose-choice">
              <ParticipationChoiceSelector
                choice={choice}
                value={selectedOptionId}
                onChange={(optionId) => {
                  setSelectedOptionId(optionId);
                  consumeChoiceHint();
                }}
                composing
                disabled={choiceLocked}
              />
              {choice.selectionRequired && !selectedOptionId && (
                <p className="text-xs text-muted-foreground">
                  {ui('posts.choiceRequired')}
                </p>
              )}
            </div>
          )}
        </>
      }
      publishLabel={ui('editor.publishContribution')}
      publishSuccessLabel={ui('editor.contributionPublished')}
      confirmPublish={false}
      recoveryLabel={ui('editor.signalRefreshContext')}
      onDiscarded={() => {
        consumeChoiceHint();
        setSelectedOptionId(null);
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
          initialDraftMetadata: choice
            ? { choice: choiceDraft(choice, null) }
            : undefined,
        }));
      }}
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
  const unavailable =
    isRouteErrorResponse(error) && [400, 403, 404, 409].includes(error.status);
  return (
    <div role="alert" className="mx-auto max-w-3xl space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">
        {unavailable
          ? ui('editor.signalTargetUnavailable')
          : ui('editor.weCouldnTLoadTheEditor_fdefe')}
      </h1>
      <p className="text-sm text-muted-foreground">
        {ui('editor.yourDraftIsSafePleaseTryAgainShortly_b6c82')}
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
