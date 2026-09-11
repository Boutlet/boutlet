import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components/ui/primitives/accordion';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

const accordionItems = [
  {
    value: 'foundation',
    title: 'Boutlet UI란 무엇인가요?',
    content:
      'Boutlet UI는 접근성을 지원하는 Base UI 프리미티브를 바탕으로 만든 Boutlet 전용 컴포넌트 시스템입니다.',
  },
  {
    value: 'styling',
    title: '스타일은 어떻게 구성되나요?',
    content:
      '의미별 색상 토큰과 tailwind-variants로 일관된 스타일을 적용하며, Base UI의 동작 API를 그대로 사용할 수 있습니다.',
  },
  {
    value: 'migration',
    title: '기존 컴포넌트와 함께 사용할 수 있나요?',
    content:
      '네. 기존 화면의 컴포넌트를 유지하면서 화면별로 V2 컴포넌트를 도입할 수 있습니다.',
  },
];

export function AccordionStory() {
  return (
    <StorySection
      title="동작 예시"
      description="패널을 하나 이상 열어 보고, 키보드로 열기 버튼 사이를 이동해 보세요."
    >
      <PreviewCanvas>
        <Accordion multiple defaultValue={['foundation']} className="mx-auto max-w-2xl">
          {accordionItems.map((item) => (
            <AccordionItem key={item.value} value={item.value}>
              <AccordionHeader>
                <AccordionTrigger>{item.title}</AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <AccordionContent>{item.content}</AccordionContent>
              </AccordionPanel>
            </AccordionItem>
          ))}
        </Accordion>
      </PreviewCanvas>
    </StorySection>
  );
}
