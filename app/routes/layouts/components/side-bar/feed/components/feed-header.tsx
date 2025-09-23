import { IoArrowBackOutline } from 'react-icons/io5';

import type { ClientSocial } from '~/common/types';
import { Button } from '~/components/ui/button';
import useQueries from '~/hooks/use-queries';
import { cn } from '~/lib/utils';

interface Props {
  social: ClientSocial | null;
  setSocial: React.Dispatch<React.SetStateAction<ClientSocial | null>>;
  className?: string;
}

export default function FeedHeader({ social, setSocial, className }: Props) {
  const [, setQueries] = useQueries<{ feed?: string }>();
  const handleBack = () => {
    setQueries(() => {
      const params = new URLSearchParams(window.location.search);
      params.delete('feed');
      return params;
    });
    setSocial(null);
  };

  return (
    <div
      className={cn(
        'sticky top-0 z-10',
        'flex items-center justify-between gap-4 bg-input/95 py-2 pr-4 pl-4 text-foreground d:bg-input',
        className,
      )}
    >
      {social && (
        <div>
          <Button variant="ghost" size="icon-fit" onClick={handleBack}>
            <IoArrowBackOutline />
          </Button>
        </div>
      )}
    </div>
  );
}
