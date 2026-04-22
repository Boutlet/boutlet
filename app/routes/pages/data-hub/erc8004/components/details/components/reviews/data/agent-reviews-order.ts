import { OrderBy } from '~/common/constants';

export const AGENT_REVIEWS_ORDER = [
  {
    label: OrderBy.DESC,
    value: OrderBy.DESC,
  },
  {
    label: OrderBy.ASC,
    value: OrderBy.ASC,
  },
  {
    label: OrderBy.HIGHEST_SCORE,
    value: OrderBy.HIGHEST_SCORE,
  },
  {
    label: OrderBy.LOWEST_SCORE,
    value: OrderBy.LOWEST_SCORE,
  },
];
