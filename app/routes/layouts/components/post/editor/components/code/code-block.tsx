import { createCodeBlockSpec } from '@blocknote/core';

import type { Theme } from '~/hooks/use-theme';
import { createHighlighter } from '~/lib/shiki/shiki.bundle';

export const CodeBlockSpec = (theme: Theme) =>
  createCodeBlockSpec({
    indentLineWithTab: true,
    defaultLanguage: 'typescript',
    supportedLanguages: {
      typescript: {
        name: 'TypeScript',
        aliases: ['ts'],
      },
      tsx: {
        name: 'TSX',
      },
      javascript: {
        name: 'JavaScript',
        aliases: ['js'],
      },
      jsx: {
        name: 'JSX',
      },
      json: {
        name: 'JSON',
      },
      bash: {
        name: 'Bash',
        aliases: ['sh'],
      },
      css: {
        name: 'CSS',
      },
      html: {
        name: 'HTML',
      },
    },
    createHighlighter: () =>
      createHighlighter({
        themes: theme === 'light' ? ['one-light'] : ['tokyo-night'],
        langs: [],
      }),
  });
