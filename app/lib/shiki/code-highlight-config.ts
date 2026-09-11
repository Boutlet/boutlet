// Keep this module free of Shiki runtime imports: renderers use it before loading a worker.
// Bump when upgrading Shiki, grammars, themes, engine settings or HTML transforms to invalidate results.
export const CODE_HIGHLIGHT_VERSION = 'boutlet-code-v2-shiki-3.23.0-es2018';

export const CODE_LANGUAGE_ALIASES = {
  typescript: 'typescript',
  ts: 'typescript',
  cts: 'typescript',
  mts: 'typescript',
  javascript: 'javascript',
  js: 'javascript',
  cjs: 'javascript',
  mjs: 'javascript',
  tsx: 'tsx',
  jsx: 'jsx',
  json: 'json',
  shellscript: 'shellscript',
  bash: 'shellscript',
  sh: 'shellscript',
  shell: 'shellscript',
  zsh: 'shellscript',
  css: 'css',
  html: 'html',
  markdown: 'markdown',
  md: 'markdown',
  cpp: 'cpp',
  'c++': 'cpp',
  csharp: 'csharp',
  'c#': 'csharp',
  cs: 'csharp',
  csv: 'csv',
  dart: 'dart',
  docker: 'docker',
  dockerfile: 'docker',
  java: 'java',
  kotlin: 'kotlin',
  kt: 'kotlin',
  kts: 'kotlin',
  php: 'php',
  prisma: 'prisma',
  python: 'python',
  py: 'python',
  rust: 'rust',
  rs: 'rust',
  solidity: 'solidity',
  sql: 'sql',
  swift: 'swift',
  xml: 'xml',
  yaml: 'yaml',
  yml: 'yaml',
} as const;

export type CodeHighlightLanguage =
  | (typeof CODE_LANGUAGE_ALIASES)[keyof typeof CODE_LANGUAGE_ALIASES]
  | 'text';

export const CODE_HIGHLIGHT_LIMITS = {
  maxCharacters: 50_000,
  maxLines: 1_000,
  maxLineLength: 2_000,
} as const;

export function normalizeCodeLanguage(language?: string): CodeHighlightLanguage {
  const key = language?.trim().toLowerCase();
  return key && Object.hasOwn(CODE_LANGUAGE_ALIASES, key)
    ? CODE_LANGUAGE_ALIASES[key as keyof typeof CODE_LANGUAGE_ALIASES]
    : 'text';
}

export function canHighlightCode(code: string, language?: string): boolean {
  if (
    !code ||
    normalizeCodeLanguage(language) === 'text' ||
    code.length > CODE_HIGHLIGHT_LIMITS.maxCharacters
  )
    return false;

  let lineCount = 1;
  let lineLength = 0;
  for (let index = 0; index < code.length; index += 1) {
    const character = code.charCodeAt(index);
    if (character === 10 || character === 13) {
      if (character === 13 && code.charCodeAt(index + 1) === 10) index += 1;
      lineCount += 1;
      lineLength = 0;
      if (lineCount > CODE_HIGHLIGHT_LIMITS.maxLines) return false;
    } else {
      lineLength += 1;
      if (lineLength > CODE_HIGHLIGHT_LIMITS.maxLineLength) return false;
    }
  }
  return true;
}

export function getCodeHighlightKey(code: string, language?: string): string {
  return JSON.stringify([CODE_HIGHLIGHT_VERSION, normalizeCodeLanguage(language), code]);
}
