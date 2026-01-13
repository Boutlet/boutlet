import { en, ja, ko } from '@blocknote/core/locales';

export const enDictionary: typeof en = {
  ...en,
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
};

export const jaDictionary: typeof ja = {
  ...ja,
};
