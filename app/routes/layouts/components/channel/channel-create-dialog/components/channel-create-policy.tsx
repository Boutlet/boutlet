import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import { useChannelCreateStore } from '../../stores/use-channel-create-store';

export default function ChannelCreatePolicy() {
  const { t } = useRootLoaderData();
  const {
    channelVisibility,
    setChannelVisibility,
    channelPostingPolicy,
    setChannelPostingPolicy,
    channelJoinPolicy,
    setChannelJoinPolicy,
  } = useChannelCreateStore();

  return (
    <section className="mt-0 t:mt-3">
      <h2 className="text-[15px] text-foreground/60">
        {t.channel.create.descriptions.policy}
      </h2>

      <div className="mt-6">
        {/* 포스트 공개 여부 */}
        <div>
          <p className="text-[15px] font-medium text-foreground/90">
            {t.channel.create.policy.visibility.label}
          </p>
          <RadioGroup
            aria-labelledby="radio-group-plan"
            className="mt-2 grid grid-cols-2 gap-4"
            value={channelVisibility}
            onValueChange={setChannelVisibility}
          >
            <ChannelPolicyRadioItem
              value="PUBLIC"
              label={t.channel.create.policy.visibility.PUBLIC.label}
              description={t.channel.create.policy.visibility.PUBLIC.description}
              isChecked={channelVisibility === 'PUBLIC'}
            />
            <ChannelPolicyRadioItem
              value="PRIVATE"
              label={t.channel.create.policy.visibility.PRIVATE.label}
              description={t.channel.create.policy.visibility.PRIVATE.description}
              isChecked={channelVisibility === 'PRIVATE'}
            />
          </RadioGroup>
        </div>

        {/* 포스트 작성 권한 */}
        <div className="mt-8">
          <p className="text-[15px] font-medium text-foreground/90">
            {t.channel.create.policy.posting.label}
          </p>
          <RadioGroup
            aria-labelledby="radio-group-plan"
            className="mt-2 grid grid-cols-2 gap-4"
            value={channelPostingPolicy}
            onValueChange={setChannelPostingPolicy}
          >
            <ChannelPolicyRadioItem
              value="MEMBERS_ONLY"
              label={t.channel.create.policy.posting.MEMBERS_ONLY.label}
              description={t.channel.create.policy.posting.MEMBERS_ONLY.description}
              isChecked={channelPostingPolicy === 'MEMBERS_ONLY'}
            />
            <ChannelPolicyRadioItem
              value="MODERATORS_ONLY"
              label={t.channel.create.policy.posting.MODERATORS_ONLY.label}
              description={t.channel.create.policy.posting.MODERATORS_ONLY.description}
              isChecked={channelPostingPolicy === 'MODERATORS_ONLY'}
            />
          </RadioGroup>
        </div>

        {/* 채널 가입 방식 */}
        <div className="mt-8">
          <p className="text-[15px] font-medium text-foreground/90">
            {t.channel.create.policy.join.label}
          </p>
          <RadioGroup
            aria-labelledby="radio-group-plan"
            className="mt-2 grid grid-cols-2 gap-4"
            value={channelJoinPolicy}
            onValueChange={setChannelJoinPolicy}
          >
            <ChannelPolicyRadioItem
              value="OPEN"
              label={t.channel.create.policy.join.OPEN.label}
              description={t.channel.create.policy.join.OPEN.description}
              isChecked={channelJoinPolicy === 'OPEN'}
            />
            <ChannelPolicyRadioItem
              value="APPROVAL_REQUIRED"
              label={t.channel.create.policy.join.APPROVAL_REQUIRED.label}
              description={t.channel.create.policy.join.APPROVAL_REQUIRED.description}
              isChecked={channelJoinPolicy === 'APPROVAL_REQUIRED'}
            />
          </RadioGroup>
        </div>
      </div>
    </section>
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
