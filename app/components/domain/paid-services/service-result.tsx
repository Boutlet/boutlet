import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import { Button } from '~/components/ui/primitives/button';
import { useUiLanguage } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';
import { serviceResultBlocks } from '~/lib/paid-services/result';
import type { ResultDto } from '~/lib/paid-services/types';

function ResultBlock({
  block,
  filesById,
  onRefresh,
}: {
  block: PostBlock;
  filesById: ResultDto['filesById'];
  onRefresh: () => void;
}) {
  const copy = serviceCopy(useUiLanguage());
  const [activated, setActivated] = useState(false);
  const external = ['embed', 'linkPreview', 'cryptoTicker'].includes(block.type);
  return (
    <div>
      {external && !activated ? (
        <div className="my-4 rounded-xl border border-border-subtle p-4">
          <p className="mb-3 text-sm text-muted-foreground">{copy.providerNotice}</p>
          <Button appearance="outline" size="sm" onClick={() => setActivated(true)}>
            {block.type === 'cryptoTicker' ? copy.live : copy.providerLink}
          </Button>
        </div>
      ) : (
        <PostDocumentRenderer
          document={{ version: 1, blocks: [block] }}
          assets={{ filesById }}
          media={{ onRefreshFile: onRefresh }}
          presentation={{
            variant: 'article',
            mentionMode: 'none',
            codeHighlight: 'plain',
          }}
          clamp={false}
        />
      )}
    </div>
  );
}
/** Private runs use the shared block renderer, but never auto-contact external services. */
export function ServiceResultDocument({
  result,
  onRefresh,
}: {
  result: ResultDto;
  onRefresh: () => void;
}) {
  const blocks = serviceResultBlocks(result.document);
  if (blocks)
    return (
      <div>
        {blocks.map((block, index) => (
          <ResultBlock
            key={`${result.id}:${block.id}:${index}`}
            block={block}
            filesById={result.filesById}
            onRefresh={onRefresh}
          />
        ))}
      </div>
    );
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
        {result.markdown ?? ''}
      </ReactMarkdown>
    </div>
  );
}
