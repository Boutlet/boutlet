import { Checkbox } from '~/components/ui/primitives/checkbox';
import { Input } from '~/components/ui/primitives/input';
import { TextArea } from '~/components/ui/primitives/text-area';
import { serviceInputFields } from '~/lib/paid-services/input';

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
    <fieldset disabled={disabled} className="grid gap-5">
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
        return (
          <label key={name} className="grid gap-2 text-sm font-medium">
            {title}
            {field.type === 'string' ? (
              <TextArea
                required={required}
                value={String(values[name] ?? '')}
                onChange={(event) => set(event.target.value)}
                maxLength={field.maxLength ?? 16000}
                minLength={field.minLength}
                rows={3}
              />
            ) : (
              <Input
                required={required}
                type="number"
                value={String(values[name] ?? '')}
                onChange={(event) => set(event.target.value)}
                min={field.minimum}
                max={field.maximum}
                step={field.type === 'integer' ? 1 : 'any'}
              />
            )}{' '}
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
