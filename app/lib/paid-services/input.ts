export const SERVICE_INPUT_FIELD_ORDER = 'x-boutlet-field-order';
export const SERVICE_SINGLE_LINE_MAX_LENGTH = 120;

export type ServiceField = {
  type: 'string' | 'number' | 'integer' | 'boolean';
  title?: string;
  description?: string;
  enum?: string[];
  'x-boutlet-control'?: 'input' | 'textarea';
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
};
export function serviceInputFields(
  schema: Record<string, unknown>,
  source: 'stored' | 'authored' = 'stored',
) {
  if (
    schema.type !== 'object' ||
    !schema.properties ||
    typeof schema.properties !== 'object' ||
    Array.isArray(schema.properties)
  )
    throw new Error('Unsupported input schema');
  const properties = schema.properties as Record<string, unknown>;
  const keys = Object.keys(properties);
  if (keys.length > 32) throw new Error('Too many fields');
  const isCompleteOrder = (value: unknown): value is string[] =>
    Array.isArray(value) &&
    value.length === keys.length &&
    new Set(value).size === keys.length &&
    value.every((name) => typeof name === 'string' && Object.hasOwn(properties, name));
  let order = keys;
  if (Object.hasOwn(schema, SERVICE_INPUT_FIELD_ORDER)) {
    const explicit = schema[SERVICE_INPUT_FIELD_ORDER];
    if (!isCompleteOrder(explicit)) throw new Error('Invalid input field order');
    order = explicit;
  } else if (source === 'stored' && isCompleteOrder(schema.required)) {
    // Older JSONB versions lost property order. Only a complete array can restore it.
    order = schema.required;
  }
  return order.map((name) => {
    const value = properties[name];
    if (
      !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name) ||
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value)
    )
      throw new Error('Invalid input field');
    const field = value as ServiceField;
    if (!['string', 'number', 'integer', 'boolean'].includes(field.type))
      throw new Error('Unsupported input field');
    if (
      field.enum &&
      (!Array.isArray(field.enum) ||
        field.enum.length > 100 ||
        field.enum.some((v) => typeof v !== 'string'))
    )
      throw new Error('Invalid enum');
    const control = field['x-boutlet-control'];
    if (
      Object.hasOwn(field, 'x-boutlet-control') &&
      (field.type !== 'string' ||
        Object.hasOwn(field, 'enum') ||
        (control !== 'input' && control !== 'textarea'))
    )
      throw new Error('Unsupported text input control');
    return {
      name,
      field,
      required: Array.isArray(schema.required) && schema.required.includes(name),
    };
  });
}
export function buildServiceInput(
  schema: Record<string, unknown>,
  values: Record<string, string | boolean>,
): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const { name, field, required } of serviceInputFields(schema)) {
    const value = values[name];
    if (field.type === 'boolean') {
      if (typeof value === 'boolean') input[name] = value;
      else if (required) input[name] = false;
      continue;
    }
    if (typeof value !== 'string' || !value.trim()) {
      if (required) throw new Error('Required');
      continue;
    }
    if (field.type === 'string') {
      if (
        value.length > (field.maxLength ?? 16000) ||
        value.length < (field.minLength ?? 0) ||
        (field.enum && !field.enum.includes(value))
      )
        throw new Error('Invalid string');
      input[name] = value;
    } else {
      const number = Number(value);
      if (
        !Number.isFinite(number) ||
        (field.type === 'integer' && !Number.isSafeInteger(number)) ||
        number < (field.minimum ?? -Infinity) ||
        number > (field.maximum ?? Infinity)
      )
        throw new Error('Invalid number');
      input[name] = number;
    }
  }
  return input;
}
