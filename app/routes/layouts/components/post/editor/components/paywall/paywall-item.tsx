import type { BlockNoteEditor } from '@blocknote/core';
import { insertOrUpdateBlockForSlashMenu } from '@blocknote/core/extensions';
import type { DefaultReactSuggestionItem } from '@blocknote/react';
import { MdPayments } from 'react-icons/md';

import { Network } from '~/common/network';

import { PAYWALL_DICTIONARY } from '../../locales/paywall';

function createStablePaywallKey() {
  return `pw_${crypto.randomUUID().replace(/-/g, '')}`;
}

export function insertPaywallItem(
  editor: BlockNoteEditor<any>,
  lang: string,
): DefaultReactSuggestionItem {
  const dict = PAYWALL_DICTIONARY[lang] ?? PAYWALL_DICTIONARY.en;

  return {
    title: dict.paywall.title,
    subtext: dict.paywall.subtext,
    aliases: dict.paywall.aliases,
    group: dict.paywall.group,
    icon: <MdPayments size={18} />,
    onItemClick: () => {
      insertOrUpdateBlockForSlashMenu(editor, {
        type: 'paywall',
        props: {
          key: createStablePaywallKey(),
          title: '',
          description: '',
          optionLabel: '',
          network: Network.BASE,
          token: 'USDC',
          price: '1',
          payTo: '',
          settlementMethod: 'x402',
          isDefault: 'true',
          limitedSaleEnabled: 'false',
          maxSupply: '',
          saleEndsAt: '',
          reserveSeconds: '',
        },
        content: undefined,
        children: [
          {
            type: 'paragraph',
            content: '',
          },
        ],
      });
    },
  };
}
