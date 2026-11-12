import { useContext } from 'react';
import { cn } from 'tailwind-variants';

import type { PaywallBlock } from '~/common/types/post-blocks-v1.types';
import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';

import type {
  PostContentTranslation,
  RenderFilesById,
} from '../types/post-renderer.types';
import { PostContentLanguageContext } from './post-content-language-context';
import { PostLockedPaywall } from './post-locked-paywall/post-locked-paywall';
import { PaywallAccessHeader } from './post-paywall-access';
import { PostPaywallRegion } from './post-paywall-region';

function localizedPublicText<T extends DraftBundlePaywall | LockedPaywall>(
  paywall: T,
  locale: PostContentTranslation['locale'],
): T {
  if (!locale || !paywall.publicI18n) return paywall;
  return {
    ...paywall,
    title: paywall.publicI18n.title?.[locale] ?? paywall.title,
    description: paywall.publicI18n.description?.[locale] ?? paywall.description,
  };
}

export function PostPaywallBlock({
  paywallBlock,
  paywall,
  lockedPaywall,
  filesById,
  presentation = 'feed',
  hoverPreview = true,
  paidPreviewClassName,
  children,
  className,
}: {
  paywallBlock: PaywallBlock;
  paywall?: DraftBundlePaywall;
  lockedPaywall?: LockedPaywall;
  filesById?: RenderFilesById;
  presentation?: 'article' | 'feed';
  hoverPreview?: boolean;
  paidPreviewClassName?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const locale = useContext(PostContentLanguageContext)?.locale;
  if (paywall) {
    const localized = localizedPublicText(paywall, locale);
    if (presentation === 'article' && hoverPreview) {
      return (
        <PostPaywallRegion paywall={localized} className={className}>
          {children}
        </PostPaywallRegion>
      );
    }

    return (
      <section
        data-paywall-key={paywallBlock.key}
        className={cn('paywall-block relative', className)}
      >
        {/* Measurement/editor renderers omit interactive access controls. */}
        {hoverPreview && (
          <PaywallAccessHeader
            paywall={localized}
            actionClassName={paidPreviewClassName}
          />
        )}
        {children}
      </section>
    );
  }
  return (
    <PostLockedPaywall
      lockedPaywall={localizedPublicText(lockedPaywall!, locale)}
      filesById={filesById}
      presentation={presentation}
      className={className}
    />
  );
}
