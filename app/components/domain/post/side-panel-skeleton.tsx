import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiTranslation } from '~/lib/i18n';

type SectionShape = {
  kind: 'posts' | 'recruitments' | 'authors' | 'topics' | 'channels';
  count?: number;
  title?: string;
};

/** Reserve each panel's usual content shape while its sources settle together. */
export function SidePanelSkeleton({ sections }: { sections: readonly SectionShape[] }) {
  const ui = useUiTranslation();
  return (
    <div className="space-y-10 pt-12" role="status" aria-busy="true">
      <span className="sr-only">{ui('posts.loadingContent_22ed5')}</span>
      {sections.map((section, index) => (
        <SectionSkeletonContent key={index} {...section} />
      ))}
    </div>
  );
}

/** Post-detail sections load independently of the outline and recruitment context. */
export function SidePanelSectionSkeleton(props: SectionShape) {
  const ui = useUiTranslation();
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{ui('posts.loadingContent_22ed5')}</span>
      <SectionSkeletonContent {...props} />
    </div>
  );
}

function SectionSkeletonContent({ kind, count = 3, title }: SectionShape) {
  return (
    <div className="min-w-0">
      {title ? (
        <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      ) : (
        <Skeleton className="mb-4 h-5 w-40 max-w-full" />
      )}
      {kind === 'topics' ? (
        <div className="flex flex-wrap gap-2" aria-hidden="true">
          {['w-28', 'w-32', 'w-20', 'w-24', 'w-20', 'w-28'].map((width, index) => (
            <Skeleton key={index} radius="full" className={`h-8 ${width}`} />
          ))}
        </div>
      ) : (
        <div
          aria-hidden="true"
          className={kind === 'posts' ? 'space-y-5' : 'divide-y divide-border-subtle'}
        >
          {Array.from({ length: count }, (_, index) => (
            <div
              key={index}
              className={kind === 'posts' ? undefined : 'py-5 first:pt-0 last:pb-0'}
            >
              {kind === 'channels' ? (
                <div className="flex items-start gap-2.5">
                  <Skeleton className="size-9 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              ) : (
                <>
                  {kind === 'authors' && (
                    <div className="mb-3 flex items-center gap-2.5">
                      <Skeleton radius="full" className="size-8 shrink-0" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-20" />
                        <Skeleton className="h-3 w-16" />
                      </div>
                    </div>
                  )}
                  {kind === 'recruitments' && (
                    <div className="mb-3 flex items-center gap-2">
                      <Skeleton className="h-6 w-28" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-4/5" />
                  </div>
                  <Skeleton className="mt-2 h-3 w-28" />
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
