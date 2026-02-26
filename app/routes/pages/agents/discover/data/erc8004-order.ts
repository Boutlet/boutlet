import { OrderBy } from '~/common/constants';

export const ERC8004_ORDER_OPTIONS = [
  {
    label: OrderBy.PLATFORM_SCORE,
    value: OrderBy.PLATFORM_SCORE,
  },
  {
    label: OrderBy.LIFETIME_AVG_SCORE,
    value: OrderBy.LIFETIME_AVG_SCORE,
  },
  {
    label: OrderBy.FEEDBACK_COUNT,
    value: OrderBy.FEEDBACK_COUNT,
  },
  {
    label: OrderBy.DESC,
    value: OrderBy.DESC,
  },
  {
    label: OrderBy.ASC,
    value: OrderBy.ASC,
  },
];
