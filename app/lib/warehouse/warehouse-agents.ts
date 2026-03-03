import { safeFetch } from '../fetch';
import { formatQuery } from '../utils';
import type {
  Erc8004Agent,
  Erc8004AgentMetadata,
  Erc8004Group,
} from './types/erc8004/warehouse-agents.types';
import type { Erc8004Feedback } from './types/erc8004/warehouse-feedback';
import type { Erc8004FeedbackReview } from './types/erc8004/warehouse-feedback-review.types';
import type { WarehouseError, WarehouseItemsData } from './types/warehouse.types';
import {
  handleWarehouseError,
  WAREHOUSE_API_URL,
  WAREHOUSE_HEADERS,
} from './warehouse-utils';

interface FetchErc8004AgentsListArgs {
  network?: string;
  orderBy?: string;
  limit?: number;
  cursor?: string;
  keyword?: string;
  group?: Erc8004Group;
}

export const fetchErc8004AgentsList = async ({
  network,
  orderBy,
  limit,
  cursor,
  keyword,
  group,
}: FetchErc8004AgentsListArgs) => {
  const path = '/v1/agents/8004/agents';
  const query = formatQuery({
    network,
    orderBy,
    limit,
    cursor,
    keyword,
    group,
  });
  const result = await safeFetch<WarehouseItemsData<Erc8004Agent>, WarehouseError>(
    `${WAREHOUSE_API_URL}${path}?${query}`,
    {
      method: 'GET',
      headers: WAREHOUSE_HEADERS,
    },
  );
  if (result.ok === false) {
    throw handleWarehouseError(result);
  }
  return result.data;
};

export const fetchErc8004Agent = async (agentId: string) => {
  const path = `/v1/agents/8004/agents/${agentId}`;
  const result = await safeFetch<Erc8004Agent, WarehouseError>(
    `${WAREHOUSE_API_URL}${path}`,
    {
      method: 'GET',
      headers: WAREHOUSE_HEADERS,
    },
  );
  if (result.ok === false) {
    throw handleWarehouseError(result);
  }
  return result.data;
};

export const fetchErc8004FeedbackReview = async (
  agentId: string,
  lang: string = 'en',
) => {
  const path = `/v1/agents/8004/agents/${agentId}/review`;
  const query = formatQuery({
    lang,
  });
  const result = await safeFetch<Erc8004FeedbackReview, WarehouseError>(
    `${WAREHOUSE_API_URL}${path}?${query}`,
    {
      method: 'GET',
      headers: WAREHOUSE_HEADERS,
    },
  );
  if (result.ok === false) {
    throw handleWarehouseError(result);
  }
  return result.data;
};

interface FetchErc8004FeedbacksListArgs {
  agentId: string;
  tag1s?: string[];
  tag2s?: string[];
  tags?: string[];
  includeComment?: boolean;
  orderBy?: string;
  limit?: number;
  cursor?: string;
}

export const fetchErc8004FeedbacksList = async ({
  agentId,
  tag1s,
  tag2s,
  tags,
  includeComment,
  orderBy,
  limit,
  cursor,
}: FetchErc8004FeedbacksListArgs) => {
  const path = `/v1/agents/8004/agents/${agentId}/feedbacks`;
  const query = formatQuery({
    tag1s,
    tag2s,
    tags,
    includeComment,
    orderBy,
    limit,
    cursor,
  });
  const result = await safeFetch<WarehouseItemsData<Erc8004Feedback>, WarehouseError>(
    `${WAREHOUSE_API_URL}${path}?${query}`,
    {
      method: 'GET',
      headers: WAREHOUSE_HEADERS,
    },
  );
  if (result.ok === false) {
    throw handleWarehouseError(result);
  }
  return result.data;
};

export const fetchErc8004Metadata = async (id: string) => {
  const path = `/v1/agents/8004/agents/${id}/metadata`;
  const result = await safeFetch<Erc8004AgentMetadata, WarehouseError>(
    `${WAREHOUSE_API_URL}${path}`,
    {
      method: 'GET',
      headers: WAREHOUSE_HEADERS,
    },
  );
  if (result.ok === false) {
    throw handleWarehouseError(result);
  }
  return result.data;
};
