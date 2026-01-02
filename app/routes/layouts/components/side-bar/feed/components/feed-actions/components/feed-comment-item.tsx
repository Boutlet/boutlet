import { Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { IoIosMore } from 'react-icons/io';
import { TbFlag } from 'react-icons/tb';

import { BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import type { ClientComment } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';

interface Props {
  comment: ClientComment;
  onRemove: () => void;
  onFlag: () => void;
}

export default function FeedCommentItem({ comment, onRemove, onFlag }: Props) {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();
  const ref = useRef<HTMLParagraphElement>(null);
  const [isClamped, setIsClamped] = useState<boolean | null>(null);
  const [clamp, setClamp] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setIsClamped(el.scrollHeight > el.clientHeight);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <BlurFadeInContent className="flex h-auto gap-3 t:gap-3.25" key={comment.id}>
      <Avatar
        src={comment.author?.currentAvatar?.largeUrl}
        fallback={
          comment.author?.currentAvatar?.blurhash ? (
            <AvatarBlurhash hash={comment.author.currentAvatar.blurhash} />
          ) : (
            <CgProfile className="text-muted-foreground/90" />
          )
        }
        className="mt-1.75 size-8"
      />
      <div className="flex w-full flex-col gap-px">
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex grow items-center gap-1.5">
            <h4 className="text-xs font-semibold text-foreground/70">
              {comment.author.name}
            </h4>
            {comment.author.handle && (
              <p className="text-xs text-muted-foreground/90">@{comment.author.handle}</p>
            )}
            <p className={cn('text-xs text-muted-foreground/90')}>
              {getTimeAgo(comment.createdAt, language)}
            </p>
          </div>
          <div>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={(props) => (
                  <Button
                    {...props}
                    size="icon-xs-fit"
                    variant="ghost"
                    className="size-6"
                  >
                    <IoIosMore className="size-3 text-muted-foreground/90" />
                  </Button>
                )}
              />
              <DropdownMenuContent>
                {user && user.id === comment.author.id && (
                  <DropdownMenuItem
                    className="gap-0.5 text-destructive hover:text-destructive!"
                    onClick={onRemove}
                  >
                    <Trash2 className="mr-2 size-4 text-destructive" />
                    {t.sideBar.feed.comments.removeComment}
                  </DropdownMenuItem>
                )}
                {(!user || user.id !== comment.author.id) && (
                  <DropdownMenuItem
                    className="gap-0.5 text-warning-foreground hover:text-warning-foreground!"
                    onClick={onFlag}
                  >
                    <TbFlag className="mr-2 size-4 text-warning-foreground" />
                    {t.sideBar.feed.comments.reportComment}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <p
          ref={ref}
          className={cn('text-sm wrap-break-word whitespace-pre-wrap text-foreground', {
            'line-clamp-2': clamp,
          })}
        >
          {comment.content}
        </p>
        {(isClamped === null || isClamped) && (
          <div className="flex w-full justify-start">
            <Button
              variant="link"
              size="xs"
              className="h-4 px-0 text-brand"
              onClick={(e) => {
                e.stopPropagation();
                setClamp(false);
              }}
            >
              {t.words.readMore}
            </Button>
          </div>
        )}
      </div>
    </BlurFadeInContent>
  );
}
