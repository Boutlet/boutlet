import { useInfiniteQuery } from '@tanstack/react-query';
import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { cn } from 'tailwind-variants';

import type { ChannelPreview } from '~/common/types/data.types';
import { GlobeIcon } from '~/components/icons';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import { listComposeChannels } from '~/lib/api/compose/compose.api';
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

function ComposeChannelAvatar({
  channel,
  name,
  className,
  size,
}: {
  channel: ChannelPreview;
  name: string;
  className?: string;
  size: '2xs' | 'xs';
}) {
  const cache = channel.currentAvatar?.renderCache;
  const url =
    cache?.derivatives?.xs?.url ||
    cache?.derivatives?.sm?.url ||
    cache?.derivatives?.md?.url ||
    cache?.original?.url;
  return (
    <Avatar
      size={size}
      className={cn('rounded-md', className)}
      src={url || undefined}
      alt=""
      aria-hidden="true"
      fallback={
        cache?.original?.blurhash ? (
          <AvatarBlurhash hash={cache.original.blurhash} />
        ) : (
          name.slice(0, 1)
        )
      }
    />
  );
}

export function ComposeChannelPicker({
  viewerId,
  value,
  onChange,
  disabled,
  publicOnly = false,
}: {
  viewerId: string;
  value: ChannelPreview | null;
  onChange: (value: ChannelPreview | null) => void;
  disabled?: boolean;
  publicOnly?: boolean;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const [open, setOpen] = useState(false);
  const channels = useInfiniteQuery({
    queryKey: ['compose-channels', viewerId, { publicOnly }],
    queryFn: ({ pageParam, signal }) =>
      listComposeChannels(pageParam, signal, publicOnly),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.cursor || undefined,
    enabled: open,
    staleTime: 30_000,
    retry: false,
  });
  const items = [
    ...new Map(
      channels.data?.pages
        .flatMap((page) => page.items)
        .filter((channel) => !publicOnly || channel.visibility === 'PUBLIC')
        .map((channel) => [channel.id, channel]) ?? [],
    ).values(),
  ];
  return (
    <>
      <Button
        size="sm"
        appearance="outline"
        tone="neutral"
        disabled={disabled}
        onClick={() => setOpen(true)}
        aria-label={ui('editor.chooseWhereToPost_c23b7')}
      >
        {value ? (
          <ComposeChannelAvatar
            channel={value}
            name={getLocalizedChannelName(value, language)}
            size="2xs"
            className="size-4"
          />
        ) : (
          <GlobeIcon className="size-4" />
        )}
        <span className="max-w-32 truncate">
          {value
            ? getLocalizedChannelName(value, language)
            : ui('editor.myProfile_28ebb')}
        </span>
        <ChevronDown className="size-3" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogTitle>{ui('editor.postTo_5d626')}</DialogTitle>
          <DialogDescription>
            {ui('editor.chooseYourProfileOrAChannelYouCanPostIn_a4459')}
          </DialogDescription>
          <div className="mt-5 max-h-[50dvh] space-y-1 overflow-y-auto">
            <Button
              appearance="ghost"
              tone="neutral"
              className="w-full justify-start"
              aria-pressed={!value}
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              <GlobeIcon className="size-5" />
              {ui('editor.myProfile_28ebb')}
              {!value && <Check className="ml-auto size-4 text-brand-text" />}
            </Button>
            {items.map((channel) => (
              <Button
                key={channel.id}
                appearance="ghost"
                tone="neutral"
                className="w-full justify-start"
                aria-pressed={value?.id === channel.id}
                onClick={() => {
                  onChange(channel);
                  setOpen(false);
                }}
              >
                <ComposeChannelAvatar
                  channel={channel}
                  name={getLocalizedChannelName(channel, language)}
                  size="2xs"
                />
                <span className="truncate">
                  {getLocalizedChannelName(channel, language)}
                </span>
                {value?.id === channel.id && (
                  <Check className="ml-auto size-4 text-brand-text" />
                )}
              </Button>
            ))}
            {channels.isPending && (
              <p role="status" className="p-4 text-sm text-muted-foreground">
                {ui('editor.loadingChannels_efa75')}
              </p>
            )}
            {channels.isError && (
              <div role="alert" className="space-y-2 p-3 text-sm text-danger-text">
                <p>{ui('editor.weCouldnTLoadChannels_e969f')}</p>
                <Button
                  size="sm"
                  appearance="outline"
                  tone="neutral"
                  onClick={() => void channels.refetch()}
                >
                  {ui('editor.tryAgain_0c767')}
                </Button>
              </div>
            )}
            {channels.isSuccess && !items.length && (
              <p className="p-4 text-sm text-muted-foreground">
                {ui('editor.youDonTHaveAnyChannelsToPostInYet_173f8')}
              </p>
            )}
            {channels.hasNextPage && (
              <Button
                appearance="ghost"
                tone="neutral"
                className="w-full"
                loading={channels.isFetchingNextPage}
                onClick={() => void channels.fetchNextPage()}
              >
                {ui('editor.moreChannels_161f9')}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
