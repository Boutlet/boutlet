export function resolveLegalLanguagePath(kind: 'terms' | 'privacy', raw?: string) {
  if (!raw) return { language: null, redirectPath: null, notFound: false };
  const match = /^(en|ja|ko)(?:[-_](?:[a-z]{2}|[0-9]{3}))?$/i.exec(raw);
  if (!match) return { language: null, redirectPath: null, notFound: true };
  const language = match[1].toLowerCase() as 'en' | 'ja' | 'ko';
  return {
    language,
    redirectPath: raw === language ? null : `/${kind}/${language}`,
    notFound: false,
  };
}
