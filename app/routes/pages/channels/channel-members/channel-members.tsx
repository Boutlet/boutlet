import { useEffect, useRef, useState } from 'react';
import type { LoaderFunctionArgs, MetaFunction } from 'react-router';

import { channelMembersLoader } from '~/.server/controllers/home/channel.controller';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import SearchInput from '~/components/ui/search-input';
import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { mergeMeta } from '~/lib/meta';

import useChannelMembersLoaderData from '../hooks/use-channel-members-loader-data';

export const loader = async (args: LoaderFunctionArgs) => {
  return channelMembersLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function ChannelMembersPage() {
  const { t } = useRootLoaderData();
  const { channel } = useChannelMembersLoaderData();
  const [language] = useLanguage();

  // 검색어 쿼리
  const [queries, _setQueries] = useQueries<{ keyword?: string }>();
  const isWaiting = useRef(false);
  const [text, setText] = useState(() =>
    queries.keyword ? decodeURIComponent(queries.keyword) : '',
  );
  useEffect(() => {
    isWaiting.current = true;
  }, [text]);

  const name = (channel.i18n as any)?.name?.[language] || channel.name;
  const avatarRenderCache = (channel.currentAvatar as any)?.renderCache;

  return (
    <div className="flex h-full w-full justify-center">
      <div className="@container relative bottom-5 flex h-full w-full max-w-142 flex-col gap-8">
        {/* 채널 헤더 */}
        <div className="flex items-center gap-2 px-4">
          {/* 아바타와 이름 */}
          <Avatar
            src={
              avatarRenderCache?.derivatives?.md?.url || avatarRenderCache?.original?.url
            }
            fallback={
              avatarRenderCache?.original?.blurhash ? (
                <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
              ) : (
                name.substring(0, 2)
              )
            }
            className="size-8 rounded-lg"
          />
          <div className="flex min-w-0 shrink gap-3 truncate">
            <p className="text-base leading-none font-medium tracking-tight whitespace-nowrap text-foreground/90 @sm:tracking-normal">
              {name}
            </p>
            <p className="text-base leading-none text-muted-foreground">멤버 관리</p>
          </div>
        </div>

        {/* 총 멤버, 검색, 정렬 */}
        <div className="flex items-center gap-2 px-4">
          <p className="text-base leading-none text-muted-foreground">
            {channel.memberCount}명의 멤버
          </p>
          <SearchInput
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.bookmark.sheet.searchPlaceholder}
          />
        </div>
      </div>
    </div>
  );
}
