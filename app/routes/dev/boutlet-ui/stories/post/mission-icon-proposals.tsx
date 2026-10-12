import { Icon, type IconProps, MissionIcon } from '~/components/icons';

/** Unselected alternatives remain local to BUI. */
export function QuestionMissionIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7.75 8a4.25 4.25 0 0 1 8.5 0c0 2.5-4.25 2.75-4.25 5.5v.5" />
      <circle cx="12" cy="19.5" r="1.125" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function QuestFlagMissionIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 21V2.5m0 1h13.5A2.5 2.5 0 0 1 20 6v9a2.5 2.5 0 0 1-2.5 2.5H4" />
      <path d="M9.75 8.75a2.25 2.25 0 0 1 4.5 0c0 1.35-2.25 1.5-2.25 3" />
      <circle cx="12" cy="14.5" r="0.9" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export const missionIconProposals = [
  {
    id: 'framed',
    label: '1 · 둥근 사각형 ?',
    description:
      '현재 제품에 적용한 안입니다. 둥근 테두리 안에 질문과 해결할 과제를 담습니다.',
    Icon: MissionIcon,
  },
  {
    id: 'question',
    label: '2 · 심볼형 ?',
    description:
      '물음표 자체를 크게 사용합니다. 작은 배지에서도 읽기 쉬운 간결한 형태입니다.',
    Icon: QuestionMissionIcon,
  },
  {
    id: 'quest',
    label: '3 · 퀘스트 깃발',
    description:
      '물음표에 깃발을 결합합니다. 답을 찾기 위해 참여하는 퀘스트의 느낌을 더합니다.',
    Icon: QuestFlagMissionIcon,
  },
] as const;
