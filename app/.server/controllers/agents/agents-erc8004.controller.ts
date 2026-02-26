import type { LoaderFunctionArgs } from 'react-router';

import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import { type Erc8004ListSchema, erc8004ListSchema } from '~/.server/schemas/agents';
import { OrderBy } from '~/common/constants';
import { fetchErc8004AgentsList } from '~/lib/warehouse/warehouse-agents';

export const Erc8004AgentsListLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { orderBy, networks, limit, cursor, keyword } =
      validateSearchParams<Erc8004ListSchema>(request, erc8004ListSchema);
    const orderByValue =
      orderBy === OrderBy.PLATFORM_SCORE
        ? 'platformScore'
        : orderBy === OrderBy.LIFETIME_AVG_SCORE
          ? 'lifetimeAvgScore'
          : orderBy === OrderBy.FEEDBACK_COUNT
            ? 'feedbackCount'
            : orderBy || 'lifetimeAvgScore';
    return fetchErc8004AgentsList({
      orderBy: orderByValue,
      network: networks ? networks[0] : undefined,
      limit: limit || 30,
      cursor,
      keyword,
    });
  } catch (error) {
    return handleServerError(error);
  }
};
