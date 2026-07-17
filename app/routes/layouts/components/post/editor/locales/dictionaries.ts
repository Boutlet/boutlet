import { en, ja, ko } from '@crispy43/blocknote-core/locales';

export const enDictionary: typeof en = {
  ...en,
  toggle_blocks: {
    ...en.toggle_blocks,
    add_block_button: 'Click to add content or initialize a Paywall block.',
  },
};

export const koDictionary: typeof ko = {
  ...ko,
  placeholders: {
    ...ko.placeholders,
    default: '내용을 입력하세요. 명령어 사용은 / 키를 누르세요.',
  },
  slash_menu: {
    ...ko.slash_menu,
    emoji: {
      ...ko.slash_menu.emoji,
      subtext: '이모지를 추가합니다.',
    },
  },
  toggle_blocks: {
    ...ko.toggle_blocks,
    add_block_button: '유료 블록 내용을 추가하거나 초기화하려면 클릭하세요.',
  },
};

export const jaDictionary: typeof ja = {
  ...ja,
  toggle_blocks: {
    ...ja.toggle_blocks,
    add_block_button:
      'コンテンツを追加するか、ペイウォールブロックを初期化するにはクリックしてください。',
  },
};
