import { lazy, Suspense, useEffect, useMemo, useSyncExternalStore } from 'react';
import { type LoaderFunctionArgs, type MetaFunction, useNavigate } from 'react-router';

import { composePageLoader } from '~/.server/controllers/home/compose.controller';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { Skeleton } from '~/components/ui/skeleton';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { mergeMeta } from '~/lib/meta';
import { cn } from '~/lib/utils';
import { usePostDraft } from '~/routes/pages/compose/hooks/use-post-draft';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

const PostEditor = lazy(() => import('./editor/post-editor'));

const emptySubscribe = () => () => {};
const useIsClient = () =>
  useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

export const loader = async (args: LoaderFunctionArgs) => {
  return composePageLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

function PostEditorPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('px-5 py-5.5', className)} aria-hidden>
      <Skeleton className="h-5 w-2/5" />
    </div>
  );
}

export default function ComposePage() {
  const { user } = useRootLoaderData();
  const navigate = useNavigate();
  const { setLoginOpen } = useSideMenuStore();
  const postDraft = usePostDraft();
  const isClient = useIsClient();

  useEffect(() => {
    if (!user) {
      setLoginOpen(true);
    }
  }, [user, setLoginOpen]);

  const writeEditorInitialValue = useMemo(() => {
    if (postDraft.draft) {
      const premiumPaywall =
        Object.values(postDraft.paywallsByKey).find(
          (paywall) => paywall.scope === 'POST',
        ) ?? null;

      return {
        postId: postDraft.draft.id,
        updatedAt: postDraft.draft.updatedAt,
        accessMode: postDraft.draft.accessMode,
        premiumPaywall,
        structure: (postDraft.draft.document?.structure as PostDocumentV1) || null,
        filesById: postDraft.filesById,
        linkPreviewsById: postDraft.linkPreviewsById,
        paywallsByKey: postDraft.paywallsByKey,
        attachments: postDraft.attachments,
      };
    }
    return null;
  }, [postDraft]);

  const clearDraft = () => {
    postDraft.setDraft(null);
    postDraft.setFilesById({});
    postDraft.setLinkPreviewsById({});
    postDraft.setPaywallsByKey({});
    postDraft.setAttachments([]);
  };

  const editorClassName = 'w-full max-w-full min-w-0';

  return (
    <div className="flex w-full min-w-0 justify-center">
      <div
        className={cn(
          '@container relative flex w-full max-w-full min-w-0 flex-col pb-10 t:w-170 d:bottom-14 d:pb-0',
          'd:before:pointer-events-none d:before:absolute d:before:top-0 d:before:-bottom-14 d:before:left-0 d:before:w-px d:before:bg-border d:before:content-[""]',
          'd:after:pointer-events-none d:after:absolute d:after:top-0 d:after:right-0 d:after:-bottom-14 d:after:w-px d:after:bg-border d:after:content-[""]',
          'min-h-[calc(100dvh-var(--header-m-h))] t:min-h-[calc(100vh-var(--header-t-h))] d:min-h-[calc(100vh-var(--header-d-h))] @4xl:mx-auto',
        )}
      >
        {!isClient || !postDraft.isInitialized ? (
          <PostEditorPlaceholder className={editorClassName} />
        ) : (
          <Suspense fallback={<PostEditorPlaceholder className={editorClassName} />}>
            <PostEditor
              className={editorClassName}
              initialValue={writeEditorInitialValue}
              autoSave
              onSaved={(data) => {
                postDraft.setDraft(data.draft);
                postDraft.setFilesById(data.filesById);
                postDraft.setLinkPreviewsById(data.linkPreviewsById ?? {});
                postDraft.setPaywallsByKey(data.paywallsByKey);
                postDraft.setAttachments(data.attachments);
              }}
              onDelete={clearDraft}
              onPublish={() => {
                clearDraft();
                navigate('/');
              }}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
