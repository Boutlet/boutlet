import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import ts from 'typescript';

import { uiMessages } from '../app/lib/i18n/messages';

/** Validate literal message references, including keys stored in menus and label maps. */
export async function checkUiMessageKeys(projectRoot: string) {
  const dictionaries = uiMessages.en as Record<string, Record<string, string>>;
  const errors: string[] = [];
  let references = 0;
  async function walk(directory: string) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!['locales', 'dev', '.server'].includes(entry.name)) await walk(file);
        continue;
      }
      if (!/\.tsx?$/.test(entry.name) || /\.(test|d)\.tsx?$/.test(entry.name)) continue;
      const source = await readFile(file, 'utf8');
      const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
      function visit(node: ts.Node) {
        if (ts.isStringLiteral(node)) {
          const [namespace, key, extra] = node.text.split('.');
          const dictionary = dictionaries[namespace];
          // A prefix such as 'wallet.network_' is resolved dynamically at runtime.
          const isPrefix =
            ts.isBinaryExpression(node.parent) &&
            node.parent.operatorToken.kind === ts.SyntaxKind.PlusToken;
          if (dictionary && key && !extra && !isPrefix) {
            references++;
            if (!Object.hasOwn(dictionary, key)) {
              const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
              errors.push(
                path.relative(projectRoot, file) +
                  ':' +
                  line +
                  ': unknown message ' +
                  node.text,
              );
            }
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(ast);
    }
  }
  await walk(path.join(projectRoot, 'app'));
  if (errors.length) {
    for (const error of errors) console.error('[locales] ' + error);
    process.exitCode = 1;
  } else {
    console.info('[locales] Validated ' + references + ' UI message references.');
  }
}
