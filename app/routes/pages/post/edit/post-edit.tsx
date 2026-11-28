import { useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import type { UserSessionData } from '~/common/types/data.types';
import { ParticipationChoiceSelector } from '~/components/domain/post/participation-choice';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { ComposeRequestError, getPostEditData } from '~/lib/api/compose/compose.api';
import {
  createSignalResubmitAction,
  getSignalResubmitContext,
  type SignalResubmitContext,
} from '~/lib/api/compose/signal-resubmit.api';
import type { PostEditDataResult } from '~/lib/api/posts/types/post.types';
import { useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import { choiceDraft } from '~/lib/posts/participation-choice';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { Route } from './+types/post-edit';

export const meta: Route.MetaFunction = () => [];

const PostEditor = lazy(() => import('~/components/domain/post/editor/post-editor'));

export const handle = pageSeoRouteHandle;

export default function PostEditPage() {
  const ui = useUiTranslation();
  const { postId = '' } = useParams();
  const root = useRootLoaderData();
  const client = useQueryClient();
  const viewer = root?.user;
  const generation = getListSession(client).generation;
  useEffect(() => {
    if (!viewer) openLoginDialog();
  }, [viewer]);
  return (
    <section
      className="mx-auto -mt-4 min-h-[calc(100dvh-1rem)] w-full max-w-3xl t:-mt-6 t:min-h-[calc(100dvh-1.5rem)]"
      aria-label={ui('posts.editPost_7a683')}
    >
      <PageSeo
        title={ui('posts.editPost_7a683')}
        description={ui('posts.updateYourPost_93fff')}
        locale={root?.lang ?? 'en'}
        robots="noindex,nofollow"
      />
      {!viewer ? (
        <div className="space-y-5 py-24 text-center">
          <h1 className="text-xl font-semibold">
            {ui('posts.logInToEditYourPost_45057')}
          </h1>
          <Button onClick={openLoginDialog}>{ui('posts.logIn_e225a')}</Button>
        </div>
      ) : (
        <PostEditSession
          key={`${viewer.id}:${viewer.role}:${generation}:${postId}`}
          viewer={viewer}
          postId={postId}
          generation={generation}
        />
      )}
    </section>
  );
}

function PostEditSession({
  viewer,
  postId,
  generation,
}: {
  viewer: UserSessionData;
  postId: string;
  generation: number;
}) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [result, setResult] = useState<PostEditDataResult | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [submissionContext, setSubmissionContext] =
    useState<SignalResubmitContext | null>(null);
  const [submissionError, setSubmissionError] = useState(false);
  const [choiceLocked, setChoiceLocked] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [contextAttempt, setContextAttempt] = useState(0);
  const submit = useMemo(
    () => createSignalResubmitAction(postId, submissionContext?.latestVersion ?? 1),
    [postId, submissionContext?.latestVersion],
  );
  useEffect(() => {
    if (result?.post?.authorId !== viewer.id) return;
    const controller = new AbortController();
    void getSignalResubmitContext(postId, controller.signal)
      .then((context) => {
        if (!controller.signal.aborted) {
          setSubmissionContext(context);
          setSelectedOptionId(context.choice?.selectedOptionId ?? null);
          setSubmissionError(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setSubmissionError(true);
      });
    return () => controller.abort();
  }, [postId, result?.post?.authorId, viewer.id, contextAttempt]);
  useEffect(() => {
    const controller = new AbortController();
    const current = () => {
      const session = getListSession(client);
      return (
        !controller.signal.aborted &&
        session.generation === generation &&
        (!session.session || session.session.viewerId === viewer.id)
      );
    };
    if (current())
      void getPostEditData(postId, controller.signal)
        .then((data) => {
          if (!current()) return;
          if (data.post?.authorId !== viewer.id)
            throw new ComposeRequestError(
              ui('posts.youDonTHavePermissionToEditThisPost_708ba'),
              403,
            );
          setResult(data);
        })
        .catch((cause: unknown) => {
          if (!current()) return;
          const failure =
            cause instanceof Error
              ? cause
              : new Error(ui('posts.weCouldnTLoadThisPost_7e00c'));
          setError(failure);
          if (failure instanceof ComposeRequestError && failure.status === 401)
            openLoginDialog();
        });
    return () => controller.abort();
  }, [client, postId, viewer.id, generation, attempt, ui]);
  const back = `/posts/${encodeURIComponent(postId)}`;
  if (error) {
    const status = error instanceof ComposeRequestError ? error.status : undefined;
    return (
      <div className="space-y-5 py-20 text-center">
        <h1 className="text-xl font-semibold">
          {ui('posts.weCouldnTOpenTheEditor_31972')}
        </h1>
        <p role="alert" className="text-sm text-muted-foreground">
          {status === 403
            ? ui('posts.youDonTHavePermissionToEditThisPost_708ba')
            : error.message}
        </p>
        {status === 401 ? (
          <Button onClick={openLoginDialog}>{ui('posts.logIn_e225a')}</Button>
        ) : (
          status !== 403 &&
          status !== 404 && (
            <Button
              onClick={() => {
                setError(null);
                setResult(null);
                setAttempt((value) => value + 1);
              }}
            >
              {ui('posts.tryAgain_0c767')}
            </Button>
          )
        )}
        <p>
          <Link to={back} className="text-sm text-brand-text">
            {ui('posts.backToPost_c719c')}
          </Link>
        </p>
      </div>
    );
  }
  if (!result) return <EditorPlaceholder />;
  return (
    <Suspense fallback={<EditorPlaceholder />}>
      {submissionError && (
        <div
          className="flex items-center gap-3 py-3 text-sm text-muted-foreground"
          role="status"
        >
          {ui('editor.signalResubmitContextFailed')}
          <Button
            size="xs"
            appearance="ghost"
            onClick={() => setContextAttempt((value) => value + 1)}
          >
            {ui('posts.tryAgain_0c767')}
          </Button>
        </div>
      )}
      <PostEditor
        viewer={viewer}
        mode="edit"
        allowPaywalls={Object.values(result.paywallsByKey).some(
          (paywall) => paywall.scope === 'BLOCK',
        )}
        editSubmission={
          submissionContext?.submissionId
            ? {
                canResubmit: submissionContext.canResubmit,
                description: ui(
                  submissionContext.canResubmit
                    ? 'editor.signalResubmitHint'
                    : 'editor.signalResubmitUnavailable',
                ),
                submit: (saved) =>
                  submit({
                    ...saved,
                    ...(submissionContext.choice
                      ? {
                          choice: choiceDraft(submissionContext.choice, selectedOptionId),
                        }
                      : {}),
                  }),
              }
            : undefined
        }
        onLockedChange={submissionContext?.choice ? setChoiceLocked : undefined}
        reference={
          submissionContext?.choice ? (
            <div className="space-y-3">
              <ParticipationChoiceSelector
                choice={submissionContext.choice}
                value={selectedOptionId}
                onChange={setSelectedOptionId}
                composing
                disabled={
                  choiceLocked ||
                  !submissionContext.canResubmit ||
                  Boolean(submissionContext.choice.resolution)
                }
              />
              <p className="text-xs text-muted-foreground">
                {ui(
                  submissionContext.canResubmit && !submissionContext.choice.resolution
                    ? 'posts.choiceEditDeadline'
                    : 'posts.choiceLocked',
                )}
              </p>
            </div>
          ) : undefined
        }
        publishDisabled={Boolean(
          submissionContext?.choice?.selectionRequired && !selectedOptionId,
        )}
        initialBundle={{ ...result, draft: result.post }}
        sessionKey={`${viewer.id}:${generation}:${postId}`}
        onDiscarded={() => void navigate(back, { replace: true })}
      />
    </Suspense>
  );
}

function EditorPlaceholder() {
  const ui = useUiTranslation();
  return (
    <p role="status" className="py-16 text-center text-sm text-muted-foreground">
      {ui('posts.loadingYourPostToEdit_38a74')}
    </p>
  );
}

export function ErrorBoundary() {
  const ui = useUiTranslation();
  return (
    <div role="alert" className="space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">
        {ui('posts.weCouldnTLoadTheEditor_1b888')}
      </h1>
      <p className="text-sm text-muted-foreground">
        {ui('posts.yourOriginalPostIsSafePleaseReopenIt_4757d')}
      </p>
      <Link to="/" className="text-brand-text">
        {ui('posts.backToHome_3614f')}
      </Link>
    </div>
  );
}
