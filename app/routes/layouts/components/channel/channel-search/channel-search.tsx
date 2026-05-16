import AddSquare from '~/components/svg/add-square.svg?react';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
import { useChannelStore } from '~/stores/use-channel-store';

interface Props {
  className?: string;
}

export default function ChannelSearch({ className }: Props) {
  const { setDialogPage } = useChannelStore();

  return (
    <div className={cn('flex h-full flex-col gap-4', className)}>
      <div className="flex flex-1 justify-between gap-4">
        <div className="pt-1">
          <h1 className="text-2xl font-medium">채널 찾기</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            관심 있는 채널을 가입하거나 새로운 채널을 만들어보세요.
          </p>
        </div>
        <div className="flex w-fit flex-col gap-1 pt-1 pr-24">
          <p className="text-xs text-muted-foreground/90">찾는 채널이 없나요?</p>
          <Button
            size="lg"
            variant="secondary"
            className="text-sm!"
            onClick={() => setDialogPage('create')}
          >
            <AddSquare />새 채널 만들기
          </Button>
        </div>
      </div>
    </div>
  );
}
