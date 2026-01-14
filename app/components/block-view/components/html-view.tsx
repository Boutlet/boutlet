import DOMPurify from 'dompurify';

import type { HtmlBlock } from '~/lib/social-note/types/social-block';

export const Html: React.FC<{ block: HtmlBlock }> = ({ block }) => (
  <div
    className="prose prose-invert max-w-none"
    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.html) }}
  />
);
