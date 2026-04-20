import { findChannelsBySlugs } from '../channels/channels.service';
import { sideBarCookie } from '../cookies/cookie.service';

export const loadSidebar = async (request: Request) => {
  const { sideBar } = await sideBarCookie(request);
  const feedChannels = sideBar.feedChannels
    ? await findChannelsBySlugs(sideBar.feedChannels)
    : [];
  return {
    sideBar,
    feedChannels,
    selectedFeedChannel: sideBar.selectedFeedChannel,
  };
};
