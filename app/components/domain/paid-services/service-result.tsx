import { type ReactNode, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import { extractPostInlineText } from '~/common/utils/post-localization';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import { Button } from '~/components/ui/primitives/button';
import { useUiLanguage } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';
import { serviceResultBlocks } from '~/lib/paid-services/result';
import type { ResultDto } from '~/lib/paid-services/types';

function ExternalResultBlock({ live, children }: { live: boolean; children: ReactNode }) {
  const copy = serviceCopy(useUiLanguage());
  const [activated, setActivated] = useState(false);
  if (activated) return children;
  return (
    <div className="my-4 rounded-xl border border-border-subtle p-4">
      <p className="mb-3 text-sm text-muted-foreground">{copy.providerNotice}</p>
      <Button appearance="outline" size="sm" onClick={() => setActivated(true)}>
        {live ? copy.live : copy.providerLink}
      </Button>
    </div>
  );
}

function privateBlock(block: PostBlock, content: ReactNode) {
  if (
    block.type === 'embed' ||
    block.type === 'linkPreview' ||
    block.type === 'cryptoTicker'
  ) {
    return (
      <ExternalResultBlock live={block.type === 'cryptoTicker'}>
        {content}
      </ExternalResultBlock>
    );
  }
  return content;
}

export function ServiceResultDocument({
  result,
  onRefresh,
  displayedTitle,
  codeHtmlsById,
}: {
  result: Pick<ResultDto, 'id' | 'document' | 'markdown' | 'filesById'>;
  onRefresh: () => void;
  displayedTitle?: string;
  codeHtmlsById?: Record<string, string>;
}) {
  const blocks = serviceResultBlocks(result.document);
  if (blocks) {
    const first = blocks[0];
    const duplicate =
      displayedTitle &&
      first?.type === 'heading' &&
      first.level === 1 &&
      extractPostInlineText(first.content).trim() === displayedTitle.trim();
    return (
      <PostDocumentRenderer
        key={result.id}
        document={{ version: 1, blocks: duplicate ? blocks.slice(1) : blocks }}
        assets={{ filesById: result.filesById, codeHtmlsById }}
        media={{ onRefreshFile: onRefresh }}
        presentation={{ variant: 'article', mentionMode: 'none' }}
        wrapBlock={privateBlock}
      />
    );
  }
  const markdown = result.markdown ?? '';
  const firstHeading = /^\s*#\s+([^\n]+)(?:\n|$)/.exec(markdown);
  const omitHeading =
    firstHeading && displayedTitle && firstHeading[1].trim() === displayedTitle.trim();
  return (
    <div className="prose max-w-none text-foreground">
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        components={{
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-text underline"
            >
              {children}
            </a>
          ),
        }}
      >
        {omitHeading ? markdown.slice(firstHeading[0].length) : markdown}
      </ReactMarkdown>
    </div>
  );
}
