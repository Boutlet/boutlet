import { FiSearch } from 'react-icons/fi';

import { Input } from '~/components/ui/input';
import { cn } from '~/lib/utils';

import useAgentsDiscoverLoaderData from '../../../hooks/use-agents-discover-loader-data';
import { useMobileAgentsFilterStore } from '../stores/mobile-agents-filter-store';

interface Props {
  className?: string;
}

export default function MobileAgentsSearch({ className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const { keyword, handleKeywordChange } = useMobileAgentsFilterStore();

  return (
    <div className="flex w-full items-center justify-between gap-4">
      <h5 className="shrink-0">{t.words.search}</h5>
      <Input
        value={keyword}
        onChange={(e) => handleKeywordChange(e.target.value)}
        leadingIcon={<FiSearch className="w-4" />}
        placeholder={t.searchPlaceholder}
        inputContainerClassName={cn('max-w-3/5', className)}
      />
    </div>
  );
}
