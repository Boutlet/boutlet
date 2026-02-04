import { Trash2 } from 'lucide-react';
import { FaMarkdown } from 'react-icons/fa';
import { IoIosMore } from 'react-icons/io';
import { TbFlag } from 'react-icons/tb';

import type { ClientSocial } from '~/common/types/client-data.types';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { bts, cn } from '~/lib/utils';

interface Props {
  social: ClientSocial;
  size?: 'sm' | 'md';
}

export default function FeedMore({ social, size = 'sm' }: Props) {
  const { t, user } = useRootLoaderData();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={(props) => (
          <Button
            {...props}
            size={size === 'sm' ? 'icon-sm' : 'icon'}
            variant="ghost"
            className="rounded-xl text-muted-foreground hover:bg-primary/5 hover:text-primary"
            onClick={(e) => e.stopPropagation()}
          >
            <IoIosMore className={cn('size-4', { 'size-5': size === 'md' })} />
          </Button>
        )}
      />
      <DropdownMenuContent>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            const { protocol, host } = window.location;
            window.open(
              `${protocol}//${host}/md/socials/${bts(social._id)}`,
              '_blank',
              'noopener,noreferrer',
            );
          }}
        >
          <FaMarkdown />
          {t.sideBar.feed.reactions.seeMarkdown}
        </DropdownMenuItem>
        {user && user.id === social.author.id && (
          <DropdownMenuItem
            className="text-destructive hover:text-destructive!"
            onClick={(e) => e.stopPropagation()}
          >
            <Trash2 className="text-destructive" />
            {t.sideBar.feed.reactions.removePost}
          </DropdownMenuItem>
        )}
        {(!user || user.id !== social.author.id) && (
          <DropdownMenuItem
            className="text-warning-foreground hover:text-warning-foreground!"
            onClick={(e) => e.stopPropagation()}
          >
            <TbFlag className="text-warning-foreground" />
            {t.sideBar.feed.reactions.reportPost}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
