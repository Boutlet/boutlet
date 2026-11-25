import { SERVICE_SINGLE_LINE_MAX_LENGTH } from './input';
import { registrationTextLimits } from './registration';
import type { ServiceLocale } from './types';

const en = {
  draftSaveFailed: 'Your draft could not be saved.',
  draftDeleteFailed: 'Your draft could not be deleted. Try again.',
  draftDeleteConfirm:
    'The saved registration form will be deleted. This cannot be undone.',
  draftRetry: 'Retry save',
  draftConflict:
    'Your saved draft changed in another tab or device. Reopen this page to use that version. Changes here are unsaved.',
  trials: 'Free trial limits',
  product: 'Service details',
  introduction: 'Service introduction',
  shortDescription: 'Short service description',
  deliverables: 'What buyers receive',
  deliverablesField: 'Deliverables',
  refundPolicyField: 'Seller refund criteria · optional',
  refundPolicyPlaceholder:
    'Explain when a refund is available after delivery. (Optional)',
  descriptionTooLong: `Use at most ${registrationTextLimits.description} characters for the short service description.`,
  deliverablesTooLong: `Use at most ${registrationTextLimits.deliverables} characters for the deliverables.`,
  refundPolicyTooLong: `Use at most ${registrationTextLimits.refundPolicy} characters for the seller refund criteria.`,
  deliverablesPlaceholder:
    'Describe the format, quantity, and contents of one run.\nExample: One Markdown market report with three news summaries and a list of events to watch.',
  permissions: 'Permissions',
  defaultAsset: 'Default payment asset',
  missingDeliverables: 'Describe what the buyer receives for one run.',
  missingIntroduction: 'Add content to the service introduction before continuing.',
  invalidIntroduction: 'Check the introduction and its uploaded media before continuing.',
  blockedWidget: 'This widget cannot be added to a service introduction.',
  introductionTooLarge: 'The introduction exceeds 192 KiB. Shorten it before continuing.',
  editIntroduction: 'Edit introduction',
  previewIntroduction: 'Preview introduction',
  inputs: 'Buyer input',
  api: 'API connection',
  intro: 'The Outlet displays this information to buyers.',
  payout: 'Payout settings',
  poolHint:
    'On approval, this service gets a dedicated curation pool. The payout wallet is fixed at that point.',
  wallet: 'Payout wallet',
  manageWallets: 'Manage wallets',
  settlementFlow:
    'Buyer payments are held in escrow. Once a result is ready, buyers normally have 7 days to request a refund while funds remain in escrow. Payout pauses during a refund review.',
  paymentMethods: 'Payment options',
  paymentAsset: 'Payment asset',
  paymentPrice: 'Price',
  addPaymentAsset: 'Add payment option',
  removePaymentAsset: 'Remove payment option',
  precision: 'Enter up to 3 decimal places.',
  noPaymentAssets: 'Payment options are currently unavailable.',
  exampleName: 'Weekly market brief',
  draftExampleMarkdown:
    '# BTC weekly market brief\n> Illustrative data for the past 7 days.\n\n## Summary\nBTC gained **2.4%**. Trading volume was 12% higher than the previous week.\n\n## What to watch\n- Volume cooled after the midweek high.\n- Check whether volume picks up when price retests that level.',
  namePlaceholder: 'Enter a service name',
  descriptionPlaceholder: 'Enter a description of your service',
  visibilityHelp:
    'Public services appear in the Outlet. Anyone with the link can open an unlisted service. Only you and users you grant access to can open a private service.',
  embedHelp:
    'Choose who can add this service to a post as a paid service block in the post editor after approval. Only me limits embedding to you. Anyone lets users with access to the service embed it. Disabled turns off embedding.',
  next: 'Continue',
  previous: 'Back',
  local: 'Save in this tab',
  localSaved: 'Draft saved in this browser tab.',
  localError: 'Your browser could not save this draft.',
  restored: 'Your draft from this browser tab was restored.',
  schemaHelp: 'Input schema guide',
  schemaIntro: 'Define what buyers enter before running your service.',
  schemaGuide: {
    intro:
      'Use {schema} to define what buyers can enter and which values your service accepts.',
    schemaDefinition:
      'A standard for describing the structure and allowed values of JSON data and checking whether input follows those rules.',
    structureTitle: 'Build the schema',
    structure: [
      'Set the top-level type to "object" and additionalProperties to false. Boutlet accepts only the keys listed under properties.',
      'In properties, define up to 20 fields in a single level. Start each key with an English letter and use only English letters, digits and underscores, up to 64 characters. Use title for the label buyers see.',
      'For any field, add an optional description string next to title. Buyers see it below the field. Use it to explain the expected value, such as “Enter the asset symbol, such as BTC or ETH.”',
      'List mandatory field keys in required. For a service that needs no input, use an empty properties object.',
    ],
    typesTitle: 'Supported field types',
    text: `Without enum, maxLength up to ${SERVICE_SINGLE_LINE_MAX_LENGTH} shows a single-line input and a higher limit shows a multi-line input. Set x-boutlet-control to "input" or "textarea" to choose the control. Set maxLength to an integer from 1 to 10,000. Use minLength to set a minimum length.`,
    choices:
      'Shows a dropdown. Provide 1 to 30 distinct, nonempty strings within maxLength. Each string is both the displayed choice and its submitted value.',
    numbers:
      'Shows a number input. Use integer for whole numbers and number to allow decimals. Set minimum and maximum if needed.',
    checkbox: 'Shows a checkbox for true or false.',
    reference: 'Official JSON Schema guide',
  },
  buyerPreview: 'Buyer form preview',
  noFields: 'This service runs without any input.',
  previewHint:
    'See how the form defined by your input JSON Schema will appear to buyers. Values you enter here stay in the preview.',
  format: 'Format JSON',
  invalidSchemaPreview: 'The input JSON Schema is invalid.',
  resetToExample: 'Reset to example',
  resetSchemaTitle: 'Reset to the example?',
  resetSchemaDescription:
    'This replaces your current input JSON Schema with the default example.',
  resetSchemaConfirm: 'Reset',
  apiHelp: 'Seller API guide',
  apiIntro:
    'Connect the endpoints Boutlet uses to start a job and check its status. Deliver the finished work to the workspace.',
  jwtAuth: 'JWT authentication',
  jwtIntro:
    'Use the Boutlet KID and public key to verify the EdDSA-signed Bearer JWT on execution and status requests.',
  jwtKid: 'Key ID (KID)',
  jwtPublicKey: 'Public key',
  jwtUnavailable:
    'The Boutlet KID and public key are unavailable. Refresh this page to try again.',
  jwtExample: 'JWT authentication example',
  jwtExampleIntro:
    'Set the KID and public key in your server environment. Pass the saved binding to the verifier and call it from the execution and status handlers. Use the separate workspace token to call back into Boutlet.',
  jwtExampleInstall: 'Install the JWT library on your Node.js server.',
  jwtCopyExample: 'Copy example code',
  jwtCopied: 'Copied to clipboard.',
  apiGuide: [
    {
      title: 'Verify Boutlet requests',
      body: 'Verify the EdDSA Bearer JWT using Boutlet’s public key and KID. Check the issuer boutlet, registered audience, validity period, request method and URL, and run identity. Verify bodyHash against the raw POST body or empty GET body. Both requests carry runId in Idempotency-Key.',
    },
    {
      title: 'Accept the workspace job',
      body: 'The execute request uses schemaVersion 2.0. Read input, workspaceId (the runId), and deliveryDeadlineAt. Persist the job by runId before replying 202 accepted. On replay, return the existing job status.',
    },
    {
      title: 'Return the current status',
      body: 'Seller POST and GET responses use schemaVersion 1.0. Include runId, serviceVersionId, status, revision, and updatedAt. Return accepted on admission and running while work continues. Start revision at 1 and increment it when the status changes. Use any refreshed X-Boutlet-Workspace-Token with the existing job.',
    },
    {
      title: 'Save a draft and publish',
      body: 'Match X-Boutlet-Workspace-Origin against your configured Boutlet HTTPS origin. Use X-Boutlet-Workspace-Token as the callback Bearer token. At /api/provider/service-workspaces/{runId}, send POST /progress with STARTED or WORKING, then PUT /draft with the Markdown draft. Send If-Match: "0" for the first draft or use the draftRevision from GET /draft for later writes. Before the deadline, POST /publish with {"revision": n} and If-Match: "n" to make the delivery available to the buyer.',
    },
    {
      title: 'Retry a workspace write',
      body: 'Include an Idempotency-Key on each write. Reuse the key on an identical retry. For HTTP 412, fetch the latest draft, reconcile changes, and retry with its revision and a new key.',
    },
    {
      title: 'Support review tests',
      body: 'Check the signed REVIEW_TEST source and match the POST body source. Review tests use schemaVersion 1.0 requests and responses. Include the Markdown result and usage in a successful GET response. Route external writes and notifications to test destinations. Each version allows up to 50 tests per UTC day.',
    },
  ],
  origin: 'HTTPS origin',
  execute: 'Execution path · POST',
  status: 'Status path · GET',
  audience: 'Token audience',
  apiExample: 'Request and result contract',
  executeNote:
    'Read runId and input from the signed request. Accept the job once per runId.',
  originHelp:
    'Enter the public HTTPS origin only, such as https://api.example.com. Add the endpoint paths in the fields below.',
  executeHelp:
    'Enter a relative path such as /runs. Boutlet sends a POST request with runId and the buyer’s input as JSON.',
  statusHelp:
    'Enter a relative GET path such as /runs/{runId}. Boutlet substitutes the run ID, checks the current status, and can reissue a workspace token.',
  audienceHelp:
    'Use seller: followed by 1–80 letters, digits, hyphens or underscores, such as seller:market-brief. Verify the same value in the token’s aud claim.',
  legacyProviderNotice:
    'The previous connection JSON could not be read. Check the API fields before requesting review.',
  invalidJson: 'Enter valid JSON.',
  schemaFields: 'Check the field types, names and supported schema settings.',
  schemaString:
    'Give each text field a maxLength of 1–10,000 and a compatible minLength.',
  requiredFields: 'required must list names defined under properties.',
  missingInfo: 'Enter the service name and description.',
  badPrice:
    'Choose an available asset for each option and enter a positive price with up to 3 decimal places.',
  missingPayout: 'Select a verified payout wallet.',
  lockedWallet:
    'This service already has a curation pool. Reopen the draft to use its payout wallet.',
  unverifiedLockedWallet:
    'Verify this service’s payout wallet again in your wallet settings before continuing.',
  badTrial:
    'Set both free trial limits to zero, or choose 1–100 per account and 1–1,000 per day.',
  badOrigin: 'Use a public HTTPS domain without a path, query or credentials.',
  badPath: 'Enter relative endpoint paths with valid segments.',
  badStatus: 'Include {runId} in the status path or bind it to a query parameter.',
  badAudience: 'Use seller: followed by 1–80 letters, digits, hyphens or underscores.',
  badBinding: 'Check your seller API binding against the endpoint contract.',
  reviewConfirmTitle: 'Submit this service for review?',
  reviewConfirmDescription:
    'Boutlet will review your service. Once approved, it will be registered.',
  reviewFailed:
    'Your draft was saved. You can retry the review request or open the draft.',
  openDraft: 'Open saved draft',
  noWallet: 'Register and verify a wallet in your wallet settings to register a service.',
  localHint: 'Saves unfinished work for this account until you close this tab.',
};
type Copy = typeof en;
const ko: Copy = {
  draftSaveFailed: '초안을 저장하지 못했어요.',
  draftDeleteFailed: '초안을 삭제하지 못했어요. 다시 시도해 주세요.',
  draftDeleteConfirm:
    '저장된 서비스 등록 초안이 삭제돼요. 삭제한 초안은 복구할 수 없어요.',
  draftRetry: '다시 저장',
  draftConflict:
    '다른 탭이나 기기에서 초안이 변경됐어요. 최근 저장본을 보려면 페이지를 다시 열어 주세요. 이 화면의 변경 내용은 저장되지 않았어요.',
  trials: '무료 체험 설정',
  product: '서비스 정보',
  introduction: '서비스 소개',
  shortDescription: '서비스 간단 소개',
  deliverables: '구매자가 받을 결과물',
  deliverablesField: '결과물 안내',
  refundPolicyField: '판매자 환불 기준 · 선택',
  refundPolicyPlaceholder:
    '결과물 완성 후 어떤 경우에 환불할 수 있는지 설명해 주세요. (선택)',
  descriptionTooLong: `서비스 간단 소개는 ${registrationTextLimits.description}자 이내로 작성해 주세요.`,
  deliverablesTooLong: `결과물 안내는 ${registrationTextLimits.deliverables}자 이내로 작성해 주세요.`,
  refundPolicyTooLong: `판매자 환불 기준은 ${registrationTextLimits.refundPolicy}자 이내로 작성해 주세요.`,
  deliverablesPlaceholder:
    '한 번 이용하면 받을 결과물의 형식, 수량, 포함 내용을 적어 주세요.\n예) 마크다운 시장 분석 리포트 1편. 주요 뉴스 3건 요약과 다음 주 관찰 포인트가 포함돼요.',
  permissions: '권한 설정',
  defaultAsset: '기본 결제 자산',
  missingDeliverables: '한 번 실행했을 때 구매자가 받는 결과물을 입력해 주세요.',
  missingIntroduction: '서비스 소개 내용을 작성해 주세요.',
  invalidIntroduction: '서비스 소개와 첨부 파일의 업로드 상태를 확인해 주세요.',
  blockedWidget: '이 위젯은 서비스 소개에 추가할 수 없어요.',
  introductionTooLarge: '서비스 소개가 192KiB를 초과했어요. 내용을 줄여 주세요.',
  editIntroduction: '소개 편집',
  previewIntroduction: '소개 미리보기',
  inputs: '구매자 입력',
  api: 'API 연결',
  intro: '아울렛에서 구매자에게 보여줄 서비스 정보를 입력해 주세요.',
  payout: '정산 설정',
  poolHint: '서비스가 승인되면 전용 큐레이션 풀이 만들어지고 정산 지갑이 고정돼요.',
  wallet: '정산 받을 지갑',
  manageWallets: '지갑 관리',
  settlementFlow:
    '구매자가 결제하면 금액이 에스크로에 보관돼요. 결과가 준비된 뒤 기본 7일 동안 결제 금액이 에스크로에 남아 있으면 구매자가 환불을 신청할 수 있어요. 환불을 검토하는 동안 정산은 보류돼요.',
  paymentMethods: '결제 수단',
  paymentAsset: '결제 자산',
  paymentPrice: '가격',
  addPaymentAsset: '결제 수단 추가',
  removePaymentAsset: '결제 수단 삭제',
  precision: '소수점 3자리까지 입력할 수 있어요.',
  noPaymentAssets: '현재 선택할 수 있는 결제 자산이 없어요.',
  exampleName: '주간 마켓 브리프',
  draftExampleMarkdown:
    '# BTC 주간 마켓 브리프\n> 최근 7일을 가정한 예시 데이터입니다.\n\n## 한눈에 보기\nBTC는 한 주 동안 **2.4% 상승**했고 거래량은 전주 대비 12% 늘었어요.\n\n## 다음에 확인할 점\n- 주중 고점 이후 거래량이 줄었어요.\n- 같은 가격대를 다시 테스트할 때 거래량이 늘어나는지 확인해 보세요.',
  namePlaceholder: '서비스 이름을 입력해 주세요',
  descriptionPlaceholder: '서비스를 간단히 소개해 주세요',
  visibilityHelp:
    '공개 서비스는 아울렛 목록에 표시돼요. 링크 공개 서비스는 링크를 아는 사람이 열 수 있어요. 비공개 서비스는 판매자와 이용 권한을 받은 사람만 열 수 있어요.',
  embedHelp:
    '승인된 서비스를 포스트 에디터에서 유료 서비스 블록으로 본문에 삽입할 수 있는 사람을 정해요. ‘나만’은 판매자만, ‘모두’는 서비스에 접근할 수 있는 사용자 모두가 삽입할 수 있어요. ‘사용 안 함’을 선택하면 삽입 기능이 꺼져요.',
  next: '다음',
  previous: '이전',
  local: '이 탭에 임시 저장',
  localSaved: '이 브라우저 탭에 임시 저장했어요.',
  localError: '브라우저에 임시 저장하지 못했어요.',
  restored: '이 탭에 저장한 작성 내용을 불러왔어요.',
  schemaHelp: '입력 스키마 작성 가이드',
  schemaIntro: '구매자가 서비스를 실행하기 전에 입력할 항목을 정해 주세요.',
  schemaGuide: {
    intro: '구매자에게 어떤 항목을 보여주고 어떤 값을 받을지 {schema}로 정해요.',
    schemaDefinition:
      'JSON 데이터의 구조와 허용되는 값을 정의하고, 입력값이 그 규칙에 맞는지 확인하는 데 쓰는 표준이에요.',
    structureTitle: '스키마 구성하기',
    structure: [
      '최상위 type은 "object", additionalProperties는 false로 설정하세요. properties에 정의한 항목만 입력으로 받을 수 있어요.',
      'properties에는 항목을 한 단계로 최대 20개까지 정의하세요. 항목 키는 영문자로 시작하고 영문자·숫자·밑줄을 사용해 최대 64자로 작성하세요. 구매자에게 보일 이름은 title에 입력하세요.',
      '각 항목에서 title 옆에 description을 문자열로 추가하면 입력란 아래에 설명이 보여요. “분석할 종목의 심볼을 입력하세요. 예: BTC, ETH”처럼 입력 방법이나 예시를 적으세요. 모든 입력 유형에서 선택 사항이에요.',
      '필수 항목의 키는 required 배열에 넣으세요. 구매자 입력이 필요 없는 서비스라면 properties를 빈 객체로 두세요.',
    ],
    typesTitle: '지원하는 입력 유형',
    text: `enum이 없는 문자열은 maxLength가 ${SERVICE_SINGLE_LINE_MAX_LENGTH}자 이하면 한 줄, 그보다 크면 여러 줄 입력란으로 표시돼요. x-boutlet-control에 "input" 또는 "textarea"를 지정해 입력란을 직접 선택할 수 있어요. maxLength는 1~10,000 사이의 정수이고, 최소 길이는 minLength로 설정할 수 있어요.`,
    choices:
      '선택 목록으로 표시돼요. maxLength 이내의 비어 있지 않은 문자열을 중복 없이 1~30개 넣으세요. 화면에 보이는 선택지가 그대로 입력값으로 전달돼요.',
    numbers:
      '숫자 입력란으로 표시돼요. 정수만 받으려면 integer, 소수도 받으려면 number를 사용하세요. minimum과 maximum으로 범위를 지정할 수 있어요.',
    checkbox: '체크박스로 표시돼요. 값은 true 또는 false예요.',
    reference: 'JSON Schema 공식 가이드',
  },
  buyerPreview: '구매자 입력 양식 미리보기',
  noFields: '구매자 입력 없이 실행하는 서비스예요.',
  previewHint:
    '입력 JSON Schema로 정의한 양식이 구매자에게 어떻게 보이는지 확인할 수 있어요. 여기서 입력한 값은 미리보기에만 사용해요.',
  format: 'JSON 정렬',
  invalidSchemaPreview: '입력 JSON Schema가 올바르지 않아요.',
  resetToExample: '예시로 초기화',
  resetSchemaTitle: '예시로 초기화할까요?',
  resetSchemaDescription: '현재 작성한 입력 JSON Schema를 기본 예시로 바꿔요.',
  resetSchemaConfirm: '초기화',
  apiHelp: '판매자 API 연결 가이드',
  apiIntro:
    'Boutlet이 작업을 요청하고 상태를 확인할 판매자 API를 연결하세요. 완성본은 워크스페이스에 납품해요.',
  jwtAuth: 'JWT 인증',
  jwtIntro:
    'Boutlet의 KID와 공개 키로 실행·조회 요청에 담긴 EdDSA 서명 Bearer JWT를 검증하세요.',
  jwtKid: '키 ID (KID)',
  jwtPublicKey: '공개 키 (Public Key)',
  jwtUnavailable:
    'Boutlet KID와 공개 키를 불러오지 못했어요. 페이지를 새로고침해 다시 시도해 주세요.',
  jwtExample: 'JWT 인증 구현 예시',
  jwtExampleIntro:
    '판매자 서버의 환경변수에 KID와 공개 키를 설정하세요. 실행·조회 핸들러에서 등록한 연결 정보로 JWT를 검증하세요. 워크스페이스로 보내는 요청에는 별도의 쓰기 토큰을 사용해요.',
  jwtExampleInstall: 'Node.js 서버에 JWT 라이브러리를 설치하세요.',
  jwtCopyExample: '예시 코드 복사',
  jwtCopied: '클립보드에 복사했어요.',
  apiGuide: [
    {
      title: 'Boutlet 요청 검증',
      body: 'EdDSA로 서명된 Bearer JWT를 Boutlet 공개 키와 KID로 검증하세요. 발급자 boutlet, 등록한 audience, 유효기간, 요청 메서드와 URL, 실행 ID를 확인하세요. bodyHash는 파싱 전 POST 본문 또는 빈 GET 본문으로 검증해요. 두 요청의 Idempotency-Key에는 runId가 들어와요.',
    },
    {
      title: '워크스페이스 작업 접수',
      body: '실행 요청은 schemaVersion 2.0이에요. input, workspaceId(runId와 동일), deliveryDeadlineAt을 확인하세요. runId로 작업을 저장한 뒤 HTTP 202와 accepted 상태를 반환하세요. 같은 요청이 다시 오면 기존 작업의 상태를 반환하세요.',
    },
    {
      title: '최신 작업 상태 반환',
      body: '판매자의 POST·GET 응답은 schemaVersion 1.0이며 runId, serviceVersionId, status, revision, updatedAt을 포함해요. 접수 시 accepted, 작업 중에는 running을 반환하세요. revision은 1부터 시작하는 정수로 상태가 바뀔 때 올리세요. 상태 조회로 새 X-Boutlet-Workspace-Token을 받으면 같은 작업에 적용하세요.',
    },
    {
      title: '초안 저장과 최종 게시',
      body: 'X-Boutlet-Workspace-Origin이 미리 설정한 Boutlet HTTPS 원점과 일치하는지 확인하세요. 이 원점의 /api/provider/service-workspaces/{runId}로 콜백을 보내요. 콜백의 Bearer에는 X-Boutlet-Workspace-Token을 사용해요. POST /progress로 STARTED 또는 WORKING을 알리고 PUT /draft로 마크다운 초안을 저장하세요. 첫 초안에는 If-Match: "0", 이후에는 GET /draft의 최신 draftRevision을 사용하세요. 기한 전에 POST /publish에 {"revision": n}과 If-Match: "n"을 보내면 구매자에게 결과물이 공개돼요.',
    },
    {
      title: '쓰기 요청 재시도',
      body: '모든 쓰기 요청에 Idempotency-Key를 보내세요. 요청을 그대로 재시도할 때 같은 키를 사용하세요. 초안 리비전 충돌로 HTTP 412를 받으면 최신 초안을 조회해 변경 내용을 반영하고, 최신 리비전과 새 키로 다시 보내세요.',
    },
    {
      title: 'Boutlet 검토 테스트 처리',
      body: '서명된 토큰의 source가 REVIEW_TEST인지 확인하고 POST 본문의 source와 대조하세요. 검토 테스트 요청과 응답은 schemaVersion 1.0이에요. 작업이 끝나면 GET 응답에 마크다운 result와 usage를 담으세요. 알림과 외부 데이터 쓰기는 테스트 대상으로 연결하세요. 검토 테스트는 버전당 UTC 하루 최대 50회예요.',
    },
  ],
  origin: 'HTTPS 도메인',
  execute: '실행 요청 경로 · POST',
  status: '상태 조회 경로 · GET',
  audience: '토큰 대상 (audience)',
  apiExample: '요청·결과 규약',
  executeNote: '요청의 runId와 input을 읽고 같은 runId는 한 번만 실행하세요.',
  originHelp:
    'https://api.example.com처럼 외부에서 접속할 수 있는 HTTPS 도메인만 입력하세요. 엔드포인트 경로는 아래 필드에 따로 입력해요.',
  executeHelp:
    '/runs처럼 슬래시로 시작하는 상대 경로를 입력하세요. Boutlet이 runId와 구매자의 입력값을 담은 JSON을 POST로 전송해요.',
  statusHelp:
    '/runs/{runId}처럼 실행 ID가 들어갈 자리를 포함한 GET 상대 경로를 입력하세요. Boutlet이 실행 ID를 채워 상태를 조회하고 워크스페이스 권한 토큰을 갱신해요.',
  audienceHelp:
    'seller:market-brief처럼 seller: 뒤에 영문, 숫자, 하이픈, 밑줄을 1~80자로 입력하세요. 판매자 서버에서 토큰의 aud가 이 값과 같은지 확인하세요.',
  legacyProviderNotice:
    '이전 연결 JSON을 읽을 수 없어요. 검토를 요청하기 전에 아래 API 필드를 확인해 주세요.',
  invalidJson: 'JSON 문법을 확인해 주세요.',
  schemaFields: '필드 이름, 자료형과 지원하는 스키마 설정을 확인해 주세요.',
  schemaString:
    '문자열 필드의 maxLength를 1~10,000으로 입력하고 minLength를 확인해 주세요.',
  requiredFields: 'required에는 properties에 정의한 필드 이름을 넣어 주세요.',
  missingInfo: '서비스 이름과 소개를 모두 입력해 주세요.',
  badPrice:
    '결제 수단마다 사용 가능한 자산을 고르고 0보다 큰 가격을 소수점 3자리 이내로 입력해 주세요.',
  missingPayout: '본인 인증을 마친 정산 지갑을 선택해 주세요.',
  lockedWallet: '서비스의 정산 지갑이 이미 확정됐어요. 초안을 다시 열어 확인해 주세요.',
  unverifiedLockedWallet:
    '계속하려면 지갑 관리에서 이 서비스의 정산 지갑을 다시 인증해 주세요.',
  badTrial:
    '무료 체험을 끄려면 두 값을 모두 0으로, 제공하려면 계정당 1~100회, 하루 1~1,000회로 설정하세요.',
  badOrigin: '경로, 쿼리, 인증 정보가 없는 공개 HTTPS 도메인을 입력해 주세요.',
  badPath: '판매자 서버의 올바른 상대 경로를 입력해 주세요.',
  badStatus: '상태 조회 경로에 {runId}를 넣거나 쿼리에 runId를 연결해 주세요.',
  badAudience: 'seller: 뒤에 영문, 숫자, 하이픈, 밑줄로 1~80자를 입력해 주세요.',
  badBinding: '판매자 API 연결 JSON의 경로와 인증 규약을 확인해 주세요.',
  reviewConfirmTitle: '서비스 검토를 요청할까요?',
  reviewConfirmDescription: 'Boutlet에서 서비스를 검토하고, 승인되면 서비스가 등록돼요.',
  reviewFailed:
    '초안은 저장했어요. 검토 요청을 다시 시도하거나 저장된 초안을 열어 주세요.',
  openDraft: '저장된 초안 열기',
  noWallet: '서비스를 등록하려면 지갑 관리에서 지갑을 등록하고 본인 인증을 마쳐 주세요.',
  localHint: '이 계정의 작성 내용을 탭을 닫을 때까지 저장해요.',
};
const ja: Copy = {
  draftSaveFailed: '下書きを保存できませんでした。',
  draftDeleteFailed: '下書きを削除できませんでした。もう一度お試しください。',
  draftDeleteConfirm:
    '保存したサービス登録の下書きを削除します。削除後は元に戻せません。',
  draftRetry: '保存を再試行',
  draftConflict:
    '別のタブや端末で下書きが変更されました。保存済みの内容を開くにはページを開き直してください。この画面の変更は未保存です。',
  trials: '無料体験の設定',
  product: 'サービス情報',
  introduction: 'サービス紹介',
  shortDescription: 'サービスの短い説明',
  deliverables: '購入者が受け取るもの',
  deliverablesField: '納品物の案内',
  refundPolicyField: '販売者の返金基準・任意',
  refundPolicyPlaceholder:
    '納品後、どのような場合に返金できるかを記入してください。（任意）',
  descriptionTooLong: `サービスの短い説明は${registrationTextLimits.description}文字以内で入力してください。`,
  deliverablesTooLong: `納品物の案内は${registrationTextLimits.deliverables}文字以内で入力してください。`,
  refundPolicyTooLong: `販売者の返金基準は${registrationTextLimits.refundPolicy}文字以内で入力してください。`,
  deliverablesPlaceholder:
    '1回の利用で受け取れるものの形式、数量、内容を記入してください。\n例）Markdown形式の市場分析レポート1本。主なニュース3件の要約と来週の注目点を含みます。',
  permissions: '権限設定',
  defaultAsset: '既定の決済資産',
  missingDeliverables: '1回の実行で購入者が受け取る成果物を入力してください。',
  missingIntroduction: 'サービスの紹介内容を入力してください。',
  invalidIntroduction: 'サービス紹介と添付ファイルのアップロード状態を確認してください。',
  blockedWidget: 'このウィジェットはサービス紹介に追加できません。',
  introductionTooLarge: 'サービス紹介が192 KiBを超えています。内容を短くしてください。',
  editIntroduction: '紹介を編集',
  previewIntroduction: '紹介をプレビュー',
  inputs: '購入者の入力',
  api: 'API連携',
  intro: 'アウトレットで購入者に表示するサービス情報を入力してください。',
  payout: '売上の受取設定',
  poolHint:
    '承認時にこのサービス専用のキュレーションプールが作成され、受取ウォレットが確定します。',
  wallet: '受取ウォレット',
  manageWallets: 'ウォレット管理',
  settlementFlow:
    '購入者の支払額はエスクローに保管されます。結果が用意されてから通常7日間、支払額がエスクローにある間は購入者が返金を申請できます。返金の審査中は精算を保留します。',
  paymentMethods: '支払い方法',
  paymentAsset: '決済資産',
  paymentPrice: '価格',
  addPaymentAsset: '支払い方法を追加',
  removePaymentAsset: '支払い方法を削除',
  precision: '小数点以下3桁まで入力できます。',
  noPaymentAssets: '現在利用できる決済資産はありません。',
  exampleName: '週間マーケットレポート',
  draftExampleMarkdown:
    '# BTC週間マーケットレポート\n> 過去7日間を想定したサンプルデータです。\n\n## 概要\nBTCは週間で**2.4%上昇**し、取引量は前週比12%増加しました。\n\n## 確認するポイント\n- 週半ばの高値以降は取引量が減りました。\n- 同じ価格帯を再び試す際に取引量が増えるかを確認します。',
  namePlaceholder: 'サービス名を入力してください',
  descriptionPlaceholder: 'サービスの説明を入力してください',
  visibilityHelp:
    '公開サービスはアウトレットの一覧に表示されます。リンク公開のサービスはリンクを知っている人が開けます。非公開のサービスは販売者と利用を許可された人だけが開けます。',
  embedHelp:
    '承認されたサービスを投稿エディターで有料サービスブロックとして本文に追加できる人を設定します。「自分のみ」では販売者だけが、「全員」ではサービスにアクセスできるユーザー全員が埋め込めます。「無効」を選ぶと埋め込み機能がオフになります。',
  next: '次へ',
  previous: '戻る',
  local: 'このタブに一時保存',
  localSaved: 'このタブに一時保存しました。',
  localError: 'ブラウザーに一時保存できませんでした。',
  restored: 'このタブに保存した下書きを復元しました。',
  schemaHelp: '入力スキーマのガイド',
  schemaIntro: 'サービスを実行する前に購入者が入力する項目を設定してください。',
  schemaGuide: {
    intro: '購入者に表示する項目と受け付ける値を{schema}で定義します。',
    schemaDefinition:
      'JSONデータの構造と許可する値を定義し、入力がそのルールに合っているかを確認するための標準です。',
    structureTitle: 'スキーマの構成',
    structure: [
      '最上位のtypeは"object"、additionalPropertiesはfalseに設定してください。propertiesで定義した項目だけを受け付けます。',
      'propertiesには階層を分けずに最大20項目を定義します。項目キーは英字で始め、英数字とアンダースコアで64文字以内にしてください。購入者に表示する項目名はtitleに指定します。',
      '各項目のtitleと並べて、任意の文字列descriptionを指定できます。すべての入力タイプで項目の下に説明が表示されます。「BTCやETHなどの銘柄シンボルを入力してください」のように、入力方法や例を書いてください。',
      '必須項目のキーはrequired配列に入れます。購入者の入力が不要なサービスでは、propertiesを空のオブジェクトにしてください。',
    ],
    typesTitle: '対応する入力タイプ',
    text: `enumのない文字列は、maxLengthが${SERVICE_SINGLE_LINE_MAX_LENGTH}文字以下なら1行、それを超えると複数行の入力欄になります。x-boutlet-controlに"input"または"textarea"を指定すると、入力欄を選べます。maxLengthは1〜10,000の整数を指定し、最小文字数はminLengthで設定できます。`,
    choices:
      '選択リストが表示されます。maxLength以内の空でない文字列を、重複なく1〜30個指定してください。表示した選択肢がそのまま入力値になります。',
    numbers:
      '数値入力欄が表示されます。整数のみの場合はinteger、小数も許可する場合はnumberを使います。minimumとmaximumで範囲を設定できます。',
    checkbox: 'チェックボックスでtrueまたはfalseを指定します。',
    reference: 'JSON Schemaの公式ガイド',
  },
  buyerPreview: '購入者の入力フォームのプレビュー',
  noFields: '購入者の入力なしで実行できます。',
  previewHint:
    '入力JSON Schemaで定義したフォームが購入者にどう表示されるかを確認できます。ここで入力した値はプレビューだけで使われます。',
  format: 'JSONを整形',
  invalidSchemaPreview: '入力JSON Schemaが無効です。',
  resetToExample: '例にリセット',
  resetSchemaTitle: '例にリセットしますか？',
  resetSchemaDescription: '現在の入力JSON Schemaを既定の例に置き換えます。',
  resetSchemaConfirm: 'リセット',
  apiHelp: '販売者APIの接続ガイド',
  apiIntro:
    'Boutletがジョブを開始し、状態を確認するAPIを接続してください。完成版はワークスペースに納品します。',
  jwtAuth: 'JWT認証',
  jwtIntro:
    '実行・照会リクエストのBearer JWTを、BoutletのKIDと公開鍵で検証してください。署名アルゴリズムはEdDSAです。',
  jwtKid: 'キーID (KID)',
  jwtPublicKey: '公開鍵',
  jwtUnavailable:
    'BoutletのKIDと公開鍵を読み込めませんでした。ページを再読み込みして、もう一度お試しください。',
  jwtExample: 'JWT認証の実装例',
  jwtExampleIntro:
    '販売者サーバーの環境変数にKIDと公開鍵を設定します。実行・照会ハンドラーで登録済みの接続情報を使ってJWTを検証します。ワークスペースへのリクエストには別の書き込みトークンを使用します。',
  jwtExampleInstall: 'Node.jsサーバーにJWTライブラリをインストールしてください。',
  jwtCopyExample: 'サンプルコードをコピー',
  jwtCopied: 'クリップボードにコピーしました。',
  apiGuide: [
    {
      title: 'Boutletからのリクエストを検証する',
      body: 'EdDSA署名付きBearer JWTをBoutletの公開鍵とKIDで検証します。発行者boutlet、登録済みのaudience、有効期限、メソッド、URL、実行IDを確認してください。bodyHashは加工前のPOST本文、または空のGET本文で検証します。両方のIdempotency-KeyにrunIdが入ります。',
    },
    {
      title: 'ワークスペースの依頼を受け付ける',
      body: '実行リクエストはschemaVersion 2.0です。input、workspaceId（runIdと同じ値）、deliveryDeadlineAtを確認してください。runIdでジョブを永続化してからHTTP 202とacceptedを返します。再送時は既存ジョブの状態を返してください。',
    },
    {
      title: '最新の状態を返す',
      body: '販売者のPOST・GETレスポンスはschemaVersion 1.0で、runId、serviceVersionId、status、revision、updatedAtを含めます。受付時はaccepted、処理中はrunningを返してください。revisionは1から始め、状態が変わった際に増やします。照会で新しいX-Boutlet-Workspace-Tokenを受け取ったら同じジョブで使用します。',
    },
    {
      title: '下書きを保存して公開する',
      body: 'X-Boutlet-Workspace-Originが事前に設定したBoutletのHTTPSオリジンと一致することを確認し、その/api/provider/service-workspaces/{runId}にコールバックを送ります。コールバックのBearerにはX-Boutlet-Workspace-Tokenを指定します。POST /progressでSTARTEDまたはWORKINGを通知し、PUT /draftでMarkdownの下書きを保存します。最初はIf-Match: "0"、以降はGET /draftの最新draftRevisionを指定してください。期限までに{"revision": n}とIf-Match: "n"をPOST /publishに送ると、購入者が成果物を確認できます。',
    },
    {
      title: '書き込みを再試行する',
      body: '書き込みにはIdempotency-Keyを付けます。同じリクエストの再送時は同じキーを使用してください。リビジョンの競合でHTTP 412になった場合は、最新の下書きを取得し、変更を反映して最新のリビジョンと新しいキーで再送します。',
    },
    {
      title: 'Boutletの審査テストに対応する',
      body: '署名済みトークンのsourceがREVIEW_TESTであることを確認し、POST本文のsourceと照合します。審査テストのリクエストとレスポンスはschemaVersion 1.0です。完了時のGETレスポンスにMarkdownのresultとusageを含めます。通知や外部への書き込みはテスト先に送ってください。テストはバージョンごとにUTCで1日最大50回です。',
    },
  ],
  origin: 'HTTPSドメイン',
  execute: '実行パス · POST',
  status: '状態の取得パス · GET',
  audience: 'トークンの対象 (audience)',
  apiExample: 'リクエストと結果の仕様',
  executeNote: 'リクエストのrunIdとinputを読み、同じrunIdにつき1回だけ実行します。',
  originHelp:
    'https://api.example.comのように、外部からアクセスできるHTTPSドメインを入力します。各エンドポイントのパスは下の項目に入力します。',
  executeHelp:
    '/runsのようにスラッシュで始まる相対パスを入力します。BoutletはrunIdと購入者の入力値を含むJSONをPOSTで送信します。',
  statusHelp:
    '/runs/{runId}のように、実行IDの位置を含むGETの相対パスを入力します。Boutletが実行IDを入れて状態を取得し、ワークスペースの権限トークンを更新します。',
  audienceHelp:
    'seller:market-briefのように、seller:の後に英数字、ハイフン、アンダースコアを1〜80文字で入力します。販売者サーバーでJWTのaudがこの値と一致することを確認してください。',
  legacyProviderNotice:
    '以前の接続JSONを読み取れませんでした。審査を申請する前に下のAPI項目を確認してください。',
  invalidJson: 'JSONの構文を確認してください。',
  schemaFields: '項目名、型、対応するスキーマ設定を確認してください。',
  schemaString: '文字列のmaxLengthを1〜10,000で設定し、minLengthを確認してください。',
  requiredFields: 'requiredにはpropertiesで定義した項目名を指定してください。',
  missingInfo: 'サービス名と説明を入力してください。',
  badPrice:
    '支払い方法ごとに利用可能な資産を選び、0より大きい価格を小数点以下3桁以内で入力してください。',
  missingPayout: '認証済みの受取ウォレットを選択してください。',
  lockedWallet:
    '受取ウォレットがすでに確定しています。下書きを開き直して確認してください。',
  unverifiedLockedWallet:
    '続けるには、ウォレット管理でこのサービスの受取ウォレットを再認証してください。',
  badTrial:
    '無料体験を無効にするには両方を0に、有効にするにはアカウントあたり1〜100回、1日1〜1,000回に設定してください。',
  badOrigin: 'パス、クエリ、認証情報を含まない公開HTTPSドメインを指定してください。',
  badPath: '有効な相対パスを指定してください。',
  badStatus: '状態取得パスに{runId}を含めるか、クエリにrunIdを指定してください。',
  badAudience:
    'seller: の後に英数字、ハイフン、アンダースコアを1〜80文字で指定してください。',
  badBinding: 'API接続のJSONと認証設定を確認してください。',
  reviewConfirmTitle: 'サービスの審査を申請しますか？',
  reviewConfirmDescription: 'Boutletがサービスを審査し、承認されると登録されます。',
  reviewFailed:
    '下書きを保存しました。審査申請を再試行するか、保存した下書きを開いてください。',
  openDraft: '保存した下書きを開く',
  noWallet:
    'サービスを登録するには、ウォレット管理でウォレットを登録し、認証を完了してください。',
  localHint: '入力内容をこのアカウントのタブを閉じるまで保存します。',
};
export const registrationCopy = (locale: ServiceLocale) => ({ en, ko, ja })[locale];
