import type { SocialBlock } from '~/lib/social-note/types/social-block';

import { Code } from './components/code-view';
import { Divider } from './components/divider-view';
import { EmbedView } from './components/embed-view';
import { Heading } from './components/heading-view';
import { Html } from './components/html-view';
import { ImageBlockView } from './components/image-view';
import { List } from './components/list-view';
import { Paragraph } from './components/paragraph-view';
import { Quote } from './components/quote-view';
import { VideoBlockView } from './components/video-view';

export default function BlockView({
  block,
  onFullscreen,
  imageMaxH,
}: {
  block: SocialBlock;
  onFullscreen: (url: string) => void;
  imageMaxH?: number;
}) {
  switch (block.type) {
    case 'paragraph':
      return <Paragraph block={block} />;
    case 'heading':
      return <Heading block={block} />;
    case 'quote':
      return <Quote block={block} />;
    case 'list':
      return <List block={block} />;
    case 'code':
      return <Code block={block} />;
    case 'html':
      return <Html block={block} />;
    case 'divider':
      return <Divider />;
    case 'image':
      return (
        <ImageBlockView block={block} onFullscreen={onFullscreen} maxH={imageMaxH} />
      );
    case 'video':
      return <VideoBlockView block={block} />;
    case 'embed':
      return <EmbedView block={block} />;
    default:
      return null;
  }
}
