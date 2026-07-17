import { defaultProps } from '@crispy43/blocknote-core';
import { createReactBlockSpec } from '@crispy43/blocknote-react';

import { LinkPreviewEditorBlockCard } from './link-preview-card';

export const LinkPreviewBlockSpec = createReactBlockSpec(
  {
    type: 'linkPreview',
    propSchema: {
      ...defaultProps,
      url: { default: '' },
      linkPreviewId: { default: '' },
      normalizedUrl: { default: '' },
      title: { default: '' },
      description: { default: '' },
      siteName: { default: '' },
      faviconUrl: { default: '' },
      imageJson: { default: '' },
      status: { default: 'pending' },
      fetchedAt: { default: '' },
    },
    content: 'none',
  },
  {
    meta: {
      selectable: true,
    },
    render: ({ block }) => {
      return (
        <div className="w-full py-1" contentEditable={false}>
          <LinkPreviewEditorBlockCard
            data={{
              url: String(block.props.url ?? ''),
              title: String(block.props.title ?? ''),
              description: String(block.props.description ?? ''),
              siteName: String(block.props.siteName ?? ''),
              faviconUrl: String(block.props.faviconUrl ?? ''),
              imageJson: String(block.props.imageJson ?? ''),
              status:
                (block.props.status as 'pending' | 'success' | 'failed' | 'blocked') ??
                'pending',
            }}
          />
        </div>
      );
    },
  },
);
