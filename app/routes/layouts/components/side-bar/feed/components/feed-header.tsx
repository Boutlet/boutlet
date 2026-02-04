import { IoArrowBackOutline } from 'react-icons/io5';

import type { ClientSocial } from '~/common/types/client-data.types';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  social: ClientSocial | null;
  onSocialChange: (social: ClientSocial | null) => void;
  className?: string;
  children?: React.ReactNode;
}

export default function FeedHeader({
  social,
  onSocialChange,
  className,
  children,
}: Props) {
  const { t } = useRootLoaderData();
  const [, setQueries] = useQueries<{ feed?: string }>();
  const handleBack = () => {
    setQueries(() => {
      const params = new URLSearchParams(window.location.search);
      params.delete('feed');
      return params;
    });
    onSocialChange(null);
  };

  return (
    <div
      className={cn(
        'sticky top-0 z-10',
        'box-content flex h-12 items-center justify-between gap-4 bg-input/95 px-2 text-foreground d:bg-input',
        className,
      )}
    >
      {social ? (
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger>
              <Button
                variant="ghost"
                size="icon-fit"
                onClick={handleBack}
                className="text-foreground/40"
              >
                <IoArrowBackOutline />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t.sideBar.feed.goBack}</TooltipContent>
          </Tooltip>
        </div>
      ) : (
        children // NOTE: useTabs 에러로 인해 탭 리스트는 children으로 렌더링
      )}
    </div>
  );
}
