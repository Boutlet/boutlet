import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import { cn } from '~/lib/utils';
import { useChannelStore } from '~/stores/use-channel-store';

export default function ChannelCreatePolicy() {
  const {
    channelVisibility,
    setChannelVisibility,
    channelPostingPolicy,
    setChannelPostingPolicy,
    channelJoinPolicy,
    setChannelJoinPolicy,
  } = useChannelStore();

  return (
    <section className="">
      <h2 className="text-[15px] text-foreground/60">
        채널의 포스트 공개 여부와 권한을 설정하세요. 나중에 변경할 수 있습니다.
      </h2>

      <div className="mt-6">
        {/* 포스트 공개 여부 */}
        <div>
          <p className="text-[15px] font-medium text-foreground/90">공개 여부</p>
          <RadioGroup
            aria-labelledby="radio-group-plan"
            className="mt-2 grid grid-cols-2 gap-4"
            value={channelVisibility}
            onValueChange={setChannelVisibility}
          >
            <ChannelPolicyRadioItem
              value="PUBLIC"
              label="공개"
              description="누구나 채널 포스트를 볼 수 있습니다."
              isChecked={channelVisibility === 'PUBLIC'}
            />
            <ChannelPolicyRadioItem
              value="PRIVATE"
              label="비공개"
              description="가입된 멤버만 채널 포스트를 볼 수 있습니다."
              isChecked={channelVisibility === 'PRIVATE'}
            />
          </RadioGroup>
        </div>

        {/* 포스트 작성 권한 */}
        <div className="mt-8">
          <p className="text-[15px] font-medium text-foreground/90">작성 권한</p>
          <RadioGroup
            aria-labelledby="radio-group-plan"
            className="mt-2 grid grid-cols-2 gap-4"
            value={channelPostingPolicy}
            onValueChange={setChannelPostingPolicy}
          >
            <ChannelPolicyRadioItem
              value="MEMBERS_ONLY"
              label="가입 멤버"
              description="가입하면 채널 포스트를 작성할 수 있습니다."
              isChecked={channelPostingPolicy === 'MEMBERS_ONLY'}
            />
            <ChannelPolicyRadioItem
              value="MODERATORS_ONLY"
              label="모더레이터"
              description="권한 있는 멤버만 채널 포스트를 작성할 수 있습니다."
              isChecked={channelPostingPolicy === 'MODERATORS_ONLY'}
            />
          </RadioGroup>
        </div>

        {/* 채널 가입 방식 */}
        <div className="mt-8">
          <p className="text-[15px] font-medium text-foreground/90">가입 방식</p>
          <RadioGroup
            aria-labelledby="radio-group-plan"
            className="mt-2 grid grid-cols-2 gap-4"
            value={channelJoinPolicy}
            onValueChange={setChannelJoinPolicy}
          >
            <ChannelPolicyRadioItem
              value="OPEN"
              label="바로 가입"
              description="누구나 즉시 가입할 수 있습니다."
              isChecked={channelJoinPolicy === 'OPEN'}
            />
            <ChannelPolicyRadioItem
              value="APPROVAL_REQUIRED"
              label="승인 필요"
              description="채널 관리자의 승인이 필요합니다."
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
        <p className="mt-0.75 truncate text-xs tracking-tight text-muted-foreground/90">
          {description}
        </p>
      </div>
    </label>
  );
}
