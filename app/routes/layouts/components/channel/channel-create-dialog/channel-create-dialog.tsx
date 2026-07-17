import { Loader } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { channelCreate } from '~/lib/api/channels/channel.api';
import { cn, debounce } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import LoginForm from '../../header/components/user-form/login-form';
import UserFormDialog from '../../header/components/user-form/user-form-dialog';
import {
  ChannelCreateStep,
  useChannelCreateStore,
} from '../stores/use-channel-create-store';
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

export default function ChannelCreateDialog({ className }: Props) {
  const formRef = useRef<ChannelCreateFormHandle>(null);
  const { t, user } = useRootLoaderData();
  const {
    open,
    setOpen,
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
    loginOpen,
    setLoginOpen,
  } = useChannelCreateStore();
  const { addJoinedChannel, setChannelOpen } = useSideBarStore();
  const { addJoinedChannel: addJoinedChannelToSideMenu } = useSideMenuStore();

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
        status: result.data.status,
        channelMemberId: null,
        sortOrder: null,
        visibility: result.data.visibility,
      });
      addJoinedChannelToSideMenu(
        {
          id: result.data.id,
          slug: result.data.slug,
          name: result.data.name,
          lang: result.data.lang,
          i18n: result.data.i18n,
          currentAvatar: result.data.currentAvatar,
          status: result.data.status,
          channelMemberId: null,
          sortOrder: null,
          visibility: result.data.visibility,
        },
        true,
      );
      toast.add({
        title: t.channel.create.createToast.success.title,
        description: t.channel.create.createToast.success.description,
        type: 'success',
      });
      setOpen(false);
      setChannelOpen(false);
    } catch (error) {
      console.error(error);
      toast.add({
        title: t.channel.create.createToast.error.title,
        description: (error as Error)?.message || t.toastMessages.tryAgain,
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className={cn(
          'max-h-[calc(100dvh-2rem)] min-h-[calc(100dvh-2rem)] max-w-199.5! min-w-full px-4! py-6! t:max-h-[calc(100vh-3rem)]! t:min-h-175 t:min-w-200! t:px-8! t:py-8!',
          className,
        )}
      >
        <div className="flex h-full flex-col gap-4">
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
              <div className="flex w-fit flex-col gap-2.5 pt-3 pr-4 t:pt-1 t:pr-24">
                <p className="text-xs text-muted-foreground/90">
                  {t.channel.create.title}
                </p>
                <ChannelCreateStepProgress />
              </div>
            </div>

            {/* Step Content */}
            <SmoothFadeIn
              replayKey={createStep}
              offsetX={42}
              skipInitialAnimation
              className=""
            >
              {createStep === ChannelCreateStep.TOPIC && <ChannelCreateTopic />}
              {createStep === ChannelCreateStep.CATEGORY && <ChannelCreateCategory />}
              {createStep === ChannelCreateStep.FORM && (
                <ChannelCreateForm ref={formRef} />
              )}
              {createStep === ChannelCreateStep.POLICY && <ChannelCreatePolicy />}
            </SmoothFadeIn>
          </div>

          {/* Step Footer */}
          <div className="flex justify-between">
            <div className="hidden t:block">
              <Button
                variant="outline"
                size="lg"
                className="w-26 text-sm!"
                onClick={() => setOpen(false)}
              >
                {t.words.closeWindow}
              </Button>
            </div>
            <div className="flex w-full justify-between gap-2.5 t:w-fit t:justify-start">
              <div>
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
              </div>
              <Button
                variant="primary"
                size="lg"
                className="align-end w-26 text-sm!"
                onClick={handleNextStep}
                disabled={disabledNext || isCreating}
              >
                {isCreating && <Loader className="animate-spin" />}
                {createStep === ChannelCreateStep.POLICY ? t.words.create : t.words.next}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>

      {/* 채널 다이얼로그 전용 로그인 다이얼로그 */}
      <UserFormDialog open={loginOpen} onOpenChange={setLoginOpen}>
        <LoginForm />
      </UserFormDialog>
    </Dialog>
  );
}
