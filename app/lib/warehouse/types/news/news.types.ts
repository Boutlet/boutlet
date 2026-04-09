import type { FromSchema } from 'json-schema-to-ts';

import type { socialJsonSchema } from './social';

export type News = FromSchema<typeof socialJsonSchema>;
