import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components-v2/ui/primitives/accordion';

import { PreviewCanvas, StorySection } from '../components/component-preview';

const accordionItems = [
  {
    value: 'foundation',
    title: 'What is Boutlet UI?',
    content:
      'Boutlet UI is the product-owned component system built on accessible Base UI primitives.',
  },
  {
    value: 'styling',
    title: 'How is it styled?',
    content:
      'Semantic color tokens and tailwind-variants define a consistent visual language without hiding the headless API.',
  },
  {
    value: 'migration',
    title: 'Can it coexist with legacy components?',
    content:
      'Yes. Components V2 can be adopted screen by screen while existing routes continue to use the legacy system.',
  },
];

export function AccordionStory() {
  return (
    <StorySection
      title="Interactive example"
      description="Open one or more panels and navigate the triggers with the keyboard."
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
