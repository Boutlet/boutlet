import { canHighlightCode, normalizeCodeLanguage } from './code-highlight-config';
import { codeToHtml } from './shiki.bundle';

/** Shared by the server and the lazy browser worker. Failure leaves the original code readable. */
export async function highlightCode(
  code: string,
  language?: string,
): Promise<string | null> {
  if (!canHighlightCode(code, language)) return null;

  return codeToHtml(code, {
    lang: normalizeCodeLanguage(language),
    themes: { light: 'one-light', dark: 'tokyo-night' },
    defaultColor: false,
    tabindex: false,
    transformers: [
      {
        name: 'boutlet-color-only',
        tokens(lines) {
          for (const line of lines) {
            for (const token of line) {
              token.fontStyle = 0;
              if (token.htmlStyle && typeof token.htmlStyle !== 'string') {
                for (const property of Object.keys(token.htmlStyle)) {
                  if (!/^--shiki-(light|dark)$/.test(property))
                    delete token.htmlStyle[property];
                }
              }
            }
          }
        },
      },
    ],
  });
}
