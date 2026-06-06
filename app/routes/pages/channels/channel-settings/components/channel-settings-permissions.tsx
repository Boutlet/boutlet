import type {
  ChannelJoinPolicy,
  ChannelPostingPolicy,
  ChannelVisibility,
} from '@prisma/client';
import { Loader } from 'lucide-react';
import { useState } from 'react';
import { useRevalidator } from 'react-router';

import { Button } from '~/components/ui/button';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import { useToast } from '~/hooks/use-toast';
import { channelUpdate } from '~/lib/api/channels/channel.api';
import { cn, debounce } from '~/lib/utils';

import useChannelSettingsLoaderData from '../../hooks/use-channel-settings-loader-data';

export default function ChannelSettingsPermissions() {
  const { t, channel } = useChannelSettingsLoaderData();
  const [visibility, setVisibility] = useState<ChannelVisibility>(channel.visibility);
  const [joinPolicy, setJoinPolicy] = useState<ChannelJoinPolicy>(channel.joinPolicy);
  const [postingPolicy, setPostingPolicy] = useState<ChannelPostingPolicy>(
    channel.postingPolicy,
  );
  const [commentPolicy, setCommentPolicy] = useState<ChannelPostingPolicy>(
    channel.commentPolicy,
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const { revalidate } = useRevalidator();
  const toast = useToast();
  const save = debounce(
    (data: {
      visibility: ChannelVisibility;
      joinPolicy: ChannelJoinPolicy;
      postingPolicy: ChannelPostingPolicy;
      commentPolicy: ChannelPostingPolicy;
    }) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      channelUpdate({
        channelId: channel.id,
        visibility: data.visibility,
        joinPolicy: data.joinPolicy,
        postingPolicy: data.postingPolicy,
        commentPolicy: data.commentPolicy,
      })
        .then(({ ok, data }) => {
          if (ok === false) {
            toast.add({
              title: data?.error?.message || 'Failed to update channel',
              type: 'error',
            });
            return;
          }
          revalidate();
          toast.add({
            title: t.settings.general.success,
            type: 'success',
          });
        })
        .catch((error) => console.error(error))
        .finally(() => setIsSubmitting(false));
    },
    300,
  );

  const handleSave = () => {
    save({
      visibility,
      joinPolicy,
      postingPolicy,
      commentPolicy,
    });
  };

  return (
    <div className="mt-6 px-4">
      {/* 공개 여부  */}
      <h2 className="text-[15px] font-semibold text-foreground/90">
        {t.settings.permissions.visibility.label}
      </h2>
      <div className="mt-3 flex h-full flex-col gap-4">
        <RadioGroup
          aria-labelledby="radio-group-plan"
          className="grid grid-cols-1 gap-4"
          value={visibility}
          onValueChange={setVisibility}
          disabled={channel.visibility === 'SYSTEM'}
        >
          <ChannelPolicyRadioItem
            value="PUBLIC"
            label={t.settings.permissions.visibility.PUBLIC}
            description={t.settings.permissions.visibilityDescriptions.PUBLIC}
            isChecked={visibility === 'PUBLIC'}
          />
          <ChannelPolicyRadioItem
            value="PRIVATE"
            label={t.settings.permissions.visibility.PRIVATE}
            description={t.settings.permissions.visibilityDescriptions.PRIVATE}
            isChecked={visibility === 'PRIVATE'}
          />
          {channel.visibility === 'SYSTEM' && (
            <ChannelPolicyRadioItem
              value="SYSTEM"
              label={t.settings.permissions.visibility.SYSTEM}
              description={t.settings.permissions.visibilityDescriptions.SYSTEM}
              isChecked={visibility === 'SYSTEM'}
            />
          )}
        </RadioGroup>
      </div>

      {/* 가입 방식  */}
      <h2 className="mt-7 text-[15px] font-semibold text-foreground/90">
        {t.settings.permissions.join.label}
      </h2>
      <div className="mt-3 flex h-full flex-col gap-4">
        <RadioGroup
          aria-labelledby="radio-group-plan"
          className="grid grid-cols-1 gap-4"
          value={joinPolicy}
          onValueChange={setJoinPolicy}
          disabled={channel.visibility === 'SYSTEM'}
        >
          <ChannelPolicyRadioItem
            value="OPEN"
            label={t.settings.permissions.join.OPEN}
            description={t.settings.permissions.joinDescriptions.OPEN}
            isChecked={joinPolicy === 'OPEN'}
          />
          <ChannelPolicyRadioItem
            value="APPROVAL_REQUIRED"
            label={t.settings.permissions.join.APPROVAL_REQUIRED}
            description={t.settings.permissions.joinDescriptions.APPROVAL_REQUIRED}
            isChecked={joinPolicy === 'APPROVAL_REQUIRED'}
          />
          <ChannelPolicyRadioItem
            value="CLOSED"
            label={t.settings.permissions.join.CLOSED}
            description={t.settings.permissions.joinDescriptions.CLOSED}
            isChecked={joinPolicy === 'CLOSED'}
          />
        </RadioGroup>
      </div>

      {/* 작성 권한  */}
      <h2 className="mt-7 text-[15px] font-semibold text-foreground/90">
        {t.settings.permissions.posting.label}
      </h2>
      <div className="mt-3 flex h-full flex-col gap-4">
        <RadioGroup
          aria-labelledby="radio-group-plan"
          className="grid grid-cols-1 gap-4"
          value={postingPolicy}
          onValueChange={setPostingPolicy}
          disabled={channel.visibility === 'SYSTEM'}
        >
          <ChannelPolicyRadioItem
            value="MEMBERS_ONLY"
            label={t.settings.permissions.posting.MEMBERS_ONLY}
            description={t.settings.permissions.postingDescriptions.MEMBERS_ONLY}
            isChecked={postingPolicy === 'MEMBERS_ONLY'}
          />
          {channel.postingPolicy === 'MODERATORS_ONLY' && (
            <ChannelPolicyRadioItem
              value="MODERATORS_ONLY"
              label={t.settings.permissions.posting.MODERATORS_ONLY}
              description={t.settings.permissions.postingDescriptions.MODERATORS_ONLY}
              isChecked={postingPolicy === 'MODERATORS_ONLY'}
            />
          )}
          <ChannelPolicyRadioItem
            value="CREATORS_ONLY"
            label={t.settings.permissions.posting.CREATORS_ONLY}
            description={t.settings.permissions.postingDescriptions.CREATORS_ONLY}
            isChecked={postingPolicy === 'CREATORS_ONLY'}
          />
          <ChannelPolicyRadioItem
            value="ADMINS_ONLY"
            label={t.settings.permissions.posting.ADMINS_ONLY}
            description={t.settings.permissions.postingDescriptions.ADMINS_ONLY}
            isChecked={postingPolicy === 'ADMINS_ONLY'}
          />
        </RadioGroup>
      </div>

      {/* 댓글 권한  */}
      <h2 className="mt-7 text-[15px] font-semibold text-foreground/90">
        {t.settings.permissions.comment.label}
      </h2>
      <div className="mt-3 flex h-full flex-col gap-4">
        <RadioGroup
          aria-labelledby="radio-group-plan"
          className="grid grid-cols-1 gap-4"
          value={commentPolicy}
          onValueChange={setCommentPolicy}
          disabled={channel.visibility === 'SYSTEM'}
        >
          <ChannelPolicyRadioItem
            value="EVERYONE"
            label={t.settings.permissions.comment.EVERYONE}
            description={t.settings.permissions.commentDescriptions.EVERYONE}
            isChecked={commentPolicy === 'EVERYONE'}
          />
          <ChannelPolicyRadioItem
            value="MEMBERS_ONLY"
            label={t.settings.permissions.comment.MEMBERS_ONLY}
            description={t.settings.permissions.commentDescriptions.MEMBERS_ONLY}
            isChecked={commentPolicy === 'MEMBERS_ONLY'}
          />
        </RadioGroup>
      </div>

      {/* 저장 버튼 */}
      <div className="mt-10 flex justify-end">
        <Button
          size="lg"
          className="min-w-20 text-sm!"
          disabled={isSubmitting}
          onClick={handleSave}
        >
          {isSubmitting && <Loader className="animate-spin" />}
          {t.words.save}
        </Button>
      </div>
    </div>
  );
}

interface ChannelPolicyRadioItemProps {
  value: string;
  label: string;
  description: string;
  isChecked: boolean;
  className?: string;
}

function ChannelPolicyRadioItem({
  value,
  label,
  description,
  isChecked,
  className,
}: ChannelPolicyRadioItemProps) {
  return (
    <label
      htmlFor={value}
      className={cn(
        'flex h-16 items-center gap-3 rounded-xl border px-4.5 transition-all duration-100',
        {
          'bg-primary/3 ring-1 ring-primary/50': isChecked,
        },
        className,
      )}
    >
      <RadioGroupItem id={value} value={value} />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-medium text-foreground/90">{label}</p>
        <p className="mt-0.75 hidden truncate text-xs tracking-tight text-muted-foreground/90 t:block">
          {description}
        </p>
      </div>
    </label>
  );
}
