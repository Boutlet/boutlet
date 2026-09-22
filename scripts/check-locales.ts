import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LANGUAGES } from '../app/common/config';
import { checkUiMessageKeys } from './check-ui-message-keys';

const REFERENCE_LANGUAGE = 'en';
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

type Leaf = {
  placeholders: string[];
  type: string;
};

async function listDirectories(directory: string) {
  const entries = await readdir(directory, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

async function listJsonFiles(directory: string, relativePath = ''): Promise<string[]> {
  const currentDirectory = path.join(directory, relativePath);
  const entries = await readdir(currentDirectory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const entryPath = path.join(relativePath, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listJsonFiles(directory, entryPath)));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      files.push(entryPath);
    }
  }

  return files.sort();
}

function getPlaceholders(value: string) {
  const placeholders = new Set<string>();
  for (const match of value.matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g)) {
    placeholders.add(match[1]);
  }
  return [...placeholders].sort();
}

function flattenLeaves(
  value: unknown,
  currentPath: string,
  leaves: Map<string, Leaf>,
  errors: string[],
) {
  if (typeof value === 'string') {
    leaves.set(currentPath, {
      placeholders: getPlaceholders(value),
      type: 'string',
    });
    return;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      leaves.set(currentPath, { placeholders: [], type: 'array' });
      return;
    }

    value.forEach((item, index) => {
      flattenLeaves(item, `${currentPath}[${index}]`, leaves, errors);
    });
    return;
  }

  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      leaves.set(currentPath, { placeholders: [], type: 'object' });
      return;
    }

    for (const [key, child] of entries) {
      flattenLeaves(child, currentPath ? `${currentPath}.${key}` : key, leaves, errors);
    }
    return;
  }

  const type = value === null ? 'null' : typeof value;
  errors.push(`${currentPath}: locale leaf values must be strings, received ${type}.`);
  leaves.set(currentPath, { placeholders: [], type });
}

async function readLocaleFile(filePath: string, errors: string[]) {
  try {
    const source = await readFile(filePath, 'utf8');
    return JSON.parse(source) as unknown;
  } catch (error) {
    errors.push(`${filePath}: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

async function checkNamespaceIndex(directory: string, label: string, errors: string[]) {
  try {
    await readFile(path.join(directory, 'index.ts'), 'utf8');
  } catch {
    errors.push(`${label}: missing namespace entry file "index.ts".`);
  }
}

function compareLeaves(
  reference: Map<string, Leaf>,
  target: Map<string, Leaf>,
  label: string,
  errors: string[],
) {
  for (const [key, referenceLeaf] of reference) {
    const targetLeaf = target.get(key);
    if (!targetLeaf) {
      errors.push(`${label}: missing key "${key}".`);
      continue;
    }

    if (referenceLeaf.type !== targetLeaf.type) {
      errors.push(
        `${label}.${key}: expected ${referenceLeaf.type}, received ${targetLeaf.type}.`,
      );
    }

    if (referenceLeaf.placeholders.join(',') !== targetLeaf.placeholders.join(',')) {
      errors.push(
        `${label}.${key}: placeholders must match [${referenceLeaf.placeholders.join(', ')}], received [${targetLeaf.placeholders.join(', ')}].`,
      );
    }
  }

  for (const key of target.keys()) {
    if (!reference.has(key)) {
      errors.push(`${label}: unexpected key "${key}".`);
    }
  }
}

async function main(localesRoot: string) {
  const errors: string[] = [];
  const supportedLanguages = [
    ...new Set(LANGUAGES.map((language) => language.toLowerCase().split('-')[0])),
  ].sort();

  if (!supportedLanguages.includes(REFERENCE_LANGUAGE)) {
    errors.push(
      `Reference language "${REFERENCE_LANGUAGE}" is not included in LANGUAGES.`,
    );
  }

  const localeDirectories = await listDirectories(localesRoot);
  for (const language of supportedLanguages) {
    if (!localeDirectories.includes(language)) {
      errors.push(`Missing locale directory for supported language "${language}".`);
    }
  }

  const referenceRoot = path.join(localesRoot, REFERENCE_LANGUAGE);
  const referenceNamespaces = await listDirectories(referenceRoot);

  for (const language of supportedLanguages) {
    const languageRoot = path.join(localesRoot, language);
    let targetNamespaces: string[] = [];
    try {
      targetNamespaces = await listDirectories(languageRoot);
    } catch {
      continue;
    }

    for (const namespace of referenceNamespaces) {
      if (!targetNamespaces.includes(namespace)) {
        errors.push(`${language}: missing namespace "${namespace}".`);
        continue;
      }

      const referenceNamespaceRoot = path.join(referenceRoot, namespace);
      const targetNamespaceRoot = path.join(languageRoot, namespace);
      await checkNamespaceIndex(targetNamespaceRoot, `${language}/${namespace}`, errors);
      const referenceFiles = await listJsonFiles(referenceNamespaceRoot);
      const targetFiles = await listJsonFiles(targetNamespaceRoot);
      const referenceFileSet = new Set(referenceFiles);
      const targetFileSet = new Set(targetFiles);

      for (const file of referenceFiles) {
        if (!targetFileSet.has(file)) {
          errors.push(`${language}/${namespace}: missing fragment "${file}".`);
          continue;
        }

        const referenceValue = await readLocaleFile(
          path.join(referenceNamespaceRoot, file),
          errors,
        );
        const targetValue = await readLocaleFile(
          path.join(targetNamespaceRoot, file),
          errors,
        );
        const referenceLeaves = new Map<string, Leaf>();
        const targetLeaves = new Map<string, Leaf>();
        flattenLeaves(referenceValue, '', referenceLeaves, errors);
        flattenLeaves(targetValue, '', targetLeaves, errors);
        compareLeaves(
          referenceLeaves,
          targetLeaves,
          `${language}/${namespace}/${file}`,
          errors,
        );
      }

      for (const file of targetFiles) {
        if (!referenceFileSet.has(file)) {
          errors.push(`${language}/${namespace}: unexpected fragment "${file}".`);
        }
      }
    }

    for (const namespace of targetNamespaces) {
      if (!referenceNamespaces.includes(namespace)) {
        errors.push(`${language}: unexpected namespace "${namespace}".`);
      }
    }
  }

  if (errors.length > 0) {
    console.error(`[locales] Validation failed with ${errors.length} error(s):`);
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }

  console.info(
    `[locales] Validated ${supportedLanguages.length} languages and ${referenceNamespaces.length} namespaces.`,
  );
}

await main(path.join(projectRoot, 'app/.server/locales'));
await main(path.join(projectRoot, 'app/locales'));

await checkUiMessageKeys(projectRoot);
