import { createReactBlockSpec } from '@boutlet/blocknote-react';

import { PaidServiceWidget } from '~/components/domain/paid-services/service-widget';
import { useUiLanguage } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';
import { paidServicePath } from '~/lib/paid-services/paths';

import { usePaidServiceEditor } from '../service/service-context';

function PaidServiceBlock({
  serviceId,
  planId,
  editable,
  selectBlock,
}: {
  serviceId: string;
  planId?: string;
  editable: boolean;
  selectBlock: () => void;
}) {
  const editorActions = usePaidServiceEditor();
  const copy = serviceCopy(useUiLanguage());
  if (!editorActions && !editable) {
    return (
      <div contentEditable={false} className="w-full min-w-0">
        <PaidServiceWidget serviceId={serviceId} planId={planId} />
      </div>
    );
  }
  return (
    <button
      type="button"
      disabled={!editable || editorActions?.disabled}
      aria-label={copy.selectServiceBlock}
      contentEditable={false}
      data-no-post-open
      className="w-full min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        event.stopPropagation();
        selectBlock();
      }}
    >
      <PaidServiceWidget serviceId={serviceId} planId={planId} mode="preview" />
    </button>
  );
}

export const PaidServiceSpec = createReactBlockSpec(
  {
    type: 'paidService',
    propSchema: { serviceId: { default: '' }, planId: { default: '' } },
    content: 'none',
  },
  {
    meta: { selectable: true },
    render: ({ block, editor }) => (
      <PaidServiceBlock
        {...block.props}
        editable={editor.isEditable}
        selectBlock={() => {
          editor.setTextCursorPosition(block.id);
          editor.focus();
        }}
      />
    ),
    toExternalHTML: ({ block }) => (
      <a href={paidServicePath(block.props) ?? undefined}>Service</a>
    ),
  },
);
