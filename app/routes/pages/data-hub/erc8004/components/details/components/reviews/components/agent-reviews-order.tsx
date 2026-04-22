import { useMemo } from 'react';

import { OrderBy } from '~/common/constants';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import { useAgentDetailsStore } from '../../../stores/use-agent-details-store';
import { AGENT_REVIEWS_ORDER } from '../data/agent-reviews-order';

interface Props {
  className?: string;
}

export default function AgentReviewsOrder({ className }: Props) {
  const { t } = useRootLoaderData();
  const { feedbackOrderBy, setFeedbackOrderBy } = useAgentDetailsStore();

  const options = useMemo(() => {
    return AGENT_REVIEWS_ORDER.map((o) => ({
      label: t.orderByEmoji[o.label],
      value: o.value,
    }));
  }, [t]);

  return (
    <Select
      items={options}
      defaultValue={feedbackOrderBy}
      value={feedbackOrderBy}
      onValueChange={(value: OrderBy) => {
        if (feedbackOrderBy === value) return;
        setFeedbackOrderBy(value);
      }}
    >
      <SelectTrigger className={cn('min-w-44', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {AGENT_REVIEWS_ORDER.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {t.orderByEmoji[item.label]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
