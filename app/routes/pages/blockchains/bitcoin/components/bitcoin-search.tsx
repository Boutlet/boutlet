import { useEffect, useRef, useState } from 'react';

import type { OrderBy } from '~/common/constants';
import SearchInput from '~/components/ui/search-input';
import { useDebounce } from '~/hooks/use-debounce';
import useQueries from '~/hooks/use-queries';

import useBlockchainLoaderData from '../../hooks/use-blockchain-loader-data';

interface Props {
  className?: string;
}

export default function BitcoinSearch({ className }: Props) {
  const { t } = useBlockchainLoaderData();
  const [queries, setQueries] = useQueries<{ orderBy?: OrderBy; keyword?: string }>();
  const isWaiting = useRef(false);
  const [text, setText] = useState(() =>
    queries.keyword ? decodeURIComponent(queries.keyword) : '',
  );
  useEffect(() => {
    isWaiting.current = true;
  }, [text]);

  const debounced = useDebounce(text, 1000);
  useEffect(() => {
    setQueries((params) => {
      if (debounced) params.set('keyword', debounced);
      else params.delete('keyword');
      return params;
    });
    setTimeout(() => {
      isWaiting.current = false;
    }, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  useEffect(() => {
    if (queries.keyword && !isWaiting.current)
      setText(decodeURIComponent(queries.keyword));
    else if (!isWaiting.current) setText('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries]);

  return (
    <SearchInput
      value={text}
      onChange={(e) => setText(e.target.value)}
      placeholder={t.explorer.searchPlaceholder}
      className={className}
    />
  );
}
