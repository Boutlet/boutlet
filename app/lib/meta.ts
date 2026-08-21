import type { CommonJson } from '~/.server/locales/locales.types';

interface MergeMetaArgs {
  t: CommonJson;
  matches: Record<string, any>[];
}

export const mergeMeta = ({ t, matches }: MergeMetaArgs) => {
  const parentMeta = matches.flatMap((m) => m.meta ?? []);
  const inheritedMeta = parentMeta.filter((descriptor) => {
    if ('title' in descriptor) return false;

    if ('name' in descriptor) {
      return !['description', 'twitter:title', 'twitter:description'].includes(
        descriptor.name,
      );
    }

    if ('property' in descriptor) {
      return ![
        'og:title',
        'og:description',
        'twitter:title',
        'twitter:description',
      ].includes(descriptor.property);
    }

    return true;
  });
  const seen = new Set<string>();
  const uniqueInheritedMeta = inheritedMeta.filter((descriptor) => {
    const key = JSON.stringify(descriptor);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return [
    ...uniqueInheritedMeta,
    { title: t.meta.title },
    { name: 'description', content: t.meta.description },
    { property: 'og:title', content: t.meta.title },
    { property: 'og:description', content: t.meta.description },
    { name: 'twitter:title', content: t.meta.title },
    { name: 'twitter:description', content: t.meta.description },
  ];
};
