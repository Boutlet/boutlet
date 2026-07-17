import { createReactInlineContentSpec } from '@crispy43/blocknote-react';

export const Mention = createReactInlineContentSpec(
  {
    type: 'mention',
    propSchema: {
      id: { default: '' }, // user id
      handle: { default: '' },
      displayName: { default: '' },
    },
    content: 'none',
  },
  {
    render: (props) => {
      const handle = props.inlineContent.props.handle as string;
      return (
        <span
          className="rounded-sm px-0.5 py-px font-semibold text-brand"
          data-mention-user-id={props.inlineContent.props.id}
          data-mention-handle={handle}
        >
          @{handle}
        </span>
      );
    },
  },
);
