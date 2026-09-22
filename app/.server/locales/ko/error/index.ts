import type { ErrorJson } from '../../locales.types';
import validation from './validation.json';

const error = {
  error: {
    validation,
  },
} satisfies ErrorJson;

export default error;
