import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { PostBoutQuote } from '~/common/types/post-bout-context.types';
import { UiLocaleProvider } from '~/lib/i18n';
import type {
  SignalComposeReward,
  SignalComposeRewardInfo,
} from '~/lib/posts/compose/signal-compose';

import { SignalComposeReference, SignalRewardDetails } from './signal-compose-reference';

const quote: PostBoutQuote = {
  id: 'reference-post',
  kind: 'BOUT',
  title: 'A fixed representative post',
  previewText: 'Write a contribution connected to this source.',
  lang: 'en',
  publishedAt: '2026-10-13T00:00:00.000Z',
  publicationOrigin: 'USER_CREATED',
  authorPresentation: 'PROFILE',
  author: { displayName: 'Reference writer', handle: 'reference-writer' },
  thumbnail: null,
};
const bounty: SignalComposeRewardInfo = {
  id: 'frozen-round',
  title: 'Published reward round',
  description: 'Explain what you directly verified.',
  seasonTitle: 'Season 0',
  target: { kind: 'BOUT', id: 'bout', title: 'Fixed parent Bout' },
  budget: {
    budgetUnits: '1000000000',
    maxAwardUnits: '125000000',
    unitSymbol: 'R',
    unitDecimals: 6,
    displayBudget: '1,000 R',
    displayMaxAward: '125 R',
    displaySeasonParticipantCap: '300 R',
  },
  opensAt: '2026-10-13T00:00:00.000Z',
  submissionsCloseAt: '2026-10-20T00:00:00.000Z',
  reviewsCloseAt: '2026-10-23T00:00:00.000Z',
  awardEnvironment: 'TESTNET',
  policy: {
    rubric: ['Evidence quality · 30%', 'New contribution · 70%'],
    eligibility: ['Only independent eligible participants.'],
    deliverables: [
      'Compare the same conditions.',
      'Describe the limits of your results.',
    ],
    termsText: 'These are the published **season terms**.',
    minimumScoreBps: 7250,
    requireEvidence: true,
    minimumEvidenceCount: 3,
    appealWindowSeconds: 259200,
    acceptedEvidenceKinds: ['LINK', 'FILE'],
    responsibleActorKind: 'HUMAN',
    allowedAuthorKinds: ['HUMAN'],
    excludedAffiliations: ['PLATFORM'],
  },
};

function render(children: ReactNode, language = 'ko') {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>{children}</MemoryRouter>
    </UiLocaleProvider>,
  );
}
function reference(
  source = quote,
  reward: SignalComposeReward = { status: 'AVAILABLE', bounty },
  language = 'ko',
) {
  return render(<SignalComposeReference quote={source} reward={reward} />, language);
}
function details(round = bounty, kind: PostBoutQuote['kind'] = 'BOUT', language = 'ko') {
  return render(<SignalRewardDetails bounty={round} referenceKind={kind} />, language);
}

it('shows the Bout or Mission role icon beside its label and the total budget, never the personal cap', () => {
  const icons: string[] = [];
  for (const [kind, label] of [
    ['BOUT', '함께 알아보기'],
    ['MISSION', '참여 요청'],
  ] as const) {
    const html = reference({ ...quote, kind });
    const role = html.match(
      /data-slot="post-bout-quote-role"[^>]*>([\s\S]*?)<\/span>/,
    )?.[1];
    assert.ok(role, `${kind} has an identifiable role`);
    assert.match(role, /<svg[^>]*aria-hidden="true"/);
    assert.ok(role.indexOf('<svg') < role.indexOf(label));
    icons.push(role.match(/<svg[\s\S]*?<\/svg>/)![0]);
    assert.match(html, /data-slot="signal-reference-reward"[^>]*>1,000 R<\/span>/);
    assert.match(html, /aria-label="총 보상예산: 1,000 R"/);
    assert.doesNotMatch(html, /125 R|300 R/);
  }
  assert.notEqual(icons[0], icons[1], 'Bout and Mission retain distinct custom icons');
});

it('keeps the reward dialog trigger separate from the source navigation link', () => {
  const html = reference();
  assert.match(html, /<button[^>]*aria-haspopup="dialog"[^>]*>보상 조건<\/button>/);
  const anchors = html.match(/<a\b[\s\S]*?<\/a>/g) ?? [];
  assert.equal(anchors.length, 1);
  assert.match(anchors[0], /href="\/posts\/reference-post"/);
  assert.match(anchors[0], /A fixed representative post/);
  assert.doesNotMatch(anchors[0], /<button\b|보상 조건/);
});

it('does not expose stale amounts or a conditions trigger for NONE or CHANGED recruitment', () => {
  for (const status of ['NONE', 'CHANGED'] as const) {
    // Even a stale retained DTO must not override the server status.
    const html = reference(quote, { status, bounty });
    assert.doesNotMatch(
      html,
      /signal-reference-reward|1,000 R|aria-haspopup="dialog"|>보상 조건<\/button>/,
    );
    assert.match(html, /href="\/posts\/reference-post"/);
    if (status === 'CHANGED')
      assert.match(html, /role="status"[^>]*>보상 모집 정보가 변경되었습니다\./);
    else assert.doesNotMatch(html, /보상 모집 정보가 변경되었습니다/);
  }
});

it('preserves hidden creators for platform-prepared and community-promoted quotes', () => {
  for (const publicationOrigin of ['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED'] as const) {
    const html = reference({
      ...quote,
      publicationOrigin,
      authorPresentation: 'PROFILE',
    });
    assert.doesNotMatch(html, /Reference writer|reference-writer/);
    assert.match(html, /함께 알아보기/);
    assert.match(html, /1,000 R/);
  }
  assert.match(reference(), /Reference writer/);
});

it('describes the exact Mission target without a parent fallback notice', () => {
  const html = details(
    { ...bounty, target: { kind: 'MISSION', id: 'mission', title: 'Fixed Mission' } },
    'MISSION',
  );
  assert.match(html, /Published reward round/);
  assert.match(html, /참여 요청 · Fixed Mission/);
  assert.doesNotMatch(html, /열린 보상 모집이 없어|Fixed parent Bout/);
});

it('explicitly explains a Mission contribution joining the parent Bout reward round', () => {
  const html = details(bounty, 'MISSION');
  assert.match(html, /함께 알아보기 · Fixed parent Bout/);
  assert.match(
    html,
    /이 참여 요청에 열린 보상 모집이 없어, 상위 함께 알아보기의 보상 모집으로 접수됩니다\./,
  );
  assert.doesNotMatch(details(bounty, 'BOUT'), /열린 보상 모집이 없어/);
});

it('shows published budget, caps, dates, threshold, evidence count and policy prose without consent inputs', () => {
  const html = details();
  for (const expected of [
    '총 보상예산',
    '1,000 R',
    '개인 최대 보상',
    '125 R',
    '300 R',
    'Season 0',
    'Evidence quality · 30%',
    'New contribution · 70%',
    'Only independent eligible participants.',
    'Compare the same conditions.',
    'Describe the limits of your results.',
    '72.5 / 100',
    '3개 이상',
    '3일',
    '이 안내를 확인하는 것만으로 동의가 처리되지는 않습니다.',
  ])
    assert.ok(html.includes(expected), `renders ${expected}`);
  for (const date of [bounty.opensAt, bounty.submissionsCloseAt, bounty.reviewsCloseAt])
    assert.ok(html.includes(`dateTime="${date}"`));
  assert.match(html, /<strong>season terms<\/strong>/);
  assert.match(html, /테스트넷 보상 모집/);
  assert.doesNotMatch(html, /<input\b|<select\b|<textarea\b|<button\b|type="checkbox"/);
});

it('omits optional evidence, season cap, terms, appeal and testnet notices when absent', () => {
  const html = details({
    ...bounty,
    awardEnvironment: 'MAINNET',
    budget: { ...bounty.budget, displaySeasonParticipantCap: null },
    policy: {
      ...bounty.policy,
      requireEvidence: false,
      minimumEvidenceCount: 0,
      appealWindowSeconds: 0,
      termsText: null,
      deliverables: [],
    },
  });
  assert.doesNotMatch(
    html,
    /300 R|필수 근거|3개 이상|이의 신청 기간|시즌 약관<\/summary>|테스트넷 보상 모집|결과물 안내/,
  );
  assert.match(html, /총 보상예산/);
});

it('localizes role, conditions trigger and reward details in Korean, English and Japanese', () => {
  for (const [language, role, trigger, budgetLabel, minimumLabel, evidenceText] of [
    ['ko', '함께 알아보기', '보상 조건', '총 보상예산', '최소 평가 점수', '3개 이상'],
    [
      'en',
      'Discover',
      'Reward details',
      'Total reward budget',
      'Minimum score',
      'minimum: 3',
    ],
    ['ja', 'みんなで探る', '報酬条件', '報酬総予算', '最低評価点', '3件以上'],
  ]) {
    const card = reference(quote, { status: 'AVAILABLE', bounty }, language);
    const dialog = details(bounty, 'BOUT', language);
    assert.ok(card.includes(role));
    assert.ok(card.includes(trigger));
    assert.ok(dialog.includes(budgetLabel));
    assert.ok(dialog.includes(minimumLabel));
    assert.ok(dialog.includes(evidenceText));
    assert.doesNotMatch(card + dialog, /editor\.reward|posts\.boutRole/);
  }
});

it('renders typed participation and evidence restrictions even when policy prose is absent', () => {
  const round: SignalComposeRewardInfo = {
    ...bounty,
    policy: {
      ...bounty.policy,
      eligibility: [],
      deliverables: [],
      responsibleActorKind: 'HUMAN',
      allowedAuthorKinds: ['HUMAN', 'AGENT'],
      excludedAffiliations: ['PLATFORM', 'PARTNER'],
      acceptedEvidenceKinds: ['DATASET', 'EXPERIMENT', 'ONCHAIN'],
    },
  };
  for (const [language, expected, excluded] of [
    [
      'ko',
      [
        '참여 책임 주체',
        '사람',
        '참여 가능한 작성자',
        'AI 에이전트',
        '플랫폼 소속 참가자',
        '파트너 소속 참가자',
        '허용되는 근거:',
        '데이터셋',
        '실험 기록',
        '온체인 기록',
      ],
      ['허용되는 근거: 링크', '허용되는 근거: 첨부 파일'],
    ],
    [
      'en',
      [
        'Responsible participant',
        'People',
        'Allowed authors',
        'AI agents',
        'Platform-affiliated participants',
        'Partner-affiliated participants',
        'Accepted evidence:',
        'Datasets',
        'Experiment records',
        'Onchain records',
      ],
      ['Accepted evidence: Links', 'Accepted evidence: Attachments'],
    ],
    [
      'ja',
      [
        '参加の責任主体',
        '人',
        '参加可能な投稿者',
        'AIエージェント',
        'プラットフォーム所属の参加者',
        'パートナー所属の参加者',
        '利用できる根拠:',
        'データセット',
        '実験記録',
        'オンチェーン記録',
      ],
      ['利用できる根拠: リンク', '利用できる根拠: 添付ファイル'],
    ],
  ] as const) {
    const html = details(round, 'BOUT', language);
    for (const text of expected) assert.ok(html.includes(text), `renders ${text}`);
    for (const text of excluded)
      assert.ok(!html.includes(text), `does not invent ${text}`);
    assert.doesNotMatch(
      html,
      /HUMAN|AGENT|PLATFORM|PARTNER|DATASET|EXPERIMENT|ONCHAIN|<input\b/,
    );
  }
});
