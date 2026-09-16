import { useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { type HeadersFunction, Link, useRevalidator, useRouteError } from 'react-router';

import { composeLoader } from '~/.server/controllers/compose/compose.controller';
import { EditIcon } from '~/components/icons';
import { PageSeo } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { DraftBundleResult } from '~/lib/api/posts/types/post.types';
import { getListSession } from '~/lib/lists/list-session';
import { getQueryClient } from '~/lib/query-client';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { Route } from './+types/compose';

const PostEditor = lazy(() => import('~/components/domain/post/editor/post-editor'));
const subscribe = () => () => {};
export const loader = (args: Route.LoaderArgs) => composeLoader(args);
export async function clientLoader({ serverLoader, request }: Route.ClientLoaderArgs) {
  const client = getQueryClient();
  const generation = getListSession(client).generation;
  const result = await serverLoader();
  request.signal.throwIfAborted();
  if (generation !== getListSession(client).generation)
    throw new Response('로그인 정보가 변경되었습니다.', { status: 409 });
  return { ...result, generation };
}
export const headers: HeadersFunction = ({ loaderHeaders }) => loaderHeaders;

export default function ComposePage({ loaderData }: Route.ComponentProps) {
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
      className="mx-auto -mt-4 min-h-[calc(100dvh-1rem)] w-full max-w-3xl t:-mt-6 t:min-h-[calc(100dvh-1.5rem)]"
      aria-label="포스트 작성"
    >
      <PageSeo
        title="포스트 작성"
        description="생각과 이야기를 포스트로 남겨보세요."
        locale={root?.lang ?? 'ko'}
        robots="noindex,nofollow"
      />
      {!user ? (
        <div className="flex flex-col items-center gap-5 py-24 text-center">
          <EditIcon className="size-10 text-muted-foreground" />
          <h1 className="text-xl font-semibold">나누고 싶은 이야기가 있나요?</h1>
          <p className="text-sm text-muted-foreground">
            로그인하고 포스트를 작성해보세요.
          </p>
          <Button onClick={openLoginDialog}>로그인</Button>
        </div>
      ) : !clientReady || !matchesViewer ? (
        <EditorPlaceholder />
      ) : (
        <Suspense fallback={<EditorPlaceholder />}>
          <ComposeSession
            key={`${user.id}:${generation}`}
            initialBundle={loaderData.draft}
            viewer={user}
          />
        </Suspense>
      )}
    </section>
  );
}
function ComposeSession({
  initialBundle,
  viewer,
}: {
  initialBundle: DraftBundleResult | null;
  viewer: NonNullable<ReturnType<typeof useRootLoaderData>['user']>;
}) {
  const [session, setSession] = useState({ bundle: initialBundle, sequence: 0 });
  return (
    <PostEditor
      key={session.sequence}
      viewer={viewer}
      initialBundle={session.bundle}
      sessionKey={`${viewer.id}:${session.sequence}`}
      onDiscarded={() =>
        setSession((previous) => ({ bundle: null, sequence: previous.sequence + 1 }))
      }
    />
  );
}
function EditorPlaceholder() {
  return (
    <div role="status" className="space-y-8 py-6 text-sm text-muted-foreground">
      <div className="h-10 rounded-xl bg-muted/60" />
      <div className="h-14 w-48 rounded-xl bg-muted/60" />
      <p>작성 화면을 준비하고 있어요…</p>
    </div>
  );
}
export function ErrorBoundary() {
  useRouteError();
  const revalidator = useRevalidator();
  return (
    <div role="alert" className="mx-auto max-w-3xl space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">작성 화면을 불러오지 못했어요.</h1>
      <p className="text-sm text-muted-foreground">
        초안은 그대로 보관되어 있어요. 잠시 후 다시 시도해주세요.
      </p>
      <Button
        loading={revalidator.state !== 'idle'}
        onClick={() => void revalidator.revalidate()}
      >
        다시 시도
      </Button>
      <p>
        <Link to="/" className="text-sm text-brand-text">
          홈으로 돌아가기
        </Link>
      </p>
    </div>
  );
}
