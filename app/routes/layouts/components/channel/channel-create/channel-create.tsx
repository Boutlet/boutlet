import { Loader } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import CancelAlert from '~/components/dialogs/cancel-alert';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { channelCreate } from '~/lib/api/channels/channel.api';
import { cn, debounce } from '~/lib/utils';
import { ChannelCreateStep, useChannelStore } from '~/stores/use-channel-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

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
    channelAvatar,
    channelName,
    channelDescription,
    channelVisibility,
    channelPostingPolicy,
    channelJoinPolicy,
    clear,
    setLoginOpen,
  } = useChannelStore();
  const { addJoinedChannel, setChannelOpen } = useSideBarStore();

  const heading = useMemo(() => {
    switch (createStep) {
      case ChannelCreateStep.TOPIC:
        return t.channel.create.headings.topic;
      case ChannelCreateStep.CATEGORY:
        return t.channel.create.headings.category;
      case ChannelCreateStep.FORM:
        return t.channel.create.headings.form;
      case ChannelCreateStep.POLICY:
        return t.channel.create.headings.policy;
    }
  }, [createStep, t.channel.create.headings]);

  // * 채널 생성
  const toast = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const handleCreateChannel = debounce(async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const result = await channelCreate({
        name: channelName,
        description: channelDescription,
        visibility: channelVisibility,
        postingPolicy: channelPostingPolicy,
        joinPolicy: channelJoinPolicy,
        topic: selectedTopic,
        categories: selectedCategories,
        avatarId: channelAvatar?.id,
      });
      if (result.ok === false) {
        throw new Error(result.data?.error?.message || 'Failed to create channel');
      }
      clear();
      addJoinedChannel({
        id: result.data.id,
        slug: result.data.slug,
        name: result.data.name,
        lang: result.data.lang,
        i18n: result.data.i18n,
        currentAvatar: result.data.currentAvatar,
      });
      toast.add({
        title: 'Channel created',
        description: 'Channel created successfully',
        type: 'success',
      });
      setChannelOpen(false);
    } catch (error) {
      console.error(error);
      toast.add({
        title: 'Failed to create channel',
        description: error?.message || 'Failed to create channel',
        type: 'error',
      });
    } finally {
      setIsCreating(false);
    }
  }, 200);

  // * 다음 스텝
  const handleNextStep = async () => {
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
      case ChannelCreateStep.POLICY:
        await handleCreateChannel();
        break;
    }
  };

  // * 이전 스텝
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

  // * 취소
  const [cancelCreateOpen, setCancelCreateOpen] = useState(false);
  const handleCancel = () => {
    setDialogPage('search');
    clear();
  };
  const handleCancelOpen = () => {
    if (!user || !selectedTopic) {
      return handleCancel();
    }
    setCancelCreateOpen(true);
  };

  // 다음 스텝 비활성화 여부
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
            <p className="text-xs text-muted-foreground/90">{t.channel.create.title}</p>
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
            className="w-26 text-sm!"
            onClick={handleCancelOpen}
          >
            {t.words.cancel}
          </Button>
        </div>
        <div className="flex gap-2.5">
          {createStep !== ChannelCreateStep.TOPIC && (
            <Button
              variant="outline"
              size="lg"
              className="w-26 text-sm!"
              onClick={handlePreviousStep}
            >
              {t.words.previous}
            </Button>
          )}
          <Button
            variant="primary"
            size="lg"
            className="w-26 text-sm!"
            onClick={handleNextStep}
            disabled={disabledNext || isCreating}
          >
            {isCreating && <Loader className="animate-spin" />}
            {createStep === ChannelCreateStep.POLICY ? t.words.create : t.words.next}
          </Button>
        </div>
      </div>

      {/* 수정 취소 알럿 */}
      <CancelAlert
        open={cancelCreateOpen}
        onOpenChange={setCancelCreateOpen}
        onCancel={handleCancel}
      />
    </div>
  );
}
