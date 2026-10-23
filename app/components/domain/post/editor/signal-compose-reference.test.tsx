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

const activeSnapshot = Date.parse('2026-10-19T00:00:00.000Z');
const closedSnapshot = Date.parse('2026-10-20T00:00:00.000Z');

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
  season: {
    description: 'Explore experiences and share what you learned.',
    status: 'ACTIVE',
    startsAt: '2026-10-01T00:00:00.000Z',
    submissionsEndAt: '2026-10-30T00:00:00.000Z',
    reviewsEndAt: '2026-11-07T00:00:00.000Z',
  },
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
  snapshotAt = activeSnapshot,
) {
  return render(
    <SignalComposeReference quote={source} reward={reward} snapshotAt={snapshotAt} />,
    language,
  );
}
function details(
  round: SignalComposeRewardInfo | null = bounty,
  kind: PostBoutQuote['kind'] = 'BOUT',
  language = 'ko',
  snapshotAt = activeSnapshot,
) {
  return render(
    <SignalRewardDetails bounty={round} referenceKind={kind} snapshotAt={snapshotAt} />,
    language,
  );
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
  assert.match(html, /<button[^>]*aria-haspopup="dialog"[^>]*>보상 안내<\/button>/);
  const anchors = html.match(/<a\b[\s\S]*?<\/a>/g) ?? [];
  assert.equal(anchors.length, 1);
  assert.match(anchors[0], /href="\/posts\/reference-post\/ko"/);
  assert.match(anchors[0], /A fixed representative post/);
  assert.doesNotMatch(anchors[0], /<button\b|보상 안내/);
});

it('opens a localized Bout or Mission from the compose reference without nesting its reward action', () => {
  for (const kind of ['BOUT', 'MISSION'] as const) {
    const source = {
      ...quote,
      kind,
      i18n: {
        title: { ko: '현지화된 연결 포스트' },
        previewText: { ko: '이 주제에 의견을 남겨주세요.' },
      },
    };
    for (const language of ['ko', 'ko-KR']) {
      const html = reference(source, { status: 'AVAILABLE', bounty }, language);
      const anchors = html.match(/<a\b[\s\S]*?<\/a>/g) ?? [];
      assert.equal(anchors.length, 1);
      assert.match(anchors[0], /href="\/posts\/reference-post\/ko"/);
      assert.match(anchors[0], /현지화된 연결 포스트/);
      assert.doesNotMatch(anchors[0], /<button\b|보상 안내/);
      assert.match(html, /<button[^>]*aria-haspopup="dialog"[^>]*>보상 안내<\/button>/);
    }
  }
});

it('does not expose stale amounts or a conditions trigger for NONE or CHANGED recruitment', () => {
  for (const status of ['NONE', 'CHANGED'] as const) {
    // Even a stale retained DTO must not override the server status.
    const html = reference(quote, { status, bounty });
    assert.doesNotMatch(
      html,
      /signal-reference-reward|1,000 R|aria-haspopup="dialog"|>보상 안내<\/button>/,
    );
    assert.match(html, /href="\/posts\/reference-post\/ko"/);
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

it('omits source target details for a Mission reward tied to the referenced Mission', () => {
  const html = details(
    { ...bounty, target: { kind: 'MISSION', id: 'mission', title: 'Fixed Mission' } },
    'MISSION',
  );
  assert.match(html, /1,000 R|125 R/);
  assert.doesNotMatch(
    html,
    />보상 대상<|Fixed Mission|Fixed parent Bout|열린 보상 모집이 없어/,
  );
});

it('preserves the parent-round fallback notice without restoring the removed target section', () => {
  const html = details(bounty, 'MISSION');
  assert.match(
    html,
    /이 참여 요청에 열린 보상 모집이 없어, 상위 함께 알아보기의 보상 모집으로 접수됩니다\./,
  );
  assert.doesNotMatch(html, />보상 대상<|Fixed parent Bout/);
  assert.doesNotMatch(details(bounty, 'BOUT'), /열린 보상 모집이 없어/);
});

it('summarizes budget, personal cap and submission deadline before the collapsed detail sections', () => {
  const html = details();
  for (const expected of [
    '총 보상예산',
    '1,000 R',
    '1인 최대 보상',
    '125 R',
    'Season 0',
    '모집 정보',
    '시즌 약관',
    '300 R',
    '모집 시작',
    '제출 마감',
    '검토 마감',
    '3일',
  ])
    assert.ok(html.includes(expected), `renders ${expected}`);
  const accordions = html.match(/data-slot="accordion"/g) ?? [];
  assert.equal(accordions.length, 1);
  const buttons: string[] = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? [];
  const triggers = buttons.filter((button) =>
    button.includes('data-slot="accordion-trigger"'),
  );
  assert.equal(triggers.length, 3);
  assert.match(triggers[0], /모집 정보/);
  assert.match(triggers[1], /시즌 정보/);
  assert.doesNotMatch(triggers[1], /Season 0/);
  assert.match(triggers[2], /시즌 약관/);
  for (const trigger of triggers) assert.match(trigger, /aria-expanded="false"/);
  const accordionStart = html.indexOf('data-slot="accordion"');
  const summary = html.slice(0, accordionStart);
  const deadline = `dateTime="${bounty.submissionsCloseAt}"`;
  assert.ok(summary.includes('1,000 R'));
  assert.ok(summary.includes('125 R'));
  assert.ok(summary.includes('제출 마감'));
  assert.ok(summary.includes(deadline));
  assert.ok(summary.indexOf('125 R') < summary.indexOf(deadline));
  const recruitmentPanel = html.slice(
    html.indexOf('모집 정보'),
    html.indexOf('시즌 정보'),
  );
  assert.ok(recruitmentPanel.includes('제출 마감'));
  assert.ok(recruitmentPanel.includes(deadline));
  assert.ok(
    recruitmentPanel.indexOf('모집 시작') < recruitmentPanel.indexOf('제출 마감'),
  );
  assert.ok(
    recruitmentPanel.indexOf('제출 마감') < recruitmentPanel.indexOf('검토 마감'),
  );
  assert.equal(html.split(deadline).length - 1, 2);
  assert.ok(html.indexOf('300 R') > html.indexOf('시즌 정보'));
  assert.equal((html.match(/300 R/g) ?? []).length, 1);
  assert.equal((html.match(/data-slot="accordion-panel"/g) ?? []).length, 3);
  assert.match(html, /<strong>season terms<\/strong>/);
  assert.match(html, /테스트넷 보상 모집/);
  assert.doesNotMatch(html, /<input\b|<select\b|<textarea\b|type="checkbox"|<details\b/);
});

it('shows public season description, status and the actual season schedule after recruitment', () => {
  const html = details();
  const seasonPanel = html.slice(html.indexOf('시즌 정보'), html.indexOf('시즌 약관'));
  for (const value of [
    bounty.season!.description!,
    '진행 중',
    '시즌 시작',
    '시즌 제출 마감',
    '시즌 검토 마감',
    '300 R',
  ])
    assert.ok(seasonPanel.includes(value), `season details include ${value}`);
  for (const value of [
    bounty.season!.startsAt,
    bounty.season!.submissionsEndAt,
    bounty.season!.reviewsEndAt,
  ]) {
    assert.ok(seasonPanel.includes(`dateTime="${value}"`));
    assert.ok(!seasonPanel.includes(`>${value}<`), 'season dates use the client locale');
  }
  for (const value of [bounty.opensAt, bounty.submissionsCloseAt, bounty.reviewsCloseAt])
    assert.ok(
      !seasonPanel.includes(`dateTime="${value}"`),
      'recruitment dates are not relabeled as season dates',
    );
});

it('keeps prior responses useful and omits missing season descriptions without fabricating dates', () => {
  const legacy = details({ ...bounty, season: undefined });
  assert.match(legacy, /시즌 정보|Season 0|300 R/);
  assert.doesNotMatch(legacy, /시즌 시작|시즌 제출 마감|시즌 검토 마감|진행 중/);
  const noDescription = details({
    ...bounty,
    season: { ...bounty.season!, description: null },
  });
  assert.doesNotMatch(noDescription, /Explore experiences/);
  assert.match(noDescription, /시즌 시작|진행 중/);
});

it('renders semantic local date labels without exposing raw ISO or a UTC-only explanation', () => {
  const html = details();
  for (const date of [bounty.opensAt, bounty.submissionsCloseAt, bounty.reviewsCloseAt]) {
    assert.ok(html.includes(`dateTime="${date}"`));
    assert.ok(!html.includes(`>${date}<`), 'the visible value is formatted');
  }
  const hint = '시간대 기준: UTC';
  assert.equal(html.split(hint).length - 1, 1);
  assert.ok(html.indexOf(hint) > html.lastIndexOf('data-slot="accordion-panel"'));
});

it('keeps detailed policy fields compact while the participation journey explains rewards', () => {
  const html = details();
  for (const removed of [
    bounty.title,
    bounty.description!,
    '표시 금액은 예산과 한도이며 개인에게 확정된 보상이 아닙니다.',
    '이 안내를 확인하는 것만으로 동의가 처리되지는 않습니다.',
    '>보상 대상<',
    'Fixed parent Bout',
    '참여 조건',
    'Only independent eligible participants.',
    '필수 근거',
    '3개 이상',
    '평가 기준',
    'Evidence quality · 30%',
    'New contribution · 70%',
    '최소 평가 점수',
    '72.5 / 100',
    '결과물 안내',
    'Compare the same conditions.',
    'Describe the limits of your results.',
    '참여 책임 주체',
    '참여 가능한 작성자',
    '허용되는 근거:',
  ])
    assert.ok(!html.includes(removed), `does not render removed detail: ${removed}`);
});

it('omits optional season cap, terms accordion, appeal and testnet notices when absent', () => {
  const html = details({
    ...bounty,
    awardEnvironment: 'MAINNET',
    budget: { ...bounty.budget, displaySeasonParticipantCap: null },
    policy: {
      ...bounty.policy,
      appealWindowSeconds: 0,
      termsText: null,
    },
  });
  assert.doesNotMatch(
    html,
    /300 R|시즌 개인 보상 한도|이의 신청 기간|시즌 약관|테스트넷 보상 모집/,
  );
  assert.equal((html.match(/data-slot="accordion-item"/g) ?? []).length, 2);
  assert.match(html, /Season 0/);
  assert.match(html, /모집 정보/);
  assert.match(html, /총 보상예산/);
});

it('shows only the current UI language season terms, including regional locales and Markdown', () => {
  const termsTextI18n = {
    en: 'English **participation terms**.',
    ja: '日本語の**参加規約**です。',
    ko: '한국어 **참가 약관**입니다.',
  };
  const localizedBounty = {
    ...bounty,
    policy: { ...bounty.policy, termsTextI18n },
  };
  for (const [language, translatedText] of [
    ['en', 'English <strong>participation terms</strong>.'],
    ['en-US', 'English <strong>participation terms</strong>.'],
    ['ja', '日本語の<strong>参加規約</strong>です。'],
    ['ja-JP', '日本語の<strong>参加規約</strong>です。'],
    ['ko', '한국어 <strong>참가 약관</strong>입니다.'],
    ['ko-KR', '한국어 <strong>참가 약관</strong>입니다.'],
  ]) {
    const html = details(localizedBounty, 'BOUT', language);
    assert.ok(html.includes(translatedText), `${language} renders its translation`);
    assert.doesNotMatch(html, /These are the published/);
    for (const text of Object.values(termsTextI18n)) {
      const plainPrefix = text.split('**')[0];
      if (!translatedText.startsWith(plainPrefix))
        assert.ok(!html.includes(plainPrefix), 'other translations remain hidden');
    }
  }
});

it('falls back to original terms when the current translation is absent or blank', () => {
  for (const termsTextI18n of [
    undefined,
    {},
    { en: 'Other-language translation' },
    { ko: '', ja: '別の言語の規約' },
    { ko: ' \n\t ', en: 'Other-language translation' },
  ]) {
    const html = details({
      ...bounty,
      policy: { ...bounty.policy, termsTextI18n },
    });
    assert.match(html, /These are the published <strong>season terms<\/strong>\./);
    assert.doesNotMatch(html, /Other-language translation|別の言語の規約/);
  }
});

it('renders translated terms without an original and omits terms when neither version is available', () => {
  const translatedOnly = {
    ...bounty,
    policy: {
      ...bounty.policy,
      termsText: null,
      termsTextI18n: { ko: '번역된 **참가 약관**' },
    },
  };
  assert.match(details(translatedOnly), /번역된 <strong>참가 약관<\/strong>/);
  assert.doesNotMatch(details(translatedOnly, 'BOUT', 'en'), /Season terms|참가 약관/);
  const blankTranslation = details({
    ...translatedOnly,
    policy: { ...translatedOnly.policy, termsTextI18n: { ko: ' \n ' } },
  });
  assert.doesNotMatch(blankTranslation, /시즌 약관/);
  assert.equal((blankTranslation.match(/data-slot="accordion-item"/g) ?? []).length, 2);
});

it('localizes role, trigger, recruitment and terms in Korean, English and Japanese', () => {
  for (const [language, role, trigger, budgetLabel, recruitmentLabel, termsLabel] of [
    ['ko', '함께 알아보기', '보상 안내', '총 보상예산', '모집 정보', '시즌 약관'],
    [
      'en',
      'Discover',
      'Reward guide',
      'Total reward budget',
      'Recruitment details',
      'Season terms',
    ],
    ['ja', 'みんなで探る', '報酬ガイド', '報酬総予算', '募集情報', 'シーズン規約'],
  ]) {
    const card = reference(quote, { status: 'AVAILABLE', bounty }, language);
    const dialog = details(bounty, 'BOUT', language);
    assert.ok(card.includes(role));
    assert.ok(card.includes(trigger));
    assert.ok(dialog.includes(budgetLabel));
    assert.ok(dialog.includes(recruitmentLabel));
    assert.ok(dialog.includes(termsLabel));
    assert.ok(
      dialog.includes(
        language === 'ko'
          ? '시즌 정보'
          : language === 'ja'
            ? 'シーズン情報'
            : 'Season details',
      ),
    );
    assert.ok(
      dialog.includes(
        language === 'ko' ? '진행 중' : language === 'ja' ? '開催中' : 'Active',
      ),
    );
    assert.doesNotMatch(card + dialog, /editor\.reward|posts\.boutRole/);
    assert.doesNotMatch(
      dialog,
      /Evidence quality|Only independent|minimum: 3|3件以上|3개 이상/,
    );
  }
});

it('explains free participation at the reward deadline and keeps the historical guide accessible', () => {
  const before = reference(
    quote,
    { status: 'AVAILABLE', bounty },
    'ko',
    closedSnapshot - 1,
  );
  assert.match(before, /signal-reference-reward/);
  assert.doesNotMatch(before, /보상 제출은 마감됐어요/);
  const atDeadline = reference(
    quote,
    { status: 'AVAILABLE', bounty },
    'ko',
    closedSnapshot,
  );
  assert.match(atDeadline, /보상 제출은 마감됐어요/);
  assert.match(atDeadline, /참여글은 계속 작성할 수 있어요/);
  assert.match(
    atDeadline,
    /지금 새로 제출하는 참여글은 이번 모집의 보상 대상에 포함되지 않아요/,
  );
  assert.match(atDeadline, /aria-haspopup="dialog"/);
  assert.doesNotMatch(atDeadline, /signal-reference-reward|1,000 R/);
});

it('uses explicit closed recruitment for a fresh composer, including server rendering without a time snapshot', () => {
  const reward: SignalComposeReward = {
    status: 'NONE',
    bounty: null,
    closedBounty: { ...bounty, status: 'CLOSED' },
  };
  const html = render(<SignalComposeReference quote={quote} reward={reward} />);
  assert.match(html, /보상 제출은 마감됐어요/);
  assert.match(html, /참여글은 계속 작성할 수 있어요/);
  assert.match(html, /이번 모집의 보상 대상에 포함되지 않아요/);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.doesNotMatch(html, /signal-reference-reward|1,000 R/);
  assert.doesNotMatch(
    reference(quote, { status: 'NONE', bounty: null }),
    /보상 제출은 마감됐어요/,
  );
});

it('keeps frozen reward context changes visible instead of implying automatic reward migration', () => {
  const html = reference(quote, {
    status: 'CHANGED',
    bounty: null,
    closedBounty: { ...bounty, status: 'CLOSED' },
  });
  assert.match(html, /보상 모집 정보가 변경되었습니다/);
  assert.match(html, /이번 모집의 보상 대상에 포함되지 않아요/);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.doesNotMatch(html, /signal-reference-reward/);
});

it('puts closed-recruitment guidance before historical amounts and protects prior submissions', () => {
  const html = details(bounty, 'BOUT', 'ko', closedSnapshot);
  const notice = html.indexOf('보상 제출은 마감됐어요');
  assert.ok(notice >= 0 && notice < html.indexOf('1,000 R'));
  assert.match(
    html,
    /마감 전에 보상 대상으로 정상 제출한 글에는 기존 심사·보상 기준이 적용돼요/,
  );
  assert.match(html, /이번 모집 보상예산/);
  assert.match(html, /이번 모집 1인 최대 보상/);
  assert.match(html, /1,000 R/);
  assert.match(html, /125 R/);
});

it('does not promise Mission parent-round enrollment after the parent reward deadline', () => {
  const html = details(bounty, 'MISSION', 'ko', closedSnapshot);
  assert.doesNotMatch(html, /보상 모집으로 접수됩니다/);
  assert.match(html, /상위 함께 알아보기/);
  assert.match(html, /보상 제출은 마감됐어요/);
});

it('shows closure when the season ends before the individual round', () => {
  const round = {
    ...bounty,
    submissionsCloseAt: '2026-11-05T00:00:00.000Z',
    season: { ...bounty.season!, submissionsEndAt: '2026-10-19T00:00:00.000Z' },
  };
  assert.match(details(round), /보상 제출은 마감됐어요/);
  assert.doesNotMatch(
    reference(quote, { status: 'AVAILABLE', bounty: round }),
    /signal-reference-reward/,
  );
});

it('localizes the closed-participation explanation in every supported UI language', () => {
  for (const language of ['ko', 'en', 'ja']) {
    const html = details({ ...bounty, status: 'CLOSED' }, 'BOUT', language);
    assert.doesNotMatch(html, /editor\.reward/);
    assert.doesNotMatch(html, /보상 모집으로 접수됩니다/);
    assert.ok(html.indexOf('1,000 R') > 0);
  }
});

it('explains the real reward lifecycle without guaranteeing the maximum or automatic finalization', () => {
  const html = details();
  const journey = html.slice(
    html.indexOf('data-slot="reward-guide-journey"'),
    html.indexOf('data-slot="accordion"'),
  );
  assert.equal((journey.match(/<li /g) ?? []).length, 4);
  for (const phrase of [
    '마감 전에 참여글',
    '잠정 판정과 보상액',
    '개인별 기한',
    '실제 최종 판정',
    '정산 후',
    '자동 확정되지는 않아요',
  ]) {
    assert.ok(journey.includes(phrase), `explains ${phrase}`);
  }
  assert.match(html, /최대 금액이 모든 참여자에게 지급되는 것은 아니에요/);
  assert.match(html, /예산 및 적용 한도/);
  assert.match(html, /검토 마감이 곧 최종 판정이나 보상 정산 완료를 뜻하지는 않아요/);
  assert.ok(html.indexOf('125 R') < html.indexOf('1,000 R'));
  assert.ok(html.indexOf('1,000 R') < html.indexOf('data-slot="reward-guide-journey"'));
});

it('shows the earlier season deadline prominently while preserving the original round schedule', () => {
  const early = '2026-10-18T06:00:00.000Z';
  const round = { ...bounty, season: { ...bounty.season!, submissionsEndAt: early } };
  const html = details(round);
  const summary = html.slice(
    html.indexOf('data-slot="reward-guide-summary"'),
    html.indexOf('</dl>'),
  );
  assert.match(summary, /dateTime="2026-10-18T06:00:00.000Z"/);
  assert.doesNotMatch(summary, /dateTime="2026-10-20T00:00:00.000Z"/);
  assert.match(summary, /시즌 제출 마감이 더 빨라/);
  const schedule = html.slice(html.indexOf('모집 정보'), html.indexOf('시즌 정보'));
  assert.ok(schedule.includes(`dateTime="${bounty.submissionsCloseAt}"`));
  assert.match(html, /보상 제출은 마감됐어요/);
  assert.match(html, /마감 전에 보상 대상으로 정상 제출한 참여글/);
});

it('does not describe a reward appeal opportunity when the round has no appeal window', () => {
  const html = details({
    ...bounty,
    policy: { ...bounty.policy, appealWindowSeconds: 0 },
  });
  const journey = html.slice(
    html.indexOf('data-slot="reward-guide-journey"'),
    html.indexOf('data-slot="accordion"'),
  );
  assert.equal((journey.match(/<li /g) ?? []).length, 3);
  assert.doesNotMatch(journey, /필요하면 이의신청|개인별 기한 안에 신청/);
});

it('offers participation-only guidance without inventing an amount, deadline, season or reward decision', () => {
  const html = details(null);
  assert.match(html, /data-slot="free-participation-guide"/);
  assert.match(html, /이 글에 직접 연결된 보상 모집이 없어요/);
  assert.match(html, /참여글은 계속 작성할 수 있어요/);
  assert.match(html, /내 의견을 참여글로 작성해요/);
  assert.doesNotMatch(html, /근거가 되는 자료|의견과 근거/);
  assert.equal((html.match(/<li /g) ?? []).length, 3);
  assert.doesNotMatch(
    html,
    /data-slot="reward-guide-summary"|data-slot="reward-guide-journey"|<time|BOUT|Season 0|보상 대상에 포함되지/,
  );
  assert.doesNotMatch(html, /상위 함께 알아보기의 보상 적용 여부/);
  assert.match(
    details(null, 'MISSION'),
    /상위 함께 알아보기의 보상 적용 여부는 작성 화면에서 확인/,
  );
});

it('localizes both reward and participation-only guidance in all supported languages', () => {
  const expectations = {
    ko: ['참여부터 보상까지', '이 글에 직접 연결된 보상 모집이 없어요', '개인별 기한'],
    en: [
      'From participation to rewards',
      'No reward round is directly linked to this post',
      'individual deadline',
    ],
    ja: ['参加から報酬まで', 'この投稿に直接つながる報酬募集はありません', '個別の期限'],
  };
  for (const [language, [journey, noReward, appeal]] of Object.entries(expectations)) {
    const paidHtml = details(bounty, 'MISSION', language);
    const freeHtml = details(null, 'MISSION', language);
    assert.ok(paidHtml.includes(journey));
    assert.ok(paidHtml.includes(appeal));
    assert.ok(freeHtml.includes(noReward));
    assert.doesNotMatch(paidHtml + freeHtml, /editor\.[A-Za-z]/);
  }
});
