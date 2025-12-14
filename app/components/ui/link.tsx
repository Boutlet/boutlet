import { memo } from 'react';
import { Link as RRLink, useLocation } from 'react-router';

import { useDesktopQuery } from '~/hooks/use-media-query';
import { useSideBarStore } from '~/stores/use-side-bar-store';

// 데스크탑이 아닐 때, 사이드 탭 닫음
// feed 쿼리 유지
interface Props extends React.ComponentProps<typeof RRLink> {
  to: {
    pathname: string;
    search?: string;
    hash?: string;
  };
}

export default memo(function Link({ to, ...props }: Props) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const { handleTabChange } = useSideBarStore();
  const isDesktop = useDesktopQuery();
  const feed = params.get('feed');
  const feedSymbols = params.getAll('feedSymbols');
  const feedQuery = feed ? `${to.search ? '&' : '?'}feed=${feed}` : '';
  const feedSymbolsQuery = feedSymbols.length
    ? feedSymbols.map((s) => `&feedSymbols=${s}`).join('')
    : '';
  const search = to.search
    ? `${to.search}${feedQuery}${feedSymbolsQuery}`
    : `${feedQuery}${feedSymbolsQuery}`;

  return (
    <RRLink
      to={{
        ...to,
        search,
      }}
      onClick={() => {
        !isDesktop && handleTabChange(null, true);
      }}
      {...props}
    />
  );
});
