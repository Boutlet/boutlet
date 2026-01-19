import type {
  PaywallBlock,
  PaywallContentsByKey,
  PaywallPreviewsByKey,
  SocialBlock,
} from '~/lib/social-note/types/social-block';

import { Code } from './components/code-view';
import { Divider } from './components/divider-view';
import { EmbedView } from './components/embed-view';
import { Heading } from './components/heading-view';
import { Html } from './components/html-view';
import { ImageBlockView } from './components/image-view';
import { List } from './components/list-view';
import { Paragraph } from './components/paragraph-view';
import {
  PaywallLoadFailed,
  PaywallLockedCard,
  PaywallLockedPreviewCard,
  PaywallUnlockedView,
} from './components/paywall-view';
import { Quote } from './components/quote-view';
import { VideoBlockView } from './components/video-view';

export default function BlockView({
  block,
  onFullscreen,
  imageMaxH,
  paywallContentsByKey,
  paywallPreviewsByKey,
  hasPaywallAccess,
  onPaywallPayment,
  onSignPaywallContents,
  showPaidMark,
  className,
  paidClassName,
}: {
  block: SocialBlock;
  onFullscreen: (url: string) => void;
  imageMaxH?: number;
  paywallContentsByKey?: PaywallContentsByKey;
  paywallPreviewsByKey?: PaywallPreviewsByKey;
  hasPaywallAccess?: (key: string) => boolean;
  onPaywallPayment?: (args: { key: string; config: PaywallBlock['config'] }) => void;
  onSignPaywallContents?: (key: string) => void;
  showPaidMark?: boolean;
  className?: string;
  paidClassName?: string;
}) {
  switch (block.type) {
    case 'paragraph':
      return <Paragraph block={block} className={className} />;
    case 'heading':
      return <Heading block={block} className={className} />;
    case 'quote':
      return <Quote block={block} className={className} />;
    case 'list':
      return <List block={block} className={className} />;
    case 'code':
      return <Code block={block} className={className} />;
    case 'html':
      return <Html block={block} className={className} />;
    case 'divider':
      return <Divider className={className} />;
    case 'image':
      return (
        <ImageBlockView
          block={block}
          onFullscreen={onFullscreen}
          maxH={imageMaxH}
          onSignPaywallContents={onSignPaywallContents}
          className={className}
        />
      );
    case 'video':
      return <VideoBlockView block={block} className={className} />;
    case 'embed':
      return <EmbedView block={block} className={className} />;

    case 'paywall': {
      const pb = block as any as PaywallBlock & SocialBlock;
      const allowed = hasPaywallAccess ? hasPaywallAccess(pb.key) : false;
      if (!allowed) {
        const preview = paywallPreviewsByKey?.[pb.key];
        return preview ? (
          <PaywallLockedPreviewCard
            block={pb}
            preview={preview}
            onPaywallPayment={onPaywallPayment}
            className={className}
          />
        ) : (
          <PaywallLockedCard
            block={pb}
            onPaywallPayment={onPaywallPayment}
            className={className}
          />
        );
      }
      // 권한 있음 → contentRef / key로 paywallContent 찾아서 렌더
      const content = paywallContentsByKey?.[pb.key];
      const structure = content?.structure;
      // structure가 없으면 (아직 못 불러왔거나 삭제됨) fallback
      if (!structure?.blocks?.length) {
        return <PaywallLoadFailed className={className} />;
      }

      return (
        <PaywallUnlockedView
          block={pb}
          structure={structure}
          onFullscreen={onFullscreen}
          imageMaxH={imageMaxH}
          paywallContentsByKey={paywallContentsByKey}
          hasPaywallAccess={hasPaywallAccess}
          onPaywallPayment={onPaywallPayment}
          onSignPaywallContents={onSignPaywallContents}
          showPaidMark={showPaidMark}
          className={className}
          paidClassName={paidClassName}
        />
      );
    }

    default:
      return null;
  }
}
