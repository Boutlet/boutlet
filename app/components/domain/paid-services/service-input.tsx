import { type ChangeEvent, useId } from 'react';

import { Checkbox } from '~/components/ui/primitives/checkbox';
import { Input } from '~/components/ui/primitives/input';
import { TextArea } from '~/components/ui/primitives/text-area';
import {
  SERVICE_SINGLE_LINE_MAX_LENGTH,
  serviceInputFields,
} from '~/lib/paid-services/input';
import type { ServiceInputFieldTranslations } from '~/lib/paid-services/types';

import { ServiceSelect } from './service-ui';

export function ServiceInput({
  schema,
  source = 'stored',
  values,
  onChange,
  disabled,
  translations,
}: {
  schema: Record<string, unknown>;
  source?: 'stored' | 'authored';
  values: Record<string, string | boolean>;
  onChange: (values: Record<string, string | boolean>) => void;
  disabled?: boolean;
  translations?: ServiceInputFieldTranslations;
}) {
  const formId = useId();
  return (
    <fieldset data-service-input disabled={disabled} className="grid gap-5">
      {serviceInputFields(schema, source).map(({ name, field, required }) => {
        const translation = translations?.[name];
        const label = translation?.title || (field.title ?? name);
        const title = `${label}${required ? ' *' : ''}`;
        const help = translation?.description || field.description;
        const description = typeof help === 'string' && help.trim();
        const descriptionId = description ? `${formId}-${name}-description` : undefined;
        const set = (value: string | boolean) => onChange({ ...values, [name]: value });
        let control;
        if (field.type === 'boolean') {
          control = (
            <label className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={values[name] === true}
                aria-describedby={descriptionId}
                onCheckedChange={(checked) => set(checked)}
              />
              {title}
            </label>
          );
        } else if (field.enum) {
          control = (
            <ServiceSelect
              label={title}
              describedBy={descriptionId}
              value={String(values[name] ?? '')}
              onChange={set}
              options={[
                { value: '', label: '—' },
                ...field.enum.map((value) => ({ value, label: value })),
              ]}
            />
          );
        } else {
          const inputProps = {
            required,
            'aria-describedby': descriptionId,
            value: String(values[name] ?? ''),
            onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              set(event.target.value),
          };
          let input;
          if (field.type === 'string') {
            const maxLength = field.maxLength ?? 16000;
            const textProps = { ...inputProps, maxLength, minLength: field.minLength };
            const type =
              field['x-boutlet-control'] ??
              (maxLength <= SERVICE_SINGLE_LINE_MAX_LENGTH ? 'input' : 'textarea');
            input =
              type === 'textarea' ? (
                <TextArea {...textProps} rows={3} />
              ) : (
                <Input {...textProps} type="text" />
              );
          } else {
            input = (
              <Input
                {...inputProps}
                type="number"
                min={field.minimum}
                max={field.maximum}
                step={field.type === 'integer' ? 1 : 'any'}
              />
            );
          }
          control = (
            <label className="grid gap-2 text-sm font-medium">
              {title}
              {input}
            </label>
          );
        }
        return (
          <div key={name} className="grid min-w-0 gap-2">
            {control}
            {description && (
              <p
                id={descriptionId}
                className="text-sm wrap-anywhere whitespace-pre-line text-muted-foreground"
              >
                {description}
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
