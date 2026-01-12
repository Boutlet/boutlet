import { createReactInlineContentSpec } from '@blocknote/react';

// handle mention inline content
export const Mention = createReactInlineContentSpec(
  {
    type: 'mention',
    propSchema: {
      id: { default: 'unknown' }, // @id
      name: { default: '' }, // 표시명(선택)
    },
    content: 'none',
  },
  {
    render: (props) => {
      const id = props.inlineContent.props.id as string;
      return (
        <span className="py-px font-semibold text-brand" data-mention-id={id}>
          @{id}
        </span>
      );
    },
  },
);
