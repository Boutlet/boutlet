import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '../lib/exceptions';
import { validateFormData } from '../lib/utils';
import { type HealthCheck, healthCheckSchema } from '../schemas/health';

export const healthAction = async ({ request }: ActionFunctionArgs) => {
  switch (request.method) {
    case 'POST': {
      await validateFormData<HealthCheck>(request, healthCheckSchema);
      return { content: 'pong' };
    }

    default: {
      throw new MethodNotAllowedException();
    }
  }
};
