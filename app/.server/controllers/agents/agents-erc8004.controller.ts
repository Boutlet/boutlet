import type { LoaderFunctionArgs } from 'react-router';

import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import {
  type Erc8004FeedbacksListSchema,
  erc8004FeedbacksListSchema,
  type Erc8004ListSchema,
  erc8004ListSchema,
} from '~/.server/schemas/agents';
import { OrderBy } from '~/common/constants';
import {
  fetchErc8004AgentsList,
  fetchErc8004FeedbacksList,
  fetchErc8004Metadata,
} from '~/lib/warehouse/warehouse-agents';

export const erc8004AgentsListLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { orderBy, networks, limit, cursor, keyword, group } =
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
      limit: limit || 40,
      cursor,
      keyword,
      group,
    });
  } catch (error) {
    return handleServerError(error);
  }
};

export const erc8004FeedbacksListLoader = async ({
  params,
  request,
}: LoaderFunctionArgs) => {
  try {
    const { id } = params;
    const { includeComment, orderBy, limit, cursor } =
      validateSearchParams<Erc8004FeedbacksListSchema>(
        request,
        erc8004FeedbacksListSchema,
      );
    const orderByValue =
      orderBy === OrderBy.HIGHEST_SCORE
        ? 'highestScore'
        : orderBy === OrderBy.LOWEST_SCORE
          ? 'lowestScore'
          : orderBy || OrderBy.DESC;
    return fetchErc8004FeedbacksList({
      agentId: id!,
      includeComment,
      orderBy: orderByValue,
      limit: limit || 40,
      cursor,
    });
  } catch (error) {
    return handleServerError(error);
  }
};

export const erc8004MetadataLoader = async ({ params }: LoaderFunctionArgs) => {
  try {
    const { id } = params;
    return fetchErc8004Metadata(id);
  } catch (error) {
    return handleServerError(error);
  }
};
