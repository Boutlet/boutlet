import { memo } from 'react';
import { Link as RRLink, useLocation } from 'react-router';

import { useDesktopQuery } from '~/hooks/use-media-query';
import { useSideBarStore } from '~/stores/use-side-bar-store';

// 앞으로 유지할 query key 목록
const PERSIST_QUERY_KEYS = ['feed', 'agent', 'tool'] as const;

interface Props extends React.ComponentProps<typeof RRLink> {
  to: {
    pathname: string;
    search?: string;
    hash?: string;
  };
}

export default memo(function Link({ to, onClick, ...props }: Props) {
  const location = useLocation();
  const { handleTabChange } = useSideBarStore();
  const isDesktop = useDesktopQuery();

  const currentParams = new URLSearchParams(location.search);
  const nextParams = new URLSearchParams(to.search ?? '');

  // 유지해야 할 query 병합
  for (const key of PERSIST_QUERY_KEYS) {
    const value = currentParams.get(key);
    if (value && !nextParams.has(key)) {
      nextParams.set(key, value);
    }
  }

  const search = nextParams.toString();
  const finalSearch = search ? `?${search}` : '';

  return (
    <RRLink
      to={{
        ...to,
        search: finalSearch,
      }}
      onClick={(e) => {
        if (!isDesktop) handleTabChange(null, true);
        onClick?.(e);
      }}
      {...props}
    />
  );
});
