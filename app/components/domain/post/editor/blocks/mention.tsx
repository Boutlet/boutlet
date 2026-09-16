import { createReactInlineContentSpec } from '@boutlet/blocknote-react';

export const MentionSpec = createReactInlineContentSpec(
  {
    type: 'mention',
    propSchema: {
      id: { default: '' },
      handle: { default: '' },
      displayName: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ inlineContent }) => (
      <span
        className="rounded-sm px-0.5 font-medium text-brand"
        data-mention-user-id={inlineContent.props.id}
        data-mention-handle={inlineContent.props.handle}
      >
        @{inlineContent.props.handle}
      </span>
    ),
  },
);
