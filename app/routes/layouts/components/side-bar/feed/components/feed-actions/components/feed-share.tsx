import { FiPaperclip } from 'react-icons/fi';
import { RiShare2Line } from 'react-icons/ri';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import useClipboard from '~/hooks/use-clipboard';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { bts } from '~/lib/utils';

interface Props {
  social: ClientSocial;
}

export default function FeedShare({ social }: Props) {
  const { t } = useRootLoaderData();
  const { copy } = useClipboard();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={(props) => (
          <Button
            {...props}
            size="icon-sm"
            variant="ghost"
            className="rounded-xl text-muted-foreground hover:bg-primary/5 hover:text-primary"
          >
            <RiShare2Line className="size-4.5" />
          </Button>
        )}
        onClick={(e) => e.stopPropagation()}
      />
      <DropdownMenuContent
        onClick={(e) => {
          e.stopPropagation();
          copy(`${window.location.href}&feed=${bts(social._id)}`);
        }}
      >
        <DropdownMenuItem>
          <FiPaperclip />
          {t.sideBar.feed.reactions.copyLink}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
