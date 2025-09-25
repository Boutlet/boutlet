import { Link as RRLink } from 'react-router';

import useFeedParam from '~/hooks/use-feed-param';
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

export function Link({ to, ...props }: Props) {
  const feed = useFeedParam();
  const { handleTabChange } = useSideBarStore();
  const isDesktop = useDesktopQuery();

  return (
    <RRLink
      to={{
        ...to,
        ...(feed && {
          search: to.search ? `${to.search}&feed=${feed}` : `?feed=${feed}`,
        }),
      }}
      onClick={() => {
        !isDesktop && handleTabChange(null, true);
      }}
      {...props}
    />
  );
}
