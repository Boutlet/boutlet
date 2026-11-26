import { ShoppingBag } from 'lucide-react';

import { LockIcon } from '~/components/icons/lock-icon';
import { ServiceProductIcon } from '~/components/icons/service-product-icon';
import { MenuItem } from '~/components/ui/primitives/menu';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';

import { usePaywallEditorContext } from '../paywall/paywall-context';
import { usePaywallCopy } from '../paywall/paywall-copy';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import { usePaidServiceEditor } from '../service/service-context';
import { EditorToolbarMenu } from './editor-toolbar-menu';

export function EditorPaidContentMenu({
  editor,
  disabled,
}: {
  editor: PostEditorInstance;
  disabled: boolean;
}) {
  const ui = useUiTranslation();
  const paywall = usePaywallEditorContext();
  const paidCopy = usePaywallCopy();
  const service = usePaidServiceEditor();
  const serviceLabel = serviceCopy(useUiLanguage()).service;
  const createSection = paywall?.enabled && !paywall.published ? paywall.create : null;
  if (!createSection && !service?.enabled) return null;

  return (
    <EditorToolbarMenu
      label={ui('editor.paidContent_db984')}
      icon={<ShoppingBag aria-hidden="true" className="size-4" />}
      disabled={disabled}
    >
      {createSection && (
        <MenuItem
          disabled={disabled}
          onClick={() =>
            createSection(editor.getSelection()?.blocks.map((block) => block.id))
          }
        >
          <LockIcon aria-hidden="true" />
          {paidCopy.section}
        </MenuItem>
      )}
      {service?.enabled && (
        <MenuItem disabled={disabled} onClick={service.create}>
          <ServiceProductIcon aria-hidden="true" />
          {serviceLabel}
        </MenuItem>
      )}
    </EditorToolbarMenu>
  );
}
