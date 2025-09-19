import { Timeframe } from '~/common/constants';
import { Toggle } from '~/components/ui/toggle';
import { ToggleGroup } from '~/components/ui/toggle-group';
import useQueries from '~/hooks/use-queries';

export default function DateRangeToggle() {
  const [queries, setQueries] = useQueries<{ timeframe: Timeframe }>();

  return (
    <ToggleGroup
      value={[queries.timeframe]}
      onValueChange={(value) => {
        if (!value[0]) return;
        setQueries({ ...queries, timeframe: value[0] });
      }}
    >
      <Toggle value={Timeframe.ONE_DAY}>24h</Toggle>
      <Toggle value={Timeframe.SEVEN_DAYS}>7d</Toggle>
      <Toggle value={Timeframe.THIRTY_DAYS}>30d</Toggle>
    </ToggleGroup>
  );
}
