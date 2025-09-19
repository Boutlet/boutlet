import Ajv from 'ajv';
import addErrors from 'ajv-errors';
import addFormats from 'ajv-formats';

const ajv = new Ajv({
  allErrors: true,
  coerceTypes: 'array',
});
addFormats(ajv);
addErrors(ajv);

export default ajv;
