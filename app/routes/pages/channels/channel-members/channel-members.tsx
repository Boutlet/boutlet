import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, type LoaderFunctionArgs, type MetaFunction } from 'react-router';

import { channelMembersLoader } from '~/.server/controllers/home/channel.controller';
import { OrderBy } from '~/common/constants';
import type { ChannelMemberDetails } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import SearchInput from '~/components/ui/search-input';
import { Skeleton } from '~/components/ui/skeleton';
import { useDebounce } from '~/hooks/use-debounce';
import { useLanguage } from '~/hooks/use-language';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import { channelMembersList } from '~/lib/api/channels/channel-members.api';
import { mergeMeta } from '~/lib/meta';
import { cn, interpolate, toComma } from '~/lib/utils';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import useChannelMembersLoaderData from '../hooks/use-channel-members-loader-data';
import ChannelMemberItem from './components/channel-member-item';
import ChannelMembersTab from './components/channel-members-tab';

export const loader = async (args: LoaderFunctionArgs) => {
  return channelMembersLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  const mergedMeta = mergeMeta({ t: loaderData.t, matches });
  const withoutTitle = mergedMeta.filter((d) => !('title' in d));
  const withoutDescription = withoutTitle.filter(
    (d) => !('name' in d && d.name === 'description'),
  );
  return [
    ...withoutDescription,
    {
      title: loaderData.channel?.name
        ? `${loaderData.channel.name} | ${loaderData.t.meta.title}`
        : loaderData.t.meta.title,
    },
    {
      name: 'description',
      content: loaderData.channel?.description || loaderData.t.meta.description,
    },
  ];
};

export default function ChannelMembersPage() {
  const { t, channel, members: initialMembers } = useChannelMembersLoaderData();
  const [language] = useLanguage();

  const [members, setMembers] = useState<ChannelMemberDetails[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    if (!initialMembers || !(initialMembers instanceof Promise)) return;
    initialMembers
      .then((data) => {
        if (!data.items) return;
        setMembers(data.items as any);
        setCursor(data.cursor ?? null);
        setTotal(data.total ?? null);
      })
      .catch((error) => console.error(error));
  }, [initialMembers]);

  // 검색어 쿼리
  const [queries, setQueries] = useQueries<{ keyword?: string; status?: string }>();
  const isWaiting = useRef(false);
  const [text, setText] = useState(() =>
    queries.keyword ? decodeURIComponent(queries.keyword) : '',
  );
  useEffect(() => {
    isWaiting.current = true;
  }, [text]);

  // 검색어 디바운스
  const debounced = useDebounce(text, 1000);
  useEffect(() => {
    setQueries((params) => {
      if (debounced) params.set('keyword', debounced);
      else params.delete('keyword');
      return params;
    });
    setTimeout(() => {
      isWaiting.current = false;
    }, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  // 조건 변경 시 초기화
  useEffect(() => {
    setMembers(null);
    setCursor(null);
    setTotal(null);
    const el = useRootScrollStore.getState().getRootEl();
    requestAnimationFrame(() => el?.scrollTo({ top: 0 }));
  }, [queries.keyword, queries.status]);

  // 채널 맴버 패치
  const [isLoading, setIsLoading] = useState(false);
  const fetchMembers = async ({
    keyword,
    status,
    cursor,
  }: {
    keyword?: string;
    status?: string;
    cursor?: string | null;
  }) => {
    setIsLoading(true);
    try {
      const { ok, data } = await channelMembersList({
        channelId: channel.id,
        orderBy: OrderBy.DESC,
        limit: 40,
        ...(keyword && { keyword }),
        ...(status && { status }),
        ...(cursor && { cursor }),
      });
      if (ok === false) {
        console.error(data.error?.message || 'Channel members list fetch failed');
        return;
      }
      if (!data.items) return;
      if (cursor) {
        setMembers((prev) => [...prev, ...data.items]);
      } else {
        setMembers(data.items);
        setTotal(data.total);
      }
      setCursor(data.cursor ?? null);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  // 무한스크롤
  const moreMembers = () => {
    if (!cursor) return;
    void fetchMembers({
      keyword: queries.keyword,
      status: queries.status,
      cursor,
    });
  };
  const { observerTarget } = useObserver(members ?? [], moreMembers, {
    threshold: 1,
    rootMargin: '50px',
  });

  // 스크롤 체크
  const SCROLL_THRESHOLD = 48;
  const [scrolled, setScrolled] = useState(false);
  const rootEl = useRootScrollStore((s) => s.rootEl);
  useEffect(() => {
    if (!rootEl) return;
    const handleScroll = () => {
      const scrollTop = rootEl.scrollTop;
      setScrolled((prev) => {
        if (scrollTop > SCROLL_THRESHOLD && !prev) return true;
        if (scrollTop <= SCROLL_THRESHOLD && prev) return false;
        return prev;
      });
    };
    handleScroll();
    rootEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => rootEl.removeEventListener('scroll', handleScroll);
  }, [rootEl]);

  // * 멤버 낙관적 삭제
  const handleRemoveMember = (member: ChannelMemberDetails) => {
    setMembers((prev) => prev?.filter((m) => m.id !== member.id) ?? null);
    setTotal((prev) => (prev ? prev - 1 : null));
  };

  // * 멤버 낙관적 차단
  const handleBanMember = (member: ChannelMemberDetails) => {
    setMembers((prev) => prev?.filter((m) => m.id !== member.id) ?? null);
    setTotal((prev) => (prev ? prev - 1 : null));
  };

  // * 멤버 낙관적 해제
  const handleUnbanMember = (member: ChannelMemberDetails) => {
    setMembers((prev) => prev?.filter((m) => m.id !== member.id) ?? null);
    setTotal((prev) => (prev ? prev - 1 : null));
  };

  // * 멤버 낙관적 권한 변경
  const handleChangeRole = (member: ChannelMemberDetails) => {
    setMembers(
      (prev) =>
        prev?.map((m) => (m.id === member.id ? { ...m, role: member.role } : m)) ?? null,
    );
  };

  const name = (channel.i18n as any)?.name?.[language] || channel.name;
  const avatarRenderCache = (channel.currentAvatar as any)?.renderCache;
  const totalMessage = useMemo(() => {
    if (members === null || isLoading || total === null || total === 0) return null;
    if (queries.keyword)
      return interpolate(t.members.total.results, { count: toComma(total) });
    if (queries.status === 'PENDING')
      return interpolate(t.members.total.pending, { count: toComma(total) });
    if (queries.status === 'BANNED')
      return interpolate(t.members.total.banned, { count: toComma(total) });
    return interpolate(t.members.total.total, { count: toComma(total) });
  }, [t, members, total, isLoading, queries.keyword, queries.status]);
  const emptyMessage = useMemo(() => {
    if (members?.length !== 0 || isLoading) return null;
    if (queries.keyword) return t.members.empty.noResults;
    if (queries.status === 'PENDING') return t.members.empty.noPendingMembers;
    if (queries.status === 'BANNED') return t.members.empty.noBannedMembers;
    return t.members.empty.noMembers;
  }, [t, members, isLoading, queries.keyword, queries.status]);

  return (
    <div className="flex h-full w-full justify-center px-4 pt-10 pb-20 d:px-0 d:pt-0 d:pb-0">
      <div className="@container relative bottom-5 flex h-full w-full max-w-142 flex-col gap-4">
        {/* 채널 헤더 - 아바타와 이름 */}
        <div className="flex items-center gap-2">
          <Link to={`/channels/${encodeURIComponent(channel.slug)}`}>
            <Avatar
              src={
                avatarRenderCache?.derivatives?.md?.url ||
                avatarRenderCache?.original?.url
              }
              fallback={
                avatarRenderCache?.original?.blurhash ? (
                  <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
                ) : (
                  name.substring(0, 2)
                )
              }
              className="size-6.5 rounded-md text-xs! text-foreground/60"
            />
          </Link>
          <div className="flex min-w-0 shrink gap-4 truncate">
            <p className="text-base leading-none font-medium tracking-tight whitespace-nowrap text-foreground/90 @sm:tracking-normal">
              {name}
            </p>
            <p className="text-base leading-none text-muted-foreground/90">
              {t.members.subject}
            </p>
          </div>
        </div>

        {/* 채널 헤더 */}
        <div
          className={cn(
            'sticky top-0 z-10 rounded-md bg-background-home pt-3.5 transition-shadow duration-75',
          )}
        >
          {/* 총 멤버, 검색, 정렬 */}
          <div>
            <div className="mb-2 flex">
              <ChannelMembersTab />
            </div>
            <SearchInput
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.members.searchPlaceholder}
              className={cn({
                'shadow-[0_8px_14px_-6px_var(--border)] dark:shadow-[0_14px_20px_-8px_var(--background)]':
                  scrolled,
              })}
            />
          </div>
        </div>

        {totalMessage && (
          <p className="px-0 pt-1 text-sm text-muted-foreground/90 d:px-3">
            {totalMessage}
          </p>
        )}

        {/* 멤버 목록 */}
        <div className="flex flex-col">
          {members?.map((member) => (
            <ChannelMemberItem
              key={member.id}
              member={member}
              onMemberRemove={handleRemoveMember}
              onMemberBan={handleBanMember}
              onMemberUnban={handleUnbanMember}
              onMemberChangeRole={handleChangeRole}
            />
          ))}
          {(!members || isLoading) && <ChannelMemberSkeleton />}
          {members?.length === 0 && !isLoading && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </p>
          )}
          {observerTarget && cursor && (
            <div ref={observerTarget} className="relative bottom-10 h-px w-px" />
          )}
        </div>
      </div>
    </div>
  );
}

function ChannelMemberSkeleton() {
  return (
    <div className="mt-10 flex h-[68px] items-center gap-2.5 px-3 py-4">
      <Skeleton className="size-10 rounded-xl" />
      <Skeleton className="size-5 w-1/4 rounded-lg" />
    </div>
  );
}
