import enchannels from '~/locales/en/channels';
import encomments from '~/locales/en/comments';
import eneditor from '~/locales/en/editor';
import enexplore from '~/locales/en/explore';
import enmarkets from '~/locales/en/markets';
import enposts from '~/locales/en/posts';
import enprofile from '~/locales/en/profile';
import enshared from '~/locales/en/shared';
import enshell from '~/locales/en/shell';
import enwallet from '~/locales/en/wallet';
import kochannels from '~/locales/ko/channels';
import kocomments from '~/locales/ko/comments';
import koeditor from '~/locales/ko/editor';
import koexplore from '~/locales/ko/explore';
import komarkets from '~/locales/ko/markets';
import koposts from '~/locales/ko/posts';
import koprofile from '~/locales/ko/profile';
import koshared from '~/locales/ko/shared';
import koshell from '~/locales/ko/shell';
import kowallet from '~/locales/ko/wallet';

export const uiMessages = {
  en: {
    markets: enmarkets.markets,
    comments: encomments.comments,
    editor: eneditor.editor,
    posts: enposts.posts,
    profile: enprofile.profile,
    shared: enshared.shared,
    wallet: enwallet.wallet,
    channels: enchannels.channels,
    explore: enexplore.explore,
    shell: enshell.shell,
  },
  ko: {
    markets: komarkets.markets,
    comments: kocomments.comments,
    editor: koeditor.editor,
    posts: koposts.posts,
    profile: koprofile.profile,
    shared: koshared.shared,
    wallet: kowallet.wallet,
    channels: kochannels.channels,
    explore: koexplore.explore,
    shell: koshell.shell,
  },
};
