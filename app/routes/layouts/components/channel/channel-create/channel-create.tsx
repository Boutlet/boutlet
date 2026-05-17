import { useMemo, useRef } from 'react';

import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { ChannelCreateStep, useChannelStore } from '~/stores/use-channel-store';

import ChannelCreateCategory from './components/channel-create-category';
import ChannelCreateForm, {
  type ChannelCreateFormHandle,
} from './components/channel-create-form';
import ChannelCreatePolicy from './components/channel-create-policy';
import ChannelCreateStepProgress from './components/channel-create-step';
import ChannelCreateTopic from './components/channel-create-topic';

interface Props {
  className?: string;
}

export default function ChannelCreate({ className }: Props) {
  const formRef = useRef<ChannelCreateFormHandle>(null);
  const { t, user } = useRootLoaderData();
  const {
    setDialogPage,
    createStep,
    setCreateStep,
    selectedTopic,
    selectedCategories,
    setLoginOpen,
  } = useChannelStore();

  const heading = useMemo(() => {
    switch (createStep) {
      case ChannelCreateStep.TOPIC:
        return '어떤 주제의 채널을 만드시나요?';
      case ChannelCreateStep.CATEGORY:
        return '세부 카테고리를 선택하세요';
      case ChannelCreateStep.FORM:
        return '채널 정보를 입력하세요';
      case ChannelCreateStep.POLICY:
        return '공개 여부와 권한을 설정하세요';
    }
  }, [createStep]);

  const handleNextStep = async () => {
    if (createStep === ChannelCreateStep.POLICY) return;
    switch (createStep) {
      case ChannelCreateStep.TOPIC:
        setCreateStep(ChannelCreateStep.CATEGORY);
        break;
      case ChannelCreateStep.CATEGORY:
        if (!user) {
          return setLoginOpen(true);
        }
        setCreateStep(ChannelCreateStep.FORM);
        break;
      case ChannelCreateStep.FORM:
        if (!user) {
          return setLoginOpen(true);
        }
        if (!(await formRef.current?.validate())) return;
        setCreateStep(ChannelCreateStep.POLICY);
        break;
    }
  };

  const handlePreviousStep = () => {
    if (createStep === ChannelCreateStep.TOPIC) return;
    switch (createStep) {
      case ChannelCreateStep.CATEGORY:
        setCreateStep(ChannelCreateStep.TOPIC);
        break;
      case ChannelCreateStep.FORM:
        setCreateStep(ChannelCreateStep.CATEGORY);
        break;
      case ChannelCreateStep.POLICY:
        setCreateStep(ChannelCreateStep.FORM);
        break;
    }
  };

  const disabledNext = useMemo(() => {
    switch (createStep) {
      case ChannelCreateStep.TOPIC:
        return !selectedTopic;
      case ChannelCreateStep.CATEGORY:
        return selectedCategories.length === 0;
    }
  }, [createStep, selectedTopic, selectedCategories]);

  return (
    <div className={cn('flex h-full flex-col gap-4', className)}>
      <div className="flex flex-1 flex-col gap-8">
        {/* Step Header */}
        <div className="flex justify-between gap-4">
          <SmoothFadeIn
            replayKey={createStep}
            offsetX={24}
            skipInitialAnimation
            className="pt-1"
          >
            <h1 className="text-xl font-medium">{heading}</h1>
          </SmoothFadeIn>
          <div className="flex w-fit flex-col gap-2.5 pt-1 pr-24">
            <p className="text-xs text-muted-foreground/90">채널 생성</p>
            <ChannelCreateStepProgress />
          </div>
        </div>

        {/* Step Content */}
        <SmoothFadeIn
          replayKey={createStep}
          offsetX={36}
          skipInitialAnimation
          className=""
        >
          {createStep === ChannelCreateStep.TOPIC && <ChannelCreateTopic />}
          {createStep === ChannelCreateStep.CATEGORY && <ChannelCreateCategory />}
          {createStep === ChannelCreateStep.FORM && <ChannelCreateForm ref={formRef} />}
          {createStep === ChannelCreateStep.POLICY && <ChannelCreatePolicy />}
        </SmoothFadeIn>
      </div>

      {/* Step Footer */}
      <div className="flex justify-between">
        <div>
          <Button
            variant="outline"
            size="lg"
            className="w-full text-sm!"
            onClick={() => setDialogPage('search')}
          >
            {t.words.cancel}
          </Button>
        </div>
        <div className="flex gap-2.5">
          {createStep !== ChannelCreateStep.TOPIC && (
            <Button
              variant="outline"
              size="lg"
              className="text-sm!"
              onClick={handlePreviousStep}
            >
              {t.words.previous}
            </Button>
          )}
          <Button
            variant="primary"
            size="lg"
            className="text-sm!"
            onClick={handleNextStep}
            disabled={disabledNext}
          >
            {createStep === ChannelCreateStep.POLICY ? t.words.create : t.words.next}
          </Button>
        </div>
      </div>
    </div>
  );
}
