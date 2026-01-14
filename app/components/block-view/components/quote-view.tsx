import type { QuoteBlock } from '~/lib/social-note/types/social-block';

import { renderInline } from './inline-view';

export const Quote: React.FC<{ block: QuoteBlock }> = ({ block }) => (
  <blockquote className="border-l-4 border-border pl-4 text-foreground/80">
    {renderInline(block.children)}
    {block.cite && <cite className="mt-2 block text-sm opacity-70">— {block.cite}</cite>}
  </blockquote>
);
