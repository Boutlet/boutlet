import { ChannelTopic } from '~/common/channel';

export const CHANNEL_TOPIC_EMOJI_MAP: Record<ChannelTopic | 'ALL', string> = {
  ALL: '🌍',
  [ChannelTopic.FINANCE]: '💰',
  [ChannelTopic.TECHNOLOGY]: '💻',
  [ChannelTopic.GAMING]: '🎮',
  [ChannelTopic.ENTERTAINMENT]: '🎥',
  [ChannelTopic.SPORTS]: '🏆',
  [ChannelTopic.EDUCATION]: '📚',
  [ChannelTopic.HEALTH]: '🏥',
  [ChannelTopic.LIFESTYLE]: '🌟',
  [ChannelTopic.BUSINESS]: '💼',
  [ChannelTopic.ART]: '🎨',
  [ChannelTopic.SCIENCE]: '🔬',
  [ChannelTopic.HUMANITIES]: '🎓',
};
