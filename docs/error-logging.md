# 서버 에러 로깅

React Router 서버의 예외는 공용 MongoDB `boutlet.errorlogs`에 `source: react-router-server`로 저장한다. `kind`는 loader/action/render, `operation`은 controller 이름이다. 기존 `rootLoader`, theme/currency/language action과 `entry.server.tsx`에 적용되어 있다.

## Loader / action에서 에러를 그대로 전파하기

```ts
import type { LoaderFunctionArgs } from 'react-router';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';

export const postsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'postsLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    // 기존 controller 구현. 성공한 반환값과 headers는 그대로 유지된다.
    return loadPosts(request, context);
  },
);
```

`withControllerErrorLog`는 기록 후 원래 에러를 다시 throw한다. `Response`, redirect, thrown `data()`를 다른 형태로 바꾸지 않는다. 반환된 5xx 응답은 예외가 아니므로 자동 감지하지 않는다. 그런 응답을 직접 만드는 catch에서는 아래 유틸리티를 사용한다.

## 기존 JSON 에러 응답 유지하기

```ts
try {
  // action 구현
} catch (error) {
  return handleControllerError(error, {
    request,
    context,
    kind: 'action',
    operation: 'settings.themeAction',
  });
}
```

`handleControllerError`는 기존 `{ error: { message, path? } }` 형식을 유지한다. React Router의 Response/data 예외와 취소는 그대로 throw한다. 에러를 삼키고 fallback 데이터를 반환하는 경우에는 `await reportControllerError(error, { request, context, kind: 'loader', operation: 'posts.fallback' })` 후 fallback을 반환한다. import 경로는 위 예제와 같다.

## 동작과 운영

- 기본 저장 대상은 예상하지 못한 예외와 5xx다. 4xx는 필요한 호출에만 `includeExpectedErrors: true`를 추가한다. redirect와 취소된 요청은 제외한다.
- 인증·쿠키 컨텍스트를 읽지 않는다. 정상 설정 action은 MongoDB 연결을 만들지 않는다. 장애가 발생하면 MongoDB 모듈을 지연 로딩하고 최초 연결도 기다리되, 전체 저장 대기는 1.5초로 제한한다. 저장 실패는 정제된 콘솔 로그로 남기며 원래 응답을 바꾸지 않는다.
- 요청별 RouterContextProvider가 동일한 Error 객체의 기록을 공유한다. controller와 전역 `handleError`가 같은 예외를 받아도 한 번 기록한다. 서로 다른 Error는 같은 요청·메시지라도 각각 기록한다. 문자열을 throw하지 말고 Error 객체를 사용한다. context가 없는 호출은 같은 Request 객체 범위에서만 중복 제거된다.
- `eventId`는 한 사건의 ID, `requestId`는 프록시 요청의 상관관계 ID다. Fastify가 전달한 `x-request-id`를 사용하고 직접 요청에는 UUID를 만든다. DB의 eventId unique 인덱스와 `$setOnInsert`가 재전송 시 기존 생성일·만료일을 유지한다.
- request body, 쿠키, 세션, 임의 에러 속성을 통째로 저장하지 않는다. message/stack/cause/code와 허용된 요청 메타데이터만 길이 제한·마스킹 후 저장한다. 선택적인 `language`, `release`를 전달할 수 있고 release 기본값은 `APP_RELEASE` 환경변수다.
- `entry.server.tsx`는 React Router 기본 Node 스트리밍 구현을 유지하며 전역 에러와 응답 시작 후 스트리밍 에러를 처리한다. framework의 `handleError`는 await되지 않으므로 저장은 best effort다. 프로세스를 즉시 종료하면 진행 중 로그가 유실될 수 있다.
- 브라우저 ErrorBoundary에서 서버 에러를 다시 POST하지 않는다. 순수 클라이언트 에러 수집 기능은 이번 변경에 추가하지 않았다.
- `expiresAt`은 createdAt 기준 UTC 달력 6개월 후다. 월말은 말일로 보정한다. TTL 삭제는 주기적이므로 만료 즉시 삭제되지는 않는다. 조회 시 `expiresAt: { $gt: new Date() }`를 포함한다.
- 인덱스와 기존 데이터 보정은 **server 프로젝트의 `yarn logs:retention --dry-run` / `--apply`**로 관리한다. 두 앱에서 autoIndex/syncIndexes를 실행하지 않는다. 배포된 모든 writer가 expiresAt을 기록하도록 업데이트되어야 한다.

`error-log.core.ts`와 `error-log.mongo.ts`는 server의 동일 파일과 계약을 맞춘다. 변경 시 양쪽 파일 및 테스트를 함께 갱신한다. 테스트: `node --import tsx --test app/.server/services/logs/error-log*.test.ts`.
