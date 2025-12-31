import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '~/.server/lib/exceptions';
import { validateFormData } from '~/.server/lib/utils';
import { type HealthCheck, healthCheckSchema } from '~/.server/schemas/health';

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
