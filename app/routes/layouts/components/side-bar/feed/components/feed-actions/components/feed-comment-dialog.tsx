import { useEffect, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { FaArrowUpLong } from 'react-icons/fa6';

import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import BlockView from '~/components/ui/block-view';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  social?: ClientSocial;
}

export default function FeedCommentDialog({ open, onOpenChange, social }: Props) {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();
  const ref = useRef<HTMLParagraphElement>(null);
  const [isClamped, setIsClamped] = useState<boolean | null>(null);
  const [clamp, setClamp] = useState(true);

  const observerRef = useRef<ResizeObserver | null>(null);
  const checkClamped = () => {
    requestAnimationFrame(() => {
      setClamp(true);
      setIsEmpty(true);
      const el = ref.current;
      if (!el) checkClamped();
      observerRef.current = new ResizeObserver(() => {
        setIsClamped(el.scrollHeight > el.clientHeight);
      });
      observerRef.current.observe(el);
    });
  };

  useEffect(() => {
    if (open) {
      checkClamped();
      return () => observerRef.current?.disconnect();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // * 댓글 폼
  const formRef = useRef<HTMLFormElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [isEmpty, setIsEmpty] = useState(() => !textAreaRef.current?.value.trim());

  // * textarea 높이 자동 조절
  const adjustHeight = () => {
    const textarea = textAreaRef.current;
    if (textarea) {
      textAreaRef.current.style.height = '36px';
      const scrollHeight = textAreaRef.current.scrollHeight;
      const maxHeight = 120;
      if (scrollHeight > maxHeight) {
        textAreaRef.current.style.height = `${maxHeight}px`;
        textAreaRef.current.style.overflowY = '36px';
      } else {
        textAreaRef.current.style.height = `${scrollHeight}px`;
        textAreaRef.current.style.overflowY = 'hidden';
      }
    }
  };

  // * 오픈 포커스 및 높이 조절
  const isDesktop = useDesktopQuery();
  const focus = () => {
    requestAnimationFrame(() => {
      setClamp(true);
      const el = textAreaRef.current;
      if (!el) return focus();
      requestAnimationFrame(() => {
        textAreaRef.current?.focus();
      });
    });
  };
  useEffect(() => {
    if (open && isDesktop) {
      focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // * 텍스트 변경 시 높이 조절과 빈 값 체크
  const handleInput = () => {
    if (textAreaRef.current) {
      setIsEmpty(textAreaRef.current.value.trim() === '');
    }
    adjustHeight();
  };

  // * 폼 제출 핸들러
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!textAreaRef.current) return;
    const formData = new FormData(e.currentTarget);
    const text = (formData.get('prompt-text') as string).trim();
    if (!text) return;
    // 제출 처리
    textAreaRef.current.value = '';
    setIsEmpty(true);
    adjustHeight();
    // 모바일의 경우 블러 처리
    if (!isDesktop) {
      textAreaRef.current?.blur();
      setIsFocused(false);
    }
  };

  // * 키보드 이벤트 핸들러
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // IME 조합 중이면 이벤트 무시
    if (isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    } else if (e.key === 'Escape') {
      textAreaRef.current?.blur();
      setIsFocused(false);
    }
  };

  // * form 클릭 시 포커스와 블러
  const handleClick = () => {
    textAreaRef.current?.focus();
  };
  useClickAway<HTMLFormElement>(formRef, () => {
    if (isFocused) {
      textAreaRef.current?.blur();
      setIsFocused(false);
    }
  });

  useEffect(() => {
    // console.log('isDesktop', isDesktop);
  }, [isDesktop]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className="gap-0"
      >
        {social && (
          <div className="flex max-h-[calc(100vh-30rem)] flex-col gap-6 overflow-y-auto pb-8">
            {/* 본문 */}
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2.5">
                <Avatar
                  src={social.author?.currentAvatar.largeUrl}
                  fallback={
                    social.author?.currentAvatar?.blurhash ? (
                      <AvatarBlurhash hash={social.author.currentAvatar.blurhash} />
                    ) : (
                      social.author.name.substring(0, 2)
                    )
                  }
                  className="size-9"
                />
                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline gap-2.5">
                    <h4 className="text-sm font-semibold">{social.author.name}</h4>
                    {social.author.handle && (
                      <p className="text-xs text-muted-foreground">
                        @{social.author.handle}
                      </p>
                    )}
                  </div>
                  <p
                    className={cn(
                      'text-muted-foreground',
                      'text-[12px] leading-3 text-muted-foreground @xl:text-[13px] @xl:leading-3.25 @2xl:text-[14px] @2xl:leading-3.5',
                    )}
                  >
                    {getTimeAgo(social.publishedAt, language)}
                  </p>
                </div>
              </div>
              <div
                className={cn(
                  'flex shrink grow flex-col justify-center overflow-hidden pl-1',
                  'h-auto gap-2',
                )}
              >
                <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
                  <p
                    ref={ref}
                    className={cn(
                      'min-h-10 flex-1 space-y-3 truncate pt-0.5 text-[11px] leading-4 font-normal whitespace-normal text-foreground/80 d:text-[13px] d:leading-3.25',
                      { 'line-clamp-5': clamp },
                    )}
                  >
                    {social.structure.blocks.map((b, idx) => (
                      <div key={idx} className="text-sm text-foreground/80 select-none">
                        <BlockView key={idx} block={b} onFullscreen={() => null} />
                      </div>
                    ))}
                  </p>
                </div>
                {(isClamped === null || isClamped) && (
                  <div className="flex w-full justify-start">
                    <Button
                      variant="link"
                      size="xs"
                      className="px-0 text-brand"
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
            </div>

            {/* 기존 댓글 */}
            <div>기존 댓글 영역</div>
          </div>
        )}

        {/* 코멘트 작성 */}
        <form
          ref={formRef}
          role="presentation"
          onSubmit={handleSubmit}
          className={cn(
            'relative h-auto w-full rounded-md border bg-background p-3 shadow-xs transition-[color,box-shadow,outline] duration-100 outline-none',
            'flex items-start gap-3',
            { 'border-ring ring-3 ring-ring/40': isFocused },
            'shadow-[0_-2px_3px_var(--border)]',
          )}
          onClick={handleClick}
        >
          <div className="flex h-full items-end">
            <Avatar
              src={user?.currentAvatar?.largeUrl}
              fallback={
                user?.currentAvatar?.blurhash ? (
                  <AvatarBlurhash hash={user.currentAvatar.blurhash} />
                ) : (
                  <CgProfile className="text-muted-foreground/90" />
                )
              }
              className="size-9"
            />
          </div>
          <textarea
            name="prompt-text"
            ref={textAreaRef}
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => setIsComposing(true)}
            onCompositionEnd={() => setIsComposing(false)}
            onFocus={() => setIsFocused(true)}
            placeholder={t.words.commentPlaceholder}
            className="h-9 w-full resize-none text-base outline-none placeholder:text-muted-foreground md:text-sm"
          />
          <div className="flex h-full items-end">
            <Tooltip>
              <TooltipTrigger
                render={(props) => (
                  <Button
                    {...props}
                    type="submit"
                    disabled={isEmpty}
                    className="ml-3 px-3 tracking-tight"
                  >
                    <FaArrowUpLong className="size-3.5" />
                  </Button>
                )}
              />
              <TooltipContent>{t.words.comment}</TooltipContent>
            </Tooltip>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
