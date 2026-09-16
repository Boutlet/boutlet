import { defaultProps } from '@boutlet/blocknote-core';
import { createReactBlockSpec } from '@boutlet/blocknote-react';
import { LockKeyholeIcon } from 'lucide-react';

// Retain legacy boundary metadata and editable children when opening existing drafts.
// Creation/settings are intentionally not offered by this editor's command menu.
export const PaywallSpec = createReactBlockSpec(
  {
    type: 'paywall',
    propSchema: {
      ...defaultProps,
      key: { default: '' },
      title: { default: '' },
      description: { default: '' },
      optionsJson: { default: '[]' },
      thumbnailJson: { default: '' },
    },
    content: 'none',
  },
  {
    meta: { selectable: true },
    render: ({ block }) => (
      <div
        className="flex w-full items-center gap-3 rounded-lg border border-border bg-surface-raised p-4"
        contentEditable={false}
      >
        <LockKeyholeIcon className="size-5 shrink-0 text-muted-foreground" />
        <div>
          <p className="text-sm font-medium">{block.props.title || '유료 콘텐츠'}</p>
          <p className="text-xs text-muted-foreground">
            기존 유료 콘텐츠와 결제 설정이 보존되어 있어요.
          </p>
        </div>
      </div>
    ),
  },
);
