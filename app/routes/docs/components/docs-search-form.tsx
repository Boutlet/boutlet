import { Search } from 'lucide-react';
import { Form } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import { Field, FieldLabel } from '~/components/ui/primitives/field';
import { Input } from '~/components/ui/primitives/input';
import type { DocsLocale } from '~/lib/docs/locales';
import { docsSearchPath } from '~/lib/docs/paths';

import type { DocsCopy } from '../docs.types';

export function DocsSearchForm({
  locale,
  copy,
  query = '',
}: {
  locale: DocsLocale;
  copy: DocsCopy;
  query?: string;
}) {
  return (
    <Form
      method="get"
      action={docsSearchPath(locale)}
      role="search"
      className="flex w-full items-end gap-2"
    >
      <Field className="min-w-0 flex-1">
        <FieldLabel className="sr-only">{copy.search}</FieldLabel>
        <Input
          key={`${locale}:${query}`}
          name="q"
          type="search"
          defaultValue={query}
          maxLength={160}
          autoComplete="off"
          placeholder={copy.searchPlaceholder}
          className="h-10 bg-background shadow-none"
        />
      </Field>
      <Button
        type="submit"
        appearance="soft"
        tone="neutral"
        className="h-10"
        aria-label={copy.search}
      >
        <Search aria-hidden="true" />
        <span className="hidden t:inline">{copy.search}</span>
      </Button>
    </Form>
  );
}
