import { defaultProps } from '@boutlet/blocknote-core';
import { createReactBlockSpec } from '@boutlet/blocknote-react';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  EyeIcon,
  SlidersHorizontalIcon,
} from 'lucide-react';
import { useState } from 'react';

import { LockIcon } from '~/components/icons/lock-icon';
import { Button } from '~/components/ui/primitives/button';

import { usePaywallEditorContext } from '../paywall/paywall-context';
import { usePaywallCopy } from '../paywall/paywall-copy';
import { parsePaywallOptions } from '../paywall/paywall-document';

// The native BlockNote child group remains the editable document. The header only
// opens local settings; invalid or half-entered prices never reach autosave.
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
      salePolicyJson: { default: '' },
    },
    content: 'none',
  },
  {
    meta: { selectable: true, isolating: true },
    render: function PaywallContent({ block, editor }) {
      const copy = usePaywallCopy();
      const actions = usePaywallEditorContext();
      const [collapsed, setCollapsed] = useState(false);
      let prices = '';
      try {
        prices = parsePaywallOptions(block.props.optionsJson)
          .map((option) => `${option.price} ${option.token}`)
          .join(' / ');
      } catch {
        /* Keep an invalid legacy block intact; document validation handles it. */
      }
      const editable = editor.isEditable && actions?.enabled;
      return (
        <div
          className="w-full min-w-0 bg-brand-soft/35 px-3 py-3 t:px-4"
          data-editor-paywall-header
          data-paywall-collapsed={String(collapsed)}
          contentEditable={false}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-brand-text">
              <LockIcon aria-hidden="true" className="size-4 shrink-0" />
              {copy.section}
            </span>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="text-sm font-semibold wrap-anywhere tabular-nums">
                {prices}
              </span>
              {editable && (
                <Button
                  appearance="outline"
                  tone="neutral"
                  size="xs"
                  disabled={actions.disabled}
                  onClick={() => actions.edit(block.id)}
                >
                  <SlidersHorizontalIcon aria-hidden="true" className="size-4" />
                  {copy.settings}
                </Button>
              )}
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-brand-text">{copy.scope}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
            {actions?.enabled && (
              <Button
                appearance="ghost"
                tone="neutral"
                size="xs"
                disabled={actions.disabled}
                onClick={() => actions.preview(block.id)}
              >
                <EyeIcon aria-hidden="true" className="size-4" />
                {copy.preview}
              </Button>
            )}
            <Button
              appearance="ghost"
              tone="neutral"
              size="xs"
              aria-expanded={!collapsed}
              onClick={() => setCollapsed(!collapsed)}
            >
              {collapsed ? (
                <ChevronDownIcon aria-hidden="true" className="size-4" />
              ) : (
                <ChevronUpIcon aria-hidden="true" className="size-4" />
              )}
              {collapsed ? copy.expand : copy.collapse}
            </Button>
          </div>
          {/* Kept inside this NodeView: mutating the parent contentDOM would
              trigger ProseMirror's DOM observer and may reparse the document. */}
          <span data-editor-paywall-end>{copy.end}</span>
        </div>
      );
    },
  },
);
