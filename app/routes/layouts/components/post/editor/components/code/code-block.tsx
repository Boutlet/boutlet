import { createCodeBlockSpec } from '@crispy43/blocknote-core';

import type { Theme } from '~/hooks/use-theme';
import { createHighlighter } from '~/lib/shiki/shiki.bundle';

export const CodeBlockSpec = (theme: Theme) =>
  createCodeBlockSpec({
    indentLineWithTab: true,
    defaultLanguage: 'markdown',
    supportedLanguages: {
      // 언어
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
      python: {
        name: 'Python',
        aliases: ['py'],
      },
      rust: {
        name: 'Rust',
        aliases: ['rs'],
      },
      cpp: {
        name: 'C++',
        aliases: ['cpp', 'c++'],
      },
      csharp: {
        name: 'C#',
        aliases: ['c#', 'cs'],
      },
      java: {
        name: 'Java',
        aliases: ['java'],
      },
      kotlin: {
        name: 'Kotlin',
        aliases: ['kt'],
      },
      swift: {
        name: 'Swift',
        aliases: ['swift'],
      },
      php: {
        name: 'PHP',
        aliases: ['php'],
      },
      solidity: {
        name: 'Solidity',
        aliases: ['sol'],
      },

      // 마크업, 마크다운
      html: {
        name: 'HTML',
      },
      markdown: {
        name: 'Markdown',
        aliases: ['md'],
      },
      css: {
        name: 'CSS',
      },

      // 파일 형식
      json: {
        name: 'JSON',
      },
      yaml: {
        name: 'YAML',
        aliases: ['yml'],
      },
      xml: {
        name: 'XML',
      },
      csv: {
        name: 'CSV',
      },
      dockerfile: {
        name: 'Dockerfile',
        aliases: ['docker'],
      },
      prisma: {
        name: 'Prisma',
        aliases: ['prisma'],
      },

      // 쉘스크립트, DB
      bash: {
        name: 'Bash',
        aliases: ['sh'],
      },
      sql: {
        name: 'SQL',
      },
    },
    createHighlighter: () =>
      createHighlighter({
        themes: theme === 'light' ? ['one-light'] : ['tokyo-night'],
        langs: [],
      }),
  });
