import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiTranslation } from '~/lib/i18n';

type SectionShape = {
  kind: 'posts' | 'recruitments' | 'authors' | 'topics' | 'channels';
  count?: number;
  title?: string;
};

/** Hint at each panel's content without filling it with a full result page. */
export function SidePanelSkeleton({ sections }: { sections: readonly SectionShape[] }) {
  const ui = useUiTranslation();
  return (
    <div className="space-y-8 compact-sidebar:space-y-5" role="status" aria-busy="true">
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

function SectionSkeletonContent({
  kind,
  count = kind === 'topics' ? 3 : 2,
  title,
}: SectionShape) {
  // Loading previews stay small even when a section's result limit is higher.
  const itemCount = Math.max(0, Math.min(count, kind === 'topics' ? 3 : 2));
  return (
    <div className="min-w-0">
      {title ? (
        <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      ) : (
        <Skeleton className="mb-3 h-3 w-28 max-w-full" />
      )}
      {kind === 'topics' ? (
        <div className="flex flex-wrap gap-2" aria-hidden="true">
          {['w-20', 'w-24', 'w-16'].slice(0, itemCount).map((width, index) => (
            <Skeleton key={index} radius="full" className={`h-7 ${width}`} />
          ))}
        </div>
      ) : (
        <div
          aria-hidden="true"
          className={kind === 'posts' ? 'space-y-4' : 'divide-y divide-border-subtle'}
        >
          {Array.from({ length: itemCount }, (_, index) => (
            <div
              key={index}
              className={kind === 'posts' ? undefined : 'py-3 first:pt-0 last:pb-0'}
            >
              {kind === 'channels' ? (
                <div className="flex items-start gap-2.5">
                  <Skeleton className="size-8 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-2 w-16" />
                  </div>
                </div>
              ) : (
                <>
                  {kind === 'authors' && (
                    <div className="mb-2 flex items-center gap-2.5">
                      <Skeleton radius="full" className="size-8 shrink-0" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-2 w-14" />
                      </div>
                    </div>
                  )}
                  {kind === 'recruitments' && (
                    <div className="mb-2 flex items-center gap-2">
                      <Skeleton className="h-5 w-24" />
                      <Skeleton className="h-2 w-12" />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Skeleton className="h-3 w-4/5" />
                    <Skeleton className="h-3 w-3/5" />
                  </div>
                  <Skeleton className="mt-2 h-2 w-20" />
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
