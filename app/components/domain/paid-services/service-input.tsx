import type { ChangeEvent } from 'react';

import { Checkbox } from '~/components/ui/primitives/checkbox';
import { Input } from '~/components/ui/primitives/input';
import { TextArea } from '~/components/ui/primitives/text-area';
import {
  SERVICE_SINGLE_LINE_MAX_LENGTH,
  serviceInputFields,
} from '~/lib/paid-services/input';

import { ServiceSelect } from './service-ui';
export function ServiceInput({
  schema,
  values,
  onChange,
  disabled,
}: {
  schema: Record<string, unknown>;
  values: Record<string, string | boolean>;
  onChange: (values: Record<string, string | boolean>) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset data-service-input disabled={disabled} className="grid gap-5">
      {serviceInputFields(schema).map(({ name, field, required }) => {
        const title = `${field.title ?? name}${required ? ' *' : ''}`;
        const set = (value: string | boolean) => onChange({ ...values, [name]: value });
        if (field.type === 'boolean')
          return (
            <label key={name} className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={values[name] === true}
                onCheckedChange={(checked) => set(checked)}
              />
              {title}
            </label>
          );
        if (field.enum)
          return (
            <ServiceSelect
              key={name}
              label={title}
              value={String(values[name] ?? '')}
              onChange={set}
              options={[
                { value: '', label: '—' },
                ...field.enum.map((value) => ({ value, label: value })),
              ]}
            />
          );
        const inputProps = {
          required,
          value: String(values[name] ?? ''),
          onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            set(event.target.value),
        };
        let input;
        if (field.type === 'string') {
          const maxLength = field.maxLength ?? 16000;
          const textProps = { ...inputProps, maxLength, minLength: field.minLength };
          const control =
            field['x-boutlet-control'] ??
            (maxLength <= SERVICE_SINGLE_LINE_MAX_LENGTH ? 'input' : 'textarea');
          input =
            control === 'textarea' ? (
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
        return (
          <label key={name} className="grid gap-2 text-sm font-medium">
            {title}
            {input}
            {field.description && (
              <span className="font-normal text-muted-foreground">
                {field.description}
              </span>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}
