import type { BlockNoteEditor } from '@blocknote/core';
import { insertOrUpdateBlockForSlashMenu } from '@blocknote/core/extensions';
import type { DefaultReactSuggestionItem } from '@blocknote/react';
import { MdPayments } from 'react-icons/md';

import { PAYWALL_DICTIONARY } from '../../locales/paywall';

// 커스텀 슬래시 메뉴에 추가
export function insertPaywallItem(
  editor: BlockNoteEditor<any>,
  lang: string,
): DefaultReactSuggestionItem {
  return {
    title: PAYWALL_DICTIONARY[lang].paywall.title,
    subtext: PAYWALL_DICTIONARY[lang].paywall.subtext,
    aliases: PAYWALL_DICTIONARY[lang].paywall.aliases,
    group: PAYWALL_DICTIONARY[lang].paywall.group,
    icon: <MdPayments size={18} />,
    onItemClick: () => {
      insertOrUpdateBlockForSlashMenu(editor, {
        type: 'paywall',
        props: {
          price: '1',
          token: 'USDC',
        },
        content: '',
        children: [{ type: 'paragraph', content: '' }],
      });
    },
  };
}
