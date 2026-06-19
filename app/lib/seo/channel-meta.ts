import { normalizeMetaText } from '~/lib/utils';

const BOUTLET_SITE_ORIGIN = 'https://www.boutlet.io';
const BOUTLET_DEFAULT_OG_IMAGE =
  'https://cdn.boutlet.io/images/medium/logo-thumbnail.png';

type ChannelMetaSource = {
  slug: string;
  name: string;
  description: string | null;
  shortDescription: string | null;
  lang: string;
  i18n?: any;
  currentAvatar?: {
    renderCache?: any;
  } | null;
  coverFile?: {
    renderCache?: any;
  } | null;
};

type BuildChannelMetaTagsArgs = {
  channel: ChannelMetaSource;
  siteTitle: string;
  siteOrigin?: string;
};

function getChannelLangBase(lang: string): string {
  return lang.toLowerCase().split('-')[0];
}

function toOgLocale(lang: string): string {
  const base = getChannelLangBase(lang);
  if (base === 'ko') return 'ko-kr';
  if (base === 'en') return 'en-us';
  if (base === 'ja') return 'ja-jp';
  return 'en-us';
}

function resolveChannelName(channel: ChannelMetaSource): string {
  const lang = getChannelLangBase(channel.lang);
  return channel.i18n?.name?.[lang] || channel.name;
}

function resolveChannelDescription(channel: ChannelMetaSource): string {
  const lang = getChannelLangBase(channel.lang);
  const raw =
    channel.i18n?.description?.[lang] ||
    channel.description ||
    channel.shortDescription ||
    '';
  return raw ? normalizeMetaText(raw) : '';
}

function getChannelCoverUrl(channel: ChannelMetaSource): string | null {
  const renderCache = channel.coverFile?.renderCache;
  return renderCache?.imageVariants?.large?.url ?? renderCache?.original?.url ?? null;
}

function getChannelAvatarUrl(channel: ChannelMetaSource): string | null {
  const renderCache = channel.currentAvatar?.renderCache;
  return (
    renderCache?.derivatives?.lg?.url ??
    renderCache?.derivatives?.md?.url ??
    renderCache?.original?.url ??
    null
  );
}

function getChannelOgImageUrl(channel: ChannelMetaSource): string {
  return (
    getChannelCoverUrl(channel) ??
    getChannelAvatarUrl(channel) ??
    BOUTLET_DEFAULT_OG_IMAGE
  );
}

export function buildChannelMetaTags({
  channel,
  siteTitle,
  siteOrigin = BOUTLET_SITE_ORIGIN,
}: BuildChannelMetaTagsArgs) {
  const name = resolveChannelName(channel);
  const description = resolveChannelDescription(channel);
  const title = `${name} | ${siteTitle}`;
  const channelUrl = `${siteOrigin}/channels/${encodeURIComponent(channel.slug)}`;
  const imageUrl = getChannelOgImageUrl(channel);
  const hasCover = Boolean(getChannelCoverUrl(channel));

  return [
    { title },
    { name: 'description', content: description },
    { tagName: 'link', rel: 'canonical', href: channelUrl },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:image', content: imageUrl },
    { property: 'og:url', content: channelUrl },
    { property: 'og:type', content: 'website' },
    { property: 'og:locale', content: toOgLocale(channel.lang) },
    {
      property: 'twitter:card',
      content: hasCover ? 'summary_large_image' : 'summary',
    },
    { property: 'twitter:site', content: '@boutlet' },
    { property: 'twitter:title', content: title },
    { property: 'twitter:description', content: description },
    { property: 'twitter:image', content: imageUrl },
  ];
}
