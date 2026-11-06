import type { ChoiceContext } from '~/common/choices/participation-choice';

export function participationChoice(
  overrides: Partial<ChoiceContext> = {},
): ChoiceContext {
  return {
    versionId: 'choice-v1',
    configHash: 'a'.repeat(64),
    ownerKey: 'BOUT:bout',
    scope: 'BOUT',
    targetId: 'bout',
    prompt: 'What should we improve first?',
    selectionRequired: true,
    resolutionMode: 'MANUAL',
    resolutionDeadlineAt: '2026-11-24T00:00:00.000Z',
    resolutionCriteria: 'The published roadmap',
    options: [
      {
        id: 'option-a',
        key: 'SEARCH',
        label: 'Search',
        description: 'Find posts',
        displayOrder: 0,
        i18n: { label: { ko: '검색', ja: '検索' } },
      },
      {
        id: 'option-b',
        key: 'MOBILE',
        label: 'Mobile writing',
        description: 'Write anywhere',
        displayOrder: 1,
        i18n: { label: { ko: '모바일 작성', ja: 'モバイル投稿' } },
      },
    ],
    i18n: { prompt: { ko: '무엇을 먼저 개선할까요?', ja: '何を先に改善しますか？' } },
    selectedOptionId: null,
    resolution: null,
    rewardPolicy: { version: 1, mode: 'NEUTRAL', unresolved: 'QUALITY' },
    ...overrides,
  };
}
