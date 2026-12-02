import { PostContentLanguageContext } from '~/components/domain/post/renderer/components/post-content-language-context';
import { PostPaywallBoundary } from '~/components/domain/post/renderer/components/post-paywall-boundary';
import { PostPublicAccessContext } from '~/components/domain/post/renderer/components/post-public-access-context';
import type { RenderFilesById } from '~/components/domain/post/renderer/types/post-renderer.types';
import type { LockedPaywall } from '~/lib/api/posts/types/post.types';
import { useUiTranslation } from '~/lib/i18n';
import { POST_PAID_CONTENT_CLASS } from '~/lib/seo/post-access';
import { normalizeLocale } from '~/lib/utils';

export function PostWholePaywallCard({
  lockedPaywall,
  filesById,
  language,
  presentation,
  snapshotAt,
}: {
  lockedPaywall?: LockedPaywall;
  filesById?: RenderFilesById;
  language: string;
  presentation: 'feed' | 'article';
  snapshotAt: number;
}) {
  const ui = useUiTranslation();
  return (
    <section className={POST_PAID_CONTENT_CLASS} data-slot="post-whole-paywall">
      {lockedPaywall ? (
        <PostPublicAccessContext value={{ snapshotAt, insidePaidRegion: true }}>
          <PostContentLanguageContext value={{ locale: normalizeLocale(language) }}>
            <PostPaywallBoundary
              paywallBlock={{
                id: lockedPaywall.id,
                type: 'paywall',
                key: lockedPaywall.key,
              }}
              lockedPaywall={lockedPaywall}
              filesById={filesById}
              presentation={presentation}
            />
          </PostContentLanguageContext>
        </PostPublicAccessContext>
      ) : (
        <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {ui('wallet.legacyPaywalledContent')}
        </p>
      )}
    </section>
  );
}
