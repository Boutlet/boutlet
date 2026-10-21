# 스트리밍 목록 패턴

홈은 React Router가 첫 페이지 Promise를 운반하고 TanStack Query가 전체 목록의 유일한 데이터 저장소가 됩니다. 서버 조회가 끝나기 전에 shell과 skeleton이 전송됩니다. Promise를 useEffect에서 Zustand로 복사하지 않습니다. 초기 성공·빈 목록·초기 오류·추가 조회·추가 오류를 구분합니다.

## 구성

- `~/.server/lib/create-streamed-list`: 조회 8초 deadline, 요청 취소, 즉시 reject 관찰과 비동기 오류 기록. Prisma DB 실행 자체는 취소되지 않으며 늦은 결과만 폐기합니다. entry.server 스트림은 10초, 렌더 중단은 11초입니다.
- `~/components/data/streamed-infinite-list-boundary`: 캐시를 구독해 기존 목록이 있으면 즉시 렌더합니다. 없을 때만 Await로 첫 페이지를 기다린 뒤 동기적으로 캐시에 seed합니다. 초기 Promise에 로딩 상태 복사 effect가 필요 없습니다.
- `createInfiniteListOptions`: 첫 페이지와 추가 페이지 모두 `{ items, nextCursor, resources, fetchedAt }`를 저장합니다. pages/pageParams가 함께 유지됩니다. 반복 cursor는 중단하고 ID가 겹치는 항목은 표시할 때 중복 제거합니다.
- `loadCachedList`: clientLoader에서 전체 캐시를 재사용합니다. 최초 document hydration에 clientLoader.hydrate를 켜지 않습니다. 최초 실패 뒤 사용자가 재시도하면 비활성 infinite-query observer의 refetch로 Fastify REST API를 호출합니다. 성공한 캐시가 기존 rejected Promise보다 우선합니다.
- `createListCacheActions`: 추가·수정·삭제와 낙관적 작업을 여러 일치하는 캐시에 적용합니다. 실패한 작업의 layer만 제거하고 이후 작업을 다시 적용합니다.
- `useListScrollRestoration`: window가 아닌 #root를 대상으로 history entry + query key별 스크롤/첫 가시 항목을 저장합니다. listRef와 data-list-item-id를 연결합니다.

## 채널 등 다른 목록에 적용

1. ListPage<Channel, ChannelResources>와 queryKey를 정의합니다. 키에는 resource, viewerId, 조회 결과에 영향을 주는 필터·정렬·언어·테마를 포함합니다. 화면 설정과 무관한 목록의 키에 불필요한 값까지 추가할 필요는 없습니다.
2. 서버 loader는 최소 scope를 확인하고 `createStreamedList(...)`가 반환한 Promise를 **await하지 않고** 반환합니다. 서버와 추가 페이지 API가 같은 DTO를 사용하게 합니다.
3. clientLoader에서 `loadCachedList`에 key factory와 serverLoader를 전달합니다. 인증/설정 action이면 force=true로 새로운 서버 envelope를 받습니다. 마운트 이후의 일반 목록 새로고침은 Fastify REST API를 사용합니다.
4. StreamedInfiniteListBoundary 안에서 useInfiniteQuery(createInfiniteListOptions(...))를 사용합니다. 경계 바깥에서 fetching observer를 먼저 mount하지 않습니다.
5. observer의 data.pages를 렌더하고 hasNextPage && !isFetching && !isError일 때만 자동 추가 조회합니다. 실패하면 수동 재시도 버튼을 노출합니다. 초기 오류는 enabled=false인 목록 observer의 refetch로, 추가 조회 오류는 fetchNextPage로 재시도합니다. 둘 다 Fastify REST API를 호출합니다.

초기 seed는 데이터가 없을 때만 반영합니다. 서버 fetchedAt이 더 최신이어도 기존 여러 페이지나 낙관적 수정을 교체하지 않습니다. 이미 캐시가 있으면 invalidateQueries/refetch를 명시적으로 사용해 갱신합니다. 자동 focus/reconnect/mount refetch를 꺼서 복원 직후 목록이 재정렬되는 일을 막았습니다. SSR 외부에서 사전 prefetch를 추가한다면 그 캐시도 클라이언트에 hydration 데이터로 전달해야 합니다.

## 가상화된 Masonry / 단일 열 목록

`~/components/data/virtual-masonry`는 데이터 타입에 종속되지 않는 표시 컴포넌트입니다. `items`, `getItemKey`, `renderItem`, 기존 `rootEl`을 전달합니다. `columns={1}`이면 단일 열, 생략하면 컨테이너 너비에 따라 최대 3열로 배치합니다. 카드 높이는 실제 DOM을 측정하며, 추가 페이지는 기존 Fastify API와 sentinel을 통해 아래로 이어 붙입니다. 상세 옵션은 해당 컴포넌트의 README를 참고합니다.

`useListScrollRestoration`에 `viewKey`와 `virtualizerRef`를 함께 전달하면 화면 밖 항목도 가상 위치를 통해 찾을 수 있습니다. 뷰 전환은 상단에서 시작하고 SPA 뒤로가기는 저장된 카드와 상대 위치를 기준으로 복원합니다. 측정 캐시는 높이를 재사용하며, 열 배치 자체를 영구 저장하지는 않습니다. 열 수나 카드 내용이 달라지면 주변 배치가 달라질 수 있습니다.

피드의 `useInfiniteListSentinel`은 `viewportMultiplier`로 선로딩 거리를 지정합니다. Masonry는 실제 스크롤 영역 높이의 2배, 리스트와 탐색은 1.5배이며 최소 800px·최대 2,400px입니다. 옵션이 없는 기존 목록은 400px을 유지합니다. `boundaryRef`에 가상 레이아웃 핸들을 전달하면 가장 짧은 비어 있지 않은 열의 전체 로드 구간을 사용합니다. 화면 밖 카드도 포함한 기존 가상 위치를 재사용하며 overscan이나 카드 DOM 수를 늘리지 않습니다.

`scopeKey`는 사용자·언어·필터별 조회 키, `progressKey`는 페이지 수·첫/마지막 페이지 갱신 정보·마지막 커서로 구성합니다. `loadedPageCount`와 중복 제거 후 `itemCount`를 함께 전달해 같은 커서의 중복 요청과 항목이 늘지 않는 연속 조회를 막습니다. 받은 페이지는 기존 Query 캐시에 추가합니다. 오류나 진행 없는 페이지는 자동 조회를 멈추고 기존 더보기·재시도로 이어갑니다. 탐색은 별도의 100개 자동 조회 상한을 그대로 적용합니다.

뒤로가기 복원 의도가 있으면 초기 데이터 준비 전부터 해당 스크롤 영역의 선로딩을 잠시 멈춥니다. 기존 위치 보정이 끝나거나 사용자가 스크롤·터치를 시작하면 다시 판단합니다. 복원 상태는 owner를 구분하는 메모리 레지스트리로 전달하며 스크롤마다 React 상태를 갱신하지 않습니다. 시장 통합 피드는 추가 페이지를 받을 때 이미 표시한 포스트·뉴스의 ID 순서를 유지하고 최신 캐시의 실제 내용으로 다시 결합합니다.

홈의 레이아웃 선택과 카드 펼침 상태는 `useHomeFeedView`에서 메모리에 보관합니다. 카드별 상태는 가상화된 아이템 내부에만 두면 스크롤 후 사라지므로 안정적인 ID로 목록 바깥에 저장합니다. 데이터와 낙관적 업데이트는 계속 TanStack Query가 관리합니다. 문서를 새로 불러오면 Masonry가 기본이며, 추천/최신 버튼은 아직 정렬 요청을 수행하지 않습니다.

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

초기 페이지 loader와 쿠키 설정 action만 React Router에서 구현합니다. **마운트 이후의 목록 조회·재시도·주기적 조회·일반 mutation REST API는 Fastify Server에서 구현합니다.** 새 채널 등 목록도 이 경계를 따릅니다.

홈의 후속 조회는 기존 `GET /api/posts`를 재사용하며 `limit=20`, `orderBy=desc`, `excludeBlockedUsers=true`를 명시합니다. 첫 loader의 searchPostsList도 같은 조건을 사용합니다. WebApp과 Server는 같은 PostgreSQL 데이터/접근 권한을 조회하도록 연결해야 합니다. 서로 다른 DB나 시차가 큰 복제본을 연결하면 동일한 코드와 cursor여도 목록 결과가 달라질 수 있습니다. `cursor`는 서버가 발행한 값을 그대로 전달하고 필터/정렬/scope 변경 시 재사용하지 않습니다. 요청 조건은 query key에 포함됩니다.

Fastify는 기존 평면 응답(`items`, `cursor`, 리소스 맵)을 유지하며 `meta: { scope, fetchedAt }`를 추가합니다. `~/lib/posts/home-posts.dto`가 loader/REST 결과를 같은 ListPage로 변환합니다. 날짜는 ISO 문자열, BigInt/Decimal은 정밀도를 유지하는 문자열로 직렬화합니다. `X-Boutlet-List-Scope`는 클라이언트 기대값을 검증할 뿐 인증을 부여하지 않습니다. 불일치 시 `409 LIST_SCOPE_CHANGED`, 응답은 `private, no-store`입니다. 일반 오류는 기존 페이지를 유지하고 수동 재시도합니다. scope 불일치는 root/페이지 loader를 재검증해 사용자/설정 문맥을 갱신합니다.

파일 URL이 만료되면 renderer의 onRefreshFile이 `POST /api/posts/files/refresh`에 postIds를 보내고 캐시의 filesById를 갱신합니다. 공개 상태·채널·paywall 권한을 재검사하며 공개 포스트는 비로그인 사용자도 갱신할 수 있습니다. 임의 fileId를 직접 서명하는 API가 아닙니다. 기존 `/files/refresh-signed-urls`의 로그인 전용 계약은 유지합니다.

무한 목록 전체의 짧은 refetchInterval은 누적 페이지를 반복 조회할 수 있습니다. 주기 갱신을 추가한다면 최신 데이터 확인과 전체 목록 재조회를 구분하고, 첫 페이지 교체 시 뒤 페이지의 cursor 연결을 함께 재검증해야 합니다.

서로 배포가 나뉘어 있으면 Fastify의 호환 가능한 API 변경을 먼저 배포한 후 WebApp을 전환합니다. 로컬 브라우저 검증도 Fastify 진입 주소를 사용합니다. WebApp 개발 서버에 직접 접속하면 Server의 REST API가 없어 후속 조회를 처리할 수 없습니다.

## 검증

```sh
yarn test:lists
yarn test:posts-contract
```

실제 브라우저에서 첫 로딩, 2페이지 이상 누적 후 SPA 이동/뒤로가기, 테마 변경을 확인합니다. 정상 상태에서 추가 확인이 필요하면 QueryClient의 invalidateQueries로 갱신합니다. DB 환경을 변경해 고장을 만드는 대신 테스트의 제어 가능한 Promise로 초기 실패/추가 실패/경합을 재현합니다.

페이지 계약 테스트는 같은 데이터 fixture에서 양쪽 실제 조회 서비스를 실행해 익명/로그인/차단/채널 권한, 동률 정렬과 cursor 연속성을 비교합니다. Server 체크아웃은 기본 `../server`이며 별도 경로에서는 `BOUTLET_SERVER_ROOT`로 지정합니다.
