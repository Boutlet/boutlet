import type { BlockNoteEditor } from '@crispy43/blocknote-core';
import { insertOrUpdateBlockForSlashMenu } from '@crispy43/blocknote-core/extensions';
import type { DefaultReactSuggestionItem } from '@crispy43/blocknote-react';
import { MdPayments } from 'react-icons/md';

import { PayableToken } from '~/common/config';
import { Network } from '~/common/network';

import { PAYWALL_DICTIONARY } from '../../locales/paywall';

function createStablePaywallKey() {
  return `pw_${crypto.randomUUID().replace(/-/g, '')}`;
}

function createOptionId() {
  return `pwo_${crypto.randomUUID().replace(/-/g, '')}`;
}

function createDefaultOptionsJson() {
  return JSON.stringify([
    {
      id: createOptionId(),
      optionLabel: '',
      network: Network.GIWA_SEPOLIA,
      token: PayableToken.T_USDC,
      price: '',
      payTo: '',
      settlementMethod: 'x402',
      isDefault: 'true',
    },
  ]);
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
          optionsJson: createDefaultOptionsJson(),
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
