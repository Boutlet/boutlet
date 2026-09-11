/// <reference types="node" />

import { writeFile } from 'node:fs/promises';

import { highlightCode } from '../app/lib/shiki/code-highlight';
import {
  type CodeSampleLanguage,
  codeSampleLengths,
  codeSamples,
  getCodeSample,
} from '../app/routes/dev/boutlet-ui/stories/post/code-highlight-fixtures';

const htmlByFixtureId: Record<string, string | null> = {};

for (const language of Object.keys(codeSamples) as CodeSampleLanguage[]) {
  for (const length of codeSampleLengths) {
    const sample = getCodeSample(language, length);
    htmlByFixtureId[sample.id] = await highlightCode(sample.code, sample.language);
  }
}

await writeFile(
  new URL(
    '../app/routes/dev/boutlet-ui/stories/post/code-highlight-fixtures.generated.json',
    import.meta.url,
  ),
  `${JSON.stringify(
    {
      generatedBy: 'scripts/generate-code-highlight-fixtures.ts',
      source: 'app/lib/shiki/code-highlight.ts#highlightCode',
      htmlByFixtureId,
    },
    null,
    2,
  )}\n`,
);

console.info(`Generated ${Object.keys(htmlByFixtureId).length} code highlight fixtures.`);
