import { defaultProps } from '@boutlet/blocknote-core';
import { createReactBlockSpec } from '@boutlet/blocknote-react';

import { LinkPreviewCard } from '../../renderer/components/link-preview/link-preview-card';

export const LinkPreviewSpec = createReactBlockSpec(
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
      status: {
        default: 'pending',
        values: ['pending', 'success', 'failed', 'blocked'] as const,
      },
      fetchedAt: { default: '' },
    },
    content: 'none',
  },
  {
    meta: { selectable: true },
    render: ({ block }) => (
      <div className="w-full py-1" contentEditable={false}>
        <LinkPreviewCard data={block.props} imageMaxHeight={260} />
      </div>
    ),
  },
);
