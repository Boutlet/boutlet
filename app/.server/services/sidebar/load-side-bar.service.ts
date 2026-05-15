import { findChannelsBySlugs } from '../channels/channels.service';
import { sideBarCookie } from '../cookies/cookie.service';

export const loadSidebar = async (request: Request) => {
  const { sideBar } = await sideBarCookie(request);
  let feedChannels: Awaited<ReturnType<typeof findChannelsBySlugs>> = [];

  if (sideBar.feedChannels?.length) {
    const channelsBySlug = new Map(
      (await findChannelsBySlugs(sideBar.feedChannels)).map((channel) => [
        channel.slug,
        channel,
      ]),
    );
    feedChannels = sideBar.feedChannels
      .map((slug) => channelsBySlug.get(slug))
      .filter((channel): channel is NonNullable<typeof channel> => channel != null);
  }

  return {
    sideBar,
    feedChannels,
    selectedFeedChannel: sideBar.selectedFeedChannel,
  };
};
