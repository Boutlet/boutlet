import type { CommonJson } from '~/.server/locales/locales.types';

interface MergeMetaArgs {
  t: CommonJson;
  matches: Record<string, any>[];
}

export const mergeMeta = ({ t, matches }: MergeMetaArgs) => {
  const parentMeta = matches.flatMap((m) => m.meta ?? []);
  const withoutTitle = parentMeta.filter((d) => !('title' in d));
  const withoutDescription = withoutTitle.filter(
    (d) => !('name' in d && d.name === 'description'),
  );
  return [
    ...withoutDescription,
    { title: t.meta.title },
    { name: 'description', content: t.meta.description },
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: t.meta.title },
    { property: 'og:description', content: t.meta.description },
    {
      property: 'og:image',
      content: 'https://www.boutlet.io/images/medium/logo-thumbnail.png',
    },
  ];
};
