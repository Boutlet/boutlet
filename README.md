# Boutlet Web App

Boutlet 웹앱 프로젝트

## 설치

로컬에 20버전 이상의 node.js가 설치되어 있어야합니다.
패키지 매니저는 yarn 4.9.2 버전을 사용합니다.

패키지 설치하기

```bash
yarn
```

환경변수를 설정합니다. 아래 커맨드로 .env.example을 복사하여 .env 파일을 복사하여 만들어 줍니다.

```bash
cp .env.example .env
```

.env를 로컬 개발 환경에 맞게 수정해줍니다.

## 실행 및 배포

### 개발 환경 실행

```bash
yarn dev
```

### 배포 전 빌드

```bash
yarn build
```

### 배포 앱 실행

```bash
yarn start
```

(`yarn build`후에 `yarn start`로 실행하게 되면 더 이상 .env 파일의 환경 변수는 참조되지 않습니다)

### 공개 문서

`/docs`는 저장된 UI 언어(없으면 브라우저 언어)의 Overview로 이동합니다. 문서 화면은
`/docs/{en|ja|ko}/overview`, 검색은 `/docs/{locale}/search?q=...`, Markdown 원문은
`/docs/{locale}/raw/overview.md`에서 제공합니다. 일반 앱 레이아웃과 별도 route이며,
공개 화면의 문서 링크는 문서 리소스를 prefetch하지 않습니다.

콘텐츠는 `app/docs/content/{locale}/{slug}.md`에 추가합니다. 번역은 동일한 `id`와
파일 경로를 사용하며, 메타데이터는 첫 HTML 주석에 작성합니다. 제목은 H1에서 추출합니다.

```markdown
<!-- docs: {"id":"guides/posts","locale":"ko","section":"guides","order":20,"description":"포스트 작성 안내","keywords":["글쓰기"]} -->

# 포스트 작성하기

본문을 작성합니다.
```

본문은 Markdown/GFM을 사용하고 임의 HTML·JSX는 실행하지 않습니다. 문서 간 링크는
상대 `.md` 경로를 사용하면 HTML 화면에서는 문서 URL로 변환되고 Markdown 원문에서도
동작합니다. 이미지 경로는 `/`로 시작하는 공개 경로 또는 HTTPS URL을 사용합니다.
`search`, `raw` 및 `raw/` 하위 slug는 예약되어 있습니다.

Markdown 파싱·HTML·목차 생성과 언어별 검색 색인은 `.server/services/docs` 안에서
처리하며, 첫 요청에 컴파일한 결과를 프로세스 안에서 재사용합니다. Vite가 원문을 서버
빌드에 포함하므로 배포 서버에 소스 파일을 별도로 복사할 필요가 없습니다. 페이지 loader는
현재 문서의 HTML과 목차만, 검색 loader는 현재 언어의 검색 결과만 전달합니다.
문서 언어 목록은 `app/lib/docs/locales.ts`에서 관리하며 사이트 전체 신규 언어 지원에는
기존 UI 언어 설정과 문서 UI 사전도 함께 확장합니다.

```bash
yarn docs:check          # 콘텐츠, 번역 ID, 내부 링크와 앵커 검증 (build에도 포함)
yarn test:docs           # 문서 SSR·검색·라우팅·언어·번들 검사 회귀 테스트
yarn build
yarn docs:verify-bundles # 프로덕션 산출물에서 일반 페이지와 문서 리소스 분리 검사
```

번들 검사는 홈·포스트·채널 목록·채널 상세의 root/layout 및 정적 의존성·preload를 따라가며
문서 전용 route/CSS 유입을 검사합니다. 모든 클라이언트 JS에서 문서 본문과 서버 처리 코드의
유출도 검사합니다. 공통 BUI 컴포넌트와 기존 root 의존성은 공유하며, Tailwind 공통 유틸리티
CSS가 전혀 증가하지 않는다는 의미는 아닙니다. 기존 root의 개인화 데이터 때문에 문서 HTML은
`private, no-store`, 사용자 데이터가 없는 Markdown 원문은 ETag 재검증을 사용합니다.

## 구조

```plaintext
├── .vscode
│   └── settings.json           # VS Code 설정 파일 (저장시 eslint와 prettier 포맷팅)
├── .yarn
│   └── releases                # Yarn 파일
├── app                         # 리액트라우터 App 폴더
│   ├── .server                 # Vite 서버사이드 전용 폴더
│   │   ├── controllers         # loader, action 컨트롤러
│   │   ├── lib                 # 유틸리티 (서버 사이드에서만 사용)
│   │   ├── locales             # 다국어 언어셋 폴더
│   │   ├── schemas             # 요청 파라미터 유효성 검증 JSON Schema
│   │   └── services            # 서비스 로직
│   ├── common                  # 공통
│   │   ├── types               # 공통 타입 폴더
│   │   └── constants.ts        # 공통 상수
│   ├── components              # 컴포넌트
│   │   ├── svg                 # svg 파일 폴더 (SVGR로 리액트 컴포넌트로 사용)
│   │   └── ui                  # UI 컴포넌트 폴더
│   ├── hooks                   # 커스텀 훅
│   ├── lib                     # 유틸리티
│   ├── routes                  # 경로 폴더
│   │   ├── apis                # API 경로 폴더
│   │   └── pages               # 리액트 페이지 경로 폴더
│   ├── app.css                 # TailwindCSS 스타일 설정
│   ├── root.tsx                # 리액트라우터 Root 파일
│   └── routes.ts               # 경로 설정 파일
├── public
│   └── favicon.ico             # 파비콘
├── .env.example                # 환경변수 예제
├── .eslint.config.cjs          # ES Lint 설정 파일
├── .gitignore                  # Git 제외 파일
├── .prettierignore             # Prettier 제외 파일
├── .prettierrc.cjs             # Prettier 설정 파일
├── .yarnrc.yml                 # Yarn 설정 파일
├── package.json                # node.js 패키지 설정 파일
├── react-router.config.ts      # 리액트라우터 설정 파일
├── README.md                   # README 파일
├── tsconfig.json               # 타입스크립트 설정
├── vite.config.ts              # Vite 설정
└── yarn.lock
```

## 가이드

### PostgreSQL

PostgreSQL은 [prisma](https://www.prisma.io/)와 함께 사용합니다. 기본적인 커맨드 사용법은 아래와 같습니다.

#### Prisma studio 실행

```bash
yarn db:studio
```

#### Prisma client 생성

```bash
yarn db:generate
```

#### Prisma 설정을 현재 데이터베이스에 적용

```bash
yarn db:deploy
```

#### 변경된 Prisma 설정을 데이터베이스에 마이그레이션

```bash
yarn db:migrate
```

### Base UI 기반 커스텀 컴포넌트

Base UI의 [useRender](https://base-ui.com/react/utils/use-render) 훅을 사용해 `render` prop를 사용하는 커스텀 컴포넌트를 만들 수 있습니다. 아래는 Button 커스텀 컴포넌트를 만드는 예시 코드입니다.

```tsx
// useRender의 기본 랜더인 button 태그 프로퍼티를 상속
export interface ButtonProps extends useRender.ComponentProps<'button'> {
  variant?: 'primary' | 'secondary'; // 커스텀 prop
}

export const Button = ({
  render = <button />, // 기본 render 태그 또는 컴포넌트 지정
  variant = 'primary',
  ...props
}: ButtonProps) => {
  // 기본 스타일 및 variant에 따라 스타일 분기
  const className = clsx('h-10 rounded-md px-4', {
    'bg-primary text-primary-foreground': variant === 'primary',
    'bg-secondary text-secondary-foreground': variant === 'secondary',
  });

  const element = useRender({
    render,
    props: mergeProps(
      {
        type: 'button',
        className,
      },
      props,
    ),
  });

  return element;
};
```

`render` prop는 아래 코드처럼 `button` 태그를 랜더하지 않고 리액트 라우터의 `Link` 컴포넌트로 랜더하도록 대채할 수 있습니다. Radix UI나 shadcn/ui의 asChild를 사용하는 것과 유사합니다.

```tsx
<Button render={<Link to="/details" />}>상세보기</Button>
```

### SVGR

[vite-plugin-svgr](https://github.com/pd4d10/vite-plugin-svgr#readme)이 적용되어 있으므로 svg 파일은 아래 코드처럼 img 태그가 아닌 리액트 컴포넌트로 임포트하여 사용할 수 있습니다. 파일 경로 뒤에 `?react`를 붙여서 임포트해야 합니다.

```tsx
import Logo from '~/components/svg/logo.svg?react';

export default function SomePage() {
  return (
    <div>
      <Logo />
    </div>
  );
}
```

### Hooks

#### useTheme

현재 테마의 확인과 테마를 변경할 수 있는 훅입니다.

```typescript
import { useTheme } from '~/hooks/use-theme';

const [theme, setTheme] = useTheme();
```

`theme`의 기본 값은 시스템 테마를 따라갑니다. `setTheme()`로 테마를 변경하면 세션에 영구 저장되어 다음 접속때에도 동일한 테마가 유지됩니다.

#### useLanguage

현재 언어 코드를 확인하고 변경할 수 있는 훅입니다.

```typescript
import { useLanguage } from '~/hooks/use-language';

const [language, setLanguage] = useLanguage();
```

`language`로 현재 적용된 언어 코드를 확인할 수 있습니다. 언어 변경은 `setLanguage('en')`처럼 변경할 언어 코드를 `setLanguage`함수의 인자로 사용하면 됩니다. 테마와 마찬가지로 세션에 영구 저장되므로 다음 접속 때도 동일한 언어 설정이 유지됩니다.

#### useEasyFetcher

리액트라우터의 `useFetcher`를 래핑한 훅입니다. `useEasyFetcher`을 사용하면 응답 처리에 대한 추가 코드 없이 응답이 완료된 경우에 즉시 실행할 콜백 함수를 인자로 전달하여 처리하도록 할 수 있습니다.

```tsx
import useEasyFetcher from '~/hooks/use-easy-fetcher';

export default function SomeComponent() {
  const { fetcher } = useEasyFetcher((data) => console.log(data));
  // ...
}
```

`useEasyFetcher`의 응답 데이터 타입 적용은 useFetcher에서 제네릭으로 주입하는 것과 동일합니다.

```tsx
import useEasyFetcher from '~/hooks/use-easy-fetcher';

export const action = async ({ params }) => {
  const user = { name: params.name };
  return { user };
};

export default function Page() {
  const { fetcher } = useEasyFetcher<typeof action>(
    (data) => console.log(data), // { user: { name: string; } }
  );
  // ...
}
```

`isLoading`플래그를 통해 fetcher가 데이터 로딩 상태인지 구분할 수 있습니다.

```tsx
import { useEasyFetcher } from '~/hooks/use-easy-fetcher';

export const action = async ({ params }) => {
  const user = { name: params.name };
  return { user };
};

export default function UserPage() {
  const [user, setUser] = useState<{ name: string } | null>(null);
  const { isLoading, fetcher } = useEasyFetcher<typeof action>((data) =>
    setUser(data.user),
  );
  // ...
  return (
    <div>
      {isLoading && <p>로딩 중...</p>}
      {/* ... */}
    </div>
  );
  // ...
}
```

### 유효성 검사

유효성 검사는 [JSON schema](https://json-schema.org/) 형식과 [Ajv](https://ajv.js.org/)를 사용하면 하나의 JSON 스키마로 유효성 검사와 타입 추론이 모두 가능합니다. 작성된 JSON 스키마는 [json-schema-to-ts](https://github.com/ThomasAribart/json-schema-to-ts)의 `FromSchema`를 사용하면 JSON 스키마의 검증 타입으로 추론됩니다. `/app/.server/schemas/` 경로에 아래 코드처럼 JSON 스키마와 타입 선언 파일을 생성해 사용합니다. `FromSchema`의 사용은 제네릭에 정의한 JSON 스키마를 `typeof`로 타입 적용하면 됩니다.

```typescript
export const loginSchema = {
  type: 'object',
  properties: {
    email: {
      type: 'string',
      format: 'email',
      minLength: 6,
      maxLength: 50,
      description: '이메일',
    },
    password: {
      type: 'string',
      minLength: 8,
      maxLength: 20,
      pattern: '^(?=.*[A-Za-z])(?=.*\\d)(?=.*[!@#$%^&*])[A-Za-z\\d!@#$%^&*]{8,20}$',
      description: '비밀번호',
    },
  },
  required: ['email', 'password'],
  additionalProperties: false,
} as const;

export type Login = FromSchema<typeof loginSchema>;
// Login { email: string; password: string; }
```

`/app/.server/lib/utils.ts`의 `validate`, `validateFormData`과 같은 유틸리티 함수를 사용하면 `action`과 같은 서버 작업에서 파라미터 유효성 검사를 보다 간편하게 처리할 수 있습니다. `validateFormData`는 요청 받은 FormData를 JSON 스키마로 검증하고 검증에 성공할 경우 FormData를 객체로 변환하여 반환합니다. 검증에 실패한 경우는 `AjvInvalidException` 에러로 예외 처리됩니다.

```tsx
import { validateFormData } from '~/.server/lib/utils';
import { Login, loginSchema } from '~/.server/schemas/user';

export const action = async ({ request }) => {
  const { email, password } = await validateFormData<Login>(request, loginSchema);
  // ...
};
```

ajv의 기본 에러 메세지 템플릿을 사용하지 않고 에러 케이스 별로 메세지를 따로 반환하도록 할 수 있습니다. JSON 스키마 `errorMessage`필드에 각 조건 별 검증 에러메세지를 추가하면 됩니다.

```typescript
export const loginSchema = {
  type: 'object',
  properties: {
    email: {
      type: 'string',
      format: 'email',
      minLength: 6,
      maxLength: 50,
      description: '이메일',
      errorMessage: {
        format: '이메일 형식이 올바르지 않습니다',
        minLength: '이메일은 최소 6자 이상이어야 합니다',
        maxLength: '이메일은 최대 50자 이하여야 합니다',
      },
    },
    password: {
      type: 'string',
      minLength: 8,
      maxLength: 20,
      pattern: '^(?=.*[A-Za-z])(?=.*\\d)(?=.*[!@#$%^&*])[A-Za-z\\d!@#$%^&*]{8,20}$',
      description: '비밀번호',
      errorMessage: {
        minLength: '비밀번호는 최소 8자 이상이어야 합니다',
        maxLength: '비밀번호는 최대 20자 이하여야 합니다',
        pattern: '비밀번호는 영문, 숫자, 특수문자를 포함해야 합니다',
      },
    },
  },
  required: ['email', 'password'],
  additionalProperties: false,
} as const;
```

`/app/.server/lib/utils.ts`의 `handleServerError` 함수를 사용하면 loader, action 과정에서 에러가 발생할 때 클라이언트를 ErrorBoundary 페이지로 보내지 않고 `ServerException` 타입의 에러 메세지와 상태코드를 응답하도록 할 수 있습니다. loader, action과 같은 서버사이드 코드에서 `try {} catch (error) { return handleServerError(error); }`와 같이 핸들러로 에러를 예외 처리하여 반환하도록 하면 됩니다. 클라이언트 코드에서는 `const isError = 'error' in data`와 같은 조건식으로 에러 타입 추론과 함께 화면에 에러 메세지를 띄우도록 할 수 있습니다.

```tsx
import { handleServerError } from '~/.server/lib/utils';

export const action = async (args: ActionFunctionArgs) => {
  try {
    const { email, password } = await validateFormData<Login>(request, loginSchema);
    const auth: Auth = await login(email, password);
    return auth;
  } catch (error) {
    // ServerException { message: string; path?: string }
    return handleServerError(error);
  }
};

export default function LoginPage() {
  // data: Auth | { error: { message: string; path?: string; } };
  const data = useActionData<typeof action>();
  const isError = 'error' in data; // 에러 유무 플래그

  return (
    <Form>
      <input name="email" type="email" />
      {isError && data.path === 'email' && <p>{data.error.message}</p>}
      <input name="password" type="password" />
      {isError && data.path === 'password' && <p>{data.error.message}</p>}
      <button type="submit">로그인</button>
    </Form>
  );
}
```

### 다국어 현지화

i18n 관련 라이브러리를 사용하지 않지만, 본 프로젝트에서는 리액트라우터 프레임워크의 SSR 형태에 맞게 다국어 옵션을 사용할 수 있습니다. i18n을 사용하는 것과 유사하지만 번역 텍스트가 서버사이드에서 먼저 렌더링되는 차이점이 있습니다.

#### localize

언어별 텍스트 정의는 `/app/.server/locales/{languageCode}/` 경로에 JSON 파일로 저장하면 됩니다. 영어는 `/app/.server/locales/en/`, 한국어는 `/app/.server/locales/ko/` 아래에 JSON 파일을 저장하는 식입니다. `common.json`은 공통 언어 파일로 기본 네임스페이스가 되고 다른 네임스페이스에 언어 정의를 상속합니다. 이외 파일들은 각 파일 명으로 네임스페이스가 지정됩니다. 예를 들어 `welcome.json`파일은 네임스페이스가 `welcome`이 되므로 welcome 언어셋을 가져오려면 리믹스 `loader` 구문에서 아래 코드처럼 가져옵니다.

```typescript
import { localize } from '~/.server/lib/localization';

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'welcome');
  return { t };
};
```

`localize()` 함수를 사용할 때, 위 코드처럼 `/app/.server/locales/locales.types.ts` 파일에 정의된 타입을 제네릭으로 주입하여 사용하는 언어셋 `t`의 타입 추론을 할 수 있습니다. JSON 언어 파일을 생성할 때 `locales.types.ts`에 타입 정의도 함께 추가해야 합니다.

```json
{
  "welcome": "React Router에 오신 것을 환영합니다!"
}
```

```typescript
// /app/locales/types.d.ts
export type WelcomeJson = typeof import('../locales/en/welcome.json');

export type NamespaceMap = {
  common: CommonJson;
  // ...
  welcome: WelcomeJson; // NamespaceMap에도 `key: json value` 형태로 추가
};
```

화면에 언어 텍스트 적용 아래 코드처럼 `t`를 `useLoaderData` 훅으로 가져와서 사용합니다.

```tsx
// /app/.server/locales/en/welcome.json = { "welcome": "Welcome to React Router!" }
// /app/.server/locales/ko/welcome.json = { "welcome": "React Router에 오신 것을 환영합니다!" }

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'welcome');
  return { t };
};

export default function Index() {
  const { t } = useLoaderDate<typeof loader>();

  return <p>{t.welcome}</p>;
  // 언어가 en인 경우 <p>Welcome to React Router!</p>
  // 언어가 ko인 경우 <p>React Router에 오신 것을 환영합니다!</p>
}
```

언어를 추가해야 하는 경우 `/app/common/constants.ts` 상수 파일의 `LANGUAGES` 배열에 언어 코드를 추가합니다. 기본 언어 코드는 `DEFAULT_LANGUAGE` 값으로 설정합니다.

#### 동적 번역 텍스트

번역 텍스트에 파라미터를 추가해서 번역 텍스트를 동적으로 처리할 수 있습니다. 동적 번역 텍스트는 아래 json 코드처럼 중첩 중괄호(`{{}}`)로 감싼 파라미터를 먼저 추가해야 합니다.

```json
{
  "invalid": "{{value}} is not a valid {{path}}"
}
```

이후에 `interpolate` 유틸리티 함수의 첫번째 인자에는 템플릿 텍스트, 두번째 인자에는 파라미터 객체를 전달해 처리하면 `{{}}`로 감싸진 파라미터 텍스트는 전달된 객체의 매치되는 값으로 대체되게 됩니다.

```typescript
export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const id = params.id;
  if (id !== 'someId') {
    const t = await localize(request, 'error');
    throw new InvalidException(interpolate(t.invalid, { path: t.word.id, value: id }));
  }
  // ...
};
```

## 모바일 외부 지갑 (WalletConnect v2)

웹 및 React Native WebView는 동일한 Wagmi 연결을 사용합니다. 브라우저 확장 지갑은 EIP-6963/injected, 모바일 MetaMask 연결은 WalletConnect를 사용합니다. 모바일에서는 WalletConnect 선택 단계 없이 바로 MetaMask 선택 화면을 열고, 연결 정보를 자동으로 준비합니다. QR과 Trust Wallet 선택은 표시하지 않습니다. 기존 EIP-712 지갑 등록, 큐레이션 서명·전송, x402 서명은 선택한 connector를 사용하며, 잔액·계약 조회는 public RPC를 사용합니다. React Native는 지갑 실행과 복귀 이벤트만 처리하고 개인키나 별도 지갑 세션을 보관하지 않습니다.

1. [Reown Cloud](https://cloud.reown.com/)에서 프로젝트를 만들고 `VITE_WALLETCONNECT_PROJECT_ID`를 웹 빌드 환경에 설정합니다. 공개 프로젝트 식별자이며 secret이 아닙니다. `.env.example`을 참고하세요. 미설정 시 브라우저 지갑은 유지되며 모바일 연결은 비활성 안내됩니다. 환경변수 변경 후 웹을 다시 빌드·배포해야 합니다.
2. Reown의 origin allowlist에 `https://www.boutlet.io`, 필요 시 `https://boutlet.io`와 실제 개발 origin을 등록합니다. 메타데이터 URL은 운영 도메인을 사용합니다. CSP를 별도로 쓰면 WalletConnect relay의 HTTPS/WSS와 사용 중인 RPC 연결도 허용해야 합니다.
3. 모바일 브라우저·앱에서 연결을 시작하면 MetaMask 선택 화면이 바로 열립니다. 연결 준비가 끝나면 MetaMask 버튼을 눌러 지갑을 실행합니다. 설치하기 링크는 기기에 맞는 공식 App Store/Google Play 페이지로 연결되며, 브라우저는 설치 여부를 추정하거나 자동으로 지갑을 실행하지 않습니다. 앱 실행 실패 시에도 설치하기 안내를 제공합니다. 저장된 비지원 WalletConnect 세션은 해제 후 MetaMask로 재연결합니다. 서명·체인 전환·전송 요청마다 지갑 열기 버튼에서 확인하고 돌아옵니다. 자동 복귀는 지갑의 지원 여부에 따라 다르며 수동 복귀도 가능합니다. Safari의 앱 실행은 반드시 버튼 클릭에서 수행합니다.
4. React Native 변경을 포함한 앱을 다시 빌드합니다. 구형 앱에는 검증된 지갑 실행 브리지가 없어 지갑 실행을 차단하므로 웹과 앱을 함께 적용하세요. 기본 반환 링크는 `boutlet://wallet/callback`입니다. 앱의 `EXPO_PUBLIC_BOUTLET_APP_SCHEME`을 바꾸는 경우 웹의 `VITE_BOUTLET_WALLET_RETURN_URL=<scheme>://wallet/callback`도 맞추세요. 일반 모바일 웹은 이 링크를 광고하지 않고 브라우저로 돌아옵니다.

지원 연결은 Ethereum(1), Base(8453), GIWA Sepolia(91342)의 EVM EOA입니다. 기존 큐레이션/x402 결제의 체인·노출 정책은 바뀌지 않으며, GIWA Sepolia 전환은 지갑에서 해당 네트워크 권한을 승인해야 합니다. WalletConnect 세션에 없는 체인은 재연결이 필요할 수 있습니다. 스마트 계약 지갑(ERC-1271/6492), Solana, Bitcoin 서명은 이 구현의 범위가 아닙니다. 개인키·시드 문구는 수집하지 않으며 지갑 연결은 Boutlet 로그인과 별개입니다.

WalletConnect와 Wagmi가 동일 웹 origin의 저장소에서 세션을 복원합니다. 게시된 연결 요청·서명 요청은 웹에서 원격 취소할 수 없으므로, 지갑에서 거절하거나 SDK 요청이 만료될 때까지 중복 요청을 막습니다. 대기 창을 닫아 Boutlet을 이용할 수 있으며 늦은 연결 승인은 취소된 시도에 적용하지 않습니다. 앱 foreground/복귀 이벤트는 계정·체인 상태만 확인하며, 서명을 승인하거나 거래를 재전송하지 않습니다. 새로고침/프로세스 종료 시 진행 중인 RPC Promise는 복구되지 않습니다. 거래가 이미 제출되었으면 이전 해시와 온체인 상태를 먼저 확인하고 재전송하지 마세요. 연결 URI에는 pairing key가 포함되므로 로그·분석 서비스에 기록하지 않습니다.

검증: `yarn test:wallets`, `node --import tsx --test app/lib/web3/external-wallet*.test.ts app/lib/web3/mobile-wallet.test.ts app/hooks/use-web3/utils/wallet-operation.test.ts`. 실기기 검증은 Reown ID 설정 후 iOS Safari/Android Chrome와 앱의 MetaMask 연결, 소유권 서명, 거절/취소, 계정·체인 변경, 백그라운드 복귀, 지갑 미설치, 테스트넷 거래 해시·잔액 조회를 확인하세요. 운영 자금 전송 없이 테스트넷에서 먼저 검증합니다.

## React Native 하단 내비게이션 연동

`ThemeProvider` 아래의 `useNativeMobileNavigation`이 웹의 현재 탭과 UI 언어, 현재 테마를 앱으로 전달합니다. `boutlet:mobile-bar` 준비 메시지는 기존 `ready`/`tab` 외에 `language` (`ko`, `en`, `ja`)와 `labels` (`home`, `explore`, `channels`, `notifications`, `profile`), 확정된 `theme` (`light`, `dark`)를 포함합니다. 문구는 웹 사이드 메뉴와 같은 `shell` 번역 키를 사용하며 한국어 프로필 탭은 “마이페이지”로 표시합니다.

테마는 loader의 초기 쿠키 값 대신 실시간 `useTheme()` 값을 보내며 테마를 변경하면 앱에도 즉시 전달합니다. 웹의 언어 설정이 변경되어 루트 loader의 `lang`이 갱신되면 페이지 이동 없이도 준비 메시지를 다시 보내 앱 문구를 갱신합니다. 문서 로드 직후 앱의 `boutlet:request-mobile-bar` 이벤트에도 현재 언어와 문구를 함께 응답합니다. 일반 브라우저와 서버 렌더링에서는 메시지를 보내지 않습니다. 이전 앱은 추가 언어/테마 필드를 무시합니다. 새 탐색 탭과 선택 표시는 업데이트된 앱을 함께 배포해야 지원됩니다. 탐색은 로그인 없이 접근할 수 있고 현재 웹 언어의 `/ko/explore`, `/en/explore`, `/ja/explore`로 이동합니다.

`NativePushProvider`의 `useNativeNotificationBadge`는 Drawer와 같은 미읽음 count query를 공유해
`{ type: 'boutlet:notification-badge', unreadCount: number }`를 전달합니다. 값은 0 이상의 안전한 정수이며
계정·세션 정보는 포함하지 않습니다. 초기 조회, SSE, 읽음 응답으로 count가 바뀌면 앱의 알림 탭 Dot도
갱신합니다. 로그아웃·목록 세션 reset·provider 해제 시 즉시 0을 보내며, 문서 로드 후
`boutlet:request-mobile-bar` 재요청에는 현재 계정의 최신 cache 값으로 응답합니다.
별도 조회나 SSE 연결 없이 기존 query를 사용하고 앱은 이 값을 메모리의 하단 메뉴 상태로 유지합니다.

앱의 하단 메뉴는 웹뷰 위의 오버레이입니다. `useNativeMobileBarVisibility`는 앱 브리지가
있는 경우에만 `#root` 스크롤을 추적해 `{ type: 'boutlet:mobile-bar-visibility', visible: boolean }`을
전달합니다. 실제 터치 이동·휠·스크롤 키 입력으로 같은 방향에 16px 이동한 경우만 상태를
변경하고, RAF로 묶어 변화 때만 전송합니다. 중첩 스크롤·모달은 제외하고 스크롤 복원,
resize, 콘텐츠 높이 변화는 기준점만 갱신합니다. 메뉴를 사용하는 페이지는 경로·쿼리·뒤로가기
이동 시 다시 보임으로 시작합니다. 포스트 상세(`/posts/:postId/:lang?`, 편집 경로 제외)는
처음부터 항상 숨김을 보내며 스크롤 전환 리스너를 설치하지 않습니다. 준비 재요청에도 숨김을 유지합니다.

신규 앱은 HTML의 `data-boutlet-native-bar="overlay"`와 실측 CSS 변수
`--boutlet-native-bar-height`/`--boutlet-native-bar-inset`을 주입합니다. 콘텐츠 끝의 여백은
일반 페이지에서는 높이를 계속 유지하고, 댓글 입력창·Drawer의 오버레이 회피 위치는 현재 inset을 사용합니다.
포스트 상세에서는 예약 여백·inset을 0으로 재정의해 댓글 입력바가 viewport 최하단에 붙게 합니다.
기기 안전영역과 키보드 높이 대응은 유지하며, 상세 페이지를 벗어나면 기존 메뉴와 여백을 복원합니다.
메뉴 높이에 native safe area가 포함되므로 웹의 safe area를 중복하지 않습니다.
이 표식이 없는 구형 앱·일반 브라우저에는 오버레이 여백을 추가하지 않습니다.
모바일 헤더의 검색 버튼은 root loader의 `boutletApp === true`일 때만 숨깁니다.

댓글·반응 오버레이는 `useNativeMobileOverlayGate`에서 앱 메뉴 숨김을 먼저 요청합니다.
`window.__boutletNativeBarLayout.overlayProtocol === 1`인 앱에만 고유 ID의
`boutlet:mobile-bar-overlay` 메시지를 보내고, 같은 ID의
`boutlet:mobile-bar-overlay-hidden` 응답을 받은 뒤 실제 `open`을 적용합니다.
응답을 받기 전 취소·페이지 이동·5초 응답 초과는 열기를 취소합니다.
닫힘 완료 콜백에서 숨김 요청을 해제하며, 열린 동안 스크롤 표시 판단을 멈추고
마지막 오버레이가 닫히면 기준점을 다시 잡습니다. Drawer뿐 아니라 앱의 태블릿
Dialog/Popover도 같은 순서를 사용해 회전 시 메뉴가 다시 나타나지 않습니다.
`boutlet:mobile-bar-overlay-dismiss` 이벤트는 Android 뒤로가기에서 해당 오버레이를 닫습니다.
일반 브라우저와 이 프로토콜이 없는 구형 앱에는 기존 열기 동작을 적용합니다.

관련 검증은 `node --import tsx --test app/lib/native/mobile-navigation.test.ts
app/lib/native/mobile-bar-scroll.test.ts app/lib/native/mobile-bar-overlay.test.ts
app/hooks/use-native-mobile-navigation.test.ts
app/hooks/use-native-mobile-bar-visibility.test.ts app/hooks/use-native-mobile-overlay-gate.test.ts
app/hooks/use-native-notification-badge.test.ts
app/components/domain/post/comments/native-overlay-shells.test.tsx`로 실행합니다.

## 모바일 앱 푸시 알림

### 앱 전용 웹 헤더와 네이티브 메뉴

신규 앱의 `window.__boutletNativeShell.protocol === 1` 기능 확인 이후에만 앱용 웹 헤더를
사용합니다. 헤더와 페이지 콘텐츠는 WebApp에 남고, 홈 메뉴·본인 프로필 설정 메뉴는
React Native에서 기존 WebView와 하단 탭을 좌우로 밀며 표시합니다. 넓은 태블릿 앱에서도
데스크톱 사이드 메뉴 대신 앱 헤더와 전체 너비 콘텐츠를 사용합니다. 일반 브라우저와
구형 앱에는 기존 웹 헤더·Drawer·푸시 설정 UI가 유지됩니다.

알림 목록의 설정 버튼은 URL 변경 없이 네이티브 푸시 설정 화면을 엽니다. 뒤의 WebView와
`NativePushController`는 유지되며, 기존 로그인 쿠키로 설정 API를 호출합니다. 네이티브에
전송되는 정보는 공개 프로필·언어·테마·통화·푸시 상태뿐이고 인증 쿠키, 사용자 ID와
푸시 토큰은 포함하지 않습니다. 메뉴 동작은 웹 라우터로 이동하여 작성 중 이탈 확인을
유지합니다. 프로필 수정·회원 탈퇴·로그아웃 확인도 기존 웹 Dialog를 사용합니다.

앱 홈·리더보드·내 활동·북마크·시장 헤더는 메뉴·중앙 로고만 표시하고, 본인 프로필 메인 화면에서는 뒤로가기 버튼을
표시하지 않습니다. 다른 사용자 프로필과 지갑·차단 사용자 관리 등 중첩 화면에서는
뒤로가기를 유지합니다. 앱 알림 페이지는 현재 사용자의 수신 설정 조회가 완료되고 OFF인
경우 설정 안내를 표시합니다. 안내 버튼은 네이티브 설정 화면만 열며 직접 권한을 요청하지
않습니다. 권한 거부·등록 오류가 있어도 설정 안내로 진입할 수 있고, 수신 설정이 ON이거나
조회 중이면 안내를 숨깁니다.

앱의 글쓰기(`/compose`) 화면은 웹 헤더 없이 표시하고, 직접 진입·새로고침 시에도 하단
마이페이지 탭을 활성화합니다. 키보드와 스크롤에 따른 하단 탭 표시 정책은 그대로 유지하며,
포스트 편집 화면은 이 정책 변경에 포함하지 않습니다. 앱 채널 상세의 채널 목록 링크는
포스트 뒤로가기 버튼과 같은 작은 글씨·일반 굵기·보조 텍스트 색상을 사용합니다.

탐색 검색의 사용자·최근검색 결과는 클릭 처리가 끝날 때까지 유지합니다. 터치·펜의
`pointerdown`과 호환 `mousedown`에서 기본 포커스 이동을 막아, 클릭 전에 키보드가 닫히며
결과의 위치가 바뀌는 것을 방지합니다. iOS의 `null`/`body`/`html` blur도 결과 탭 중에는
결과를 제거하지 않습니다. 이동은 기존 Link의 클릭으로 처리하며, 취소·외부 탭·키보드 입력 시 클릭 보호를
해제하여 이후 포커스 이동을 가로막지 않습니다. 입력 회귀는 `node --import tsx --test
app/routes/pages/explore/components/explore-search-form.test.tsx`로 실행합니다.

문서/로그인 세대 UUID와 라우트 키로 이전 화면·계정의 늦은 요청을 거부합니다. 메뉴 표시
중 웹 콘텐츠는 `inert` 및 스크롤 잠금으로 비활성화하며 높이·하단 예약 여백은 변경하지
않습니다. 테마·언어·통화 저장은 성공 응답을 확인한 뒤 완료를 알리고, 10초 후 요청을
취소하여 설정 버튼이 계속 잠기는 것을 방지합니다.

WebApp을 먼저 배포한 뒤 신규 앱을 빌드·배포하면 구형 앱 폴백을 유지할 수 있습니다.
DB/Server 변경은 필요하지 않습니다. 검증 명령:
`node --import tsx --test app/lib/native/native-shell*.test.ts app/routes/layouts/components/header/*.test.ts*`
및 기존 `yarn test:notifications`.

푸시는 새 React Native 앱이 주입하는 `__BOUTLET_PUSH_PROTOCOL__ = 1` 및 토큰을 감춘 `__BOUTLET_PUSH__` 함수가 있는 최상위 WebView 문서에서만 활성화됩니다. 일반 브라우저와 구버전 앱에서는 알림 권한 요청이나 앱 알림 설정을 표시하지 않습니다. `NativePushProvider`가 루트에 한 번 마운트되며 로그인 상태와 웹 UI 언어를 네이티브와 동기화합니다. 인증 쿠키·세션 키·사용자 ID는 네이티브로 보내지 않습니다.

로그인 후 알림 페이지의 **앱 알림 → 알림 켜기**를 누르면 기존 인앱 설정을 유지하면서 지원하는 알림 종류의 모바일 푸시 수신 설정을 켜고, 그때만 OS 권한을 요청합니다. 이미 수신에 동의한 사용자만 권한 요청 없이 토큰을 다시 등록합니다. 권한 거부 시 기기 설정 안내가 나타납니다. OS 설정에서 권한을 변경하고 돌아오면 네이티브의 sync 이벤트로 다시 확인합니다.

네이티브 푸시 설정은 전체 수신이 ON일 때만 코멘트(포스트 댓글·답글), 멘션(포스트·댓글 언급), 채널(생성·가입 요청·승인) 스위치를 표시합니다. 각 분류는 `PATCH /api/notifications/preferences`의 `kinds` 배열로 한 번에 저장하며, 응답으로 확정된 상태만 앱에 전달합니다. 인앱 알림 설정과 다른 분류는 변경하지 않습니다. 모든 분류를 끄면 전체 수신도 OFF가 되고 디바이스 연결을 해제합니다. 전체 스위치를 OFF/ON하면 기존 정책대로 7개 종류를 모두 OFF/ON합니다.

이 변경은 DB 수정 없이 **Server → WebApp → 새 App 빌드** 순서로 반영합니다. 기존 앱은 새 분류 상태를 무시하고, 새 앱은 분류 상태가 없는 기존 WebApp에서는 전체 스위치만 표시합니다.

디바이스 등록·수신 설정·알림 목적지 확인은 WebView의 현재 쿠키로 Server의 `/api/notifications` API를 호출합니다. 등록/설정 변경 시 `expectedUserId`는 쿠키 사용자가 바뀐 늦은 요청을 거부하는 값이며 인증 수단이 아닙니다. 로그아웃·계정 전환은 로컬 목록 세션 reset 이벤트에서 즉시 네이티브 generation을 교체하고 요청을 취소합니다. Server의 로그아웃 API도 기존 세션의 디바이스 연결을 비활성화해야 합니다.

네이티브 `boutlet:push:native` 이벤트는 상태와 최소 알림 식별자만 전달합니다. 포그라운드 수신은 현재 사용자의 알림 목록 및 미읽음 수를 갱신하며 읽음 처리/페이지 이동을 하지 않습니다. 알림 탭은 Server의 소유자·접근 권한 검사를 거친 `/api/notifications/:notificationId/resolve` 응답으로만 이동합니다. 삭제/접근 불가 시 `/notifications`로 이동합니다. 네트워크/일시적 서버 오류는 네이티브의 제한된 재시도 대기에 남깁니다. 푸시 payload의 임의 URL은 사용하지 않습니다.

권한이 거부되거나 푸시를 끄면 디바이스 ID/연결 버전으로 등록을 해제합니다. 새 WebView 문서라 ID가 없는 경우 설치 ID·프로젝트·배포 환경으로 현재 세션 소유 연결을 해제합니다. 이전 사용자 generation의 토큰/알림 응답은 무시합니다.

변경 검증은 `node --import tsx --test app/lib/native/push-*.test.ts app/lib/notifications/push.api.test.ts`와 `node --import tsx scripts/check-locales.ts`를 사용합니다. 전체 `yarn build`에는 DB introspection이 포함되므로 DB 수정 없는 검증에는 사용하지 않습니다. 실제 기기에서 권한 허용/거부/재허용, 로그아웃 및 A→B 전환, 앱 종료 상태의 알림 탭, 포그라운드 수신을 각각 확인하세요.

## 인앱 알림 묶음과 읽기 계약

포스트 언급·댓글·댓글 언급·답글은 같은 수신자와 대상, 템플릿의 이벤트를 서버에서 고정 5분 동안 같은 알림 ID로 묶습니다. 채널 알림은 개별 항목으로 표시합니다. 묶음의 `bundleCount`는 총 이벤트 수이며 `bundleVersion - readVersion`은 새 이벤트 수입니다. 읽은 묶음에 이벤트가 추가되면 같은 ID가 다시 `UNREAD`가 되고, 최근 작성자·미리보기·`lastActivityAt`이 갱신됩니다. 화면은 최근 활동 순으로 정렬하고 페이지 사이에 겹친 ID는 최신 버전을 유지합니다.

개별 읽기는 `/api/notifications/read`에 `notificationIds`와 관찰한 `observations: [{ id, version }]`을 함께 전송합니다. 자동 읽기는 항목이 50% 이상 보이는 상태로 600ms를 유지한 뒤 해당 버전을 전송하며, 같은 ID의 버전이 증가하면 다시 관찰합니다. 모두 읽기는 요청 시작 전에 캡처한 목록/SSE의 서버 시각 `snapshotAsOf`를 `/api/notifications/read/all`의 `{ before }`로 전송합니다. 요청 중 도착한 더 새 버전은 응답 후에도 읽지 않은 상태로 유지합니다.

루트 `NativePushProvider`의 알림 SSE 연결은 `push`와 `upsert`를 모두 ID 기준 교체로 처리합니다. 이벤트 개수로 미읽음 배지를 증가시키지 않고 서버의 `unreadCount`(미읽음 알림 행 수)를 사용합니다. 오래된 메시지/읽기 응답은 최신 버전이나 count snapshot을 덮어쓰지 않으며, count가 없는 기존 메시지는 query 무효화와 count 조회로 보완합니다. 기존 앱 푸시 bridge 및 `NativePushController` 프로토콜은 유지합니다.

검증: `yarn test:notifications`는 묶음 재수신, 읽기 요청과 새 이벤트의 경합, 페이지 중복, 자동 읽기 재관찰, 한·영·일 문구와 기존 앱 푸시 테스트를 실행합니다.
