import type { CommonJson } from '../../locales.types';
import fields from './fields.json';
import legal from './legal.json';
import meta from './meta.json';

const common = {
  fields,
  meta,
  legal,
} satisfies CommonJson;

export default common;
