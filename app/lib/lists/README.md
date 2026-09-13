# 스트리밍 목록 패턴

홈은 React Router가 첫 페이지 Promise를 운반하고 TanStack Query가 전체 목록의 유일한 데이터 저장소가 됩니다. 서버 조회가 끝나기 전에 shell과 skeleton이 전송됩니다. Promise를 useEffect에서 Zustand로 복사하지 않습니다. 초기 성공·빈 목록·초기 오류·추가 조회·추가 오류를 구분합니다.

## 구성

- `~/.server/lib/create-streamed-list`: 조회 8초 deadline, 요청 취소, 즉시 reject 관찰과 비동기 오류 기록. Prisma DB 실행 자체는 취소되지 않으며 늦은 결과만 폐기합니다. entry.server 스트림은 10초, 렌더 중단은 11초입니다.
- `~/components/data/streamed-infinite-list-boundary`: 캐시를 구독해 기존 목록이 있으면 즉시 렌더합니다. 없을 때만 Await로 첫 페이지를 기다린 뒤 동기적으로 캐시에 seed합니다. 초기 Promise에 로딩 상태 복사 effect가 필요 없습니다.
- `createInfiniteListOptions`: 첫 페이지와 추가 페이지 모두 `{ items, nextCursor, resources, fetchedAt }`를 저장합니다. pages/pageParams가 함께 유지됩니다. 반복 cursor는 중단하고 ID가 겹치는 항목은 표시할 때 중복 제거합니다.
- `loadCachedList`: clientLoader에서 전체 캐시를 재사용합니다. 최초 document hydration에 clientLoader.hydrate를 켜지 않습니다. 최초 실패의 재시도는 route revalidation으로 새 Promise를 받아야 합니다.
- `createListCacheActions`: 추가·수정·삭제와 낙관적 작업을 여러 일치하는 캐시에 적용합니다. 실패한 작업의 layer만 제거하고 이후 작업을 다시 적용합니다.
- `useListScrollRestoration`: window가 아닌 #root를 대상으로 history entry + query key별 스크롤/첫 가시 항목을 저장합니다. listRef와 data-list-item-id를 연결합니다.

## 채널 등 다른 목록에 적용

1. ListPage<Channel, ChannelResources>와 queryKey를 정의합니다. 키에는 resource, viewerId, 조회 결과에 영향을 주는 필터·정렬·언어·테마를 포함합니다. 화면 설정과 무관한 목록의 키에 불필요한 값까지 추가할 필요는 없습니다.
2. 서버 loader는 최소 scope를 확인하고 `createStreamedList(...)`가 반환한 Promise를 **await하지 않고** 반환합니다. 서버와 추가 페이지 API가 같은 DTO를 사용하게 합니다.
3. clientLoader에서 `loadCachedList`에 key factory와 serverLoader를 전달합니다. 인증/설정 action 또는 명시적 새로고침이면 force=true로 새로운 서버 envelope를 받습니다.
4. StreamedInfiniteListBoundary 안에서 useInfiniteQuery(createInfiniteListOptions(...))를 사용합니다. 경계 바깥에서 fetching observer를 먼저 mount하지 않습니다.
5. observer의 data.pages를 렌더하고 hasNextPage && !isFetching && !isError일 때만 자동 추가 조회합니다. 실패하면 수동 재시도 버튼을 노출합니다. 초기 오류는 새 loader Promise로, 추가 조회 오류는 fetchNextPage로 재시도합니다.

초기 seed는 데이터가 없을 때만 반영합니다. 서버 fetchedAt이 더 최신이어도 기존 여러 페이지나 낙관적 수정을 교체하지 않습니다. 이미 캐시가 있으면 invalidateQueries/refetch를 명시적으로 사용해 갱신합니다. 자동 focus/reconnect/mount refetch를 꺼서 복원 직후 목록이 재정렬되는 일을 막았습니다. SSR 외부에서 사전 prefetch를 추가한다면 그 캐시도 클라이언트에 hydration 데이터로 전달해야 합니다.

## 변경 API

```ts
const actions = createListCacheActions<Post, Resources>(queryClient, {
  queryKey: ['lists', 'posts', scope],
});
await actions.insert(post);
await actions.update(post.id, { title: '수정된 제목' });
await actions.remove(post.id);

await actions.optimistic(
  { type: 'insert', item: temporaryPost },
  () => createPostOnServer(),
  { reconcile: (saved) => ({ type: 'replace', id: temporaryPost.id, item: saved }) },
);
```

추가 항목을 모든 필터 목록에 무조건 삽입하지 않습니다. QueryFilters/predicate로 해당 항목을 포함해야 하는 목록만 선택합니다. 예를 들어 북마크 해제는 홈에서는 필드 업데이트, 북마크 목록에서는 remove를 적용합니다. updater는 재적용 가능한 순수 함수여야 하며 외부 상태를 바꾸지 않아야 합니다. item 변경과 별개로 새 이미지 등 리소스를 함께 수신하면 해당 페이지 resources에 병합합니다. 현재 홈에는 생성/북마크 등 서버 mutation UI를 새로 만들지 않고 이 연결 API를 제공합니다.

## 세션과 보관

브라우저는 하나의 QueryClient를 쓰고 SSR은 렌더 요청마다 별도 인스턴스를 씁니다. 브라우저 비활성 캐시 gcTime은 30분이며 앞 페이지를 자동으로 잘라내지 않습니다. SSR gcTime은 Infinity로 두어 30분 타이머가 요청별 데이터의 메모리를 붙잡지 않게 합니다. UI 스크롤 스냅샷은 메모리에 최대 100개/30분 보관합니다. 완전 새로고침·캐시 만료 후에는 기존 깊은 스크롤 복원을 보장하지 않습니다.

root의 viewer 변경 시 이전 목록을 취소/삭제합니다. 향후 로그인/로그아웃/계정 전환 action을 연결할 때는 인증 변경이 성공한 직후 `resetListSession(queryClient)`를 호출하고 root를 revalidate합니다. reset은 같은 origin의 다른 탭에도 전달됩니다. 캐시 키에는 개인화 scope가 들어가고 API는 서버에서 읽은 실제 scope와 요청의 기대 scope를 비교합니다. 시작한 후 세션 generation이 바뀐 Promise나 mutation은 이전 데이터를 다시 만들지 않습니다.

## 홈 API

기존 Fastify `/api/posts`와 충돌하지 않도록 V2는 `/api/home/posts`를 사용합니다. GET은 cursor만 받고 userId는 서버 세션에서 구합니다. `X-Boutlet-List-Scope`는 검증용이며 권한을 부여하지 않습니다. 불일치 시 409, 잘못된 cursor는 400, 응답에는 private/no-store를 지정합니다.

파일 URL이 만료되면 renderer의 onRefreshFile이 `/api/home/posts/files`를 호출해 캐시의 filesById를 갱신합니다. API에는 postIds를 보내며 공개 상태·채널·paywall 권한을 재검사합니다. 임의 fileId를 서명하는 API가 아닙니다. 현재 서명 유효기간 120초보다 목록 캐시 수명이 길어도 실패 시 새 URL로 복구할 수 있습니다.

## 검증

```sh
yarn test:lists
```

실제 브라우저에서 첫 로딩, 2페이지 이상 누적 후 SPA 이동/뒤로가기, 테마 변경을 확인합니다. 정상 상태에서 추가 확인이 필요하면 QueryClient의 invalidateQueries로 갱신합니다. DB 환경을 변경해 고장을 만드는 대신 테스트의 제어 가능한 Promise로 초기 실패/추가 실패/경합을 재현합니다.
