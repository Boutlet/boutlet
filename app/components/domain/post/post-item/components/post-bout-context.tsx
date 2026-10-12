import type { SafePost } from '~/common/types/data.types';
import { useUiTranslation } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import { getPostBoutQuote } from '~/lib/posts/post-bout-presentation';

import { PostQuotePreview } from './post-quote-preview';

export function PostBoutContextSection({
  post,
  filesById,
}: {
  post: SafePost;
  filesById?: HomePostsResources['filesById'];
}) {
  const ui = useUiTranslation();
  const context = post.boutContext;
  if (!context) return null;
  const quote = getPostBoutQuote(post, filesById);
  if (!quote) return null;
  return (
    <section
      data-slot="post-bout-context"
      data-no-post-open
      aria-label={ui('posts.boutContext')}
      className="min-w-0 space-y-2"
    >
      <PostQuotePreview quote={quote} />
    </section>
  );
}
