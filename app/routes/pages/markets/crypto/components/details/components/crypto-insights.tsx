import { memo } from 'react';

import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { interpolate } from '~/lib/utils';
import { useGlobalPromptStore } from '~/stores/use-global-prompt-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

// TODO: AI 인사이트 준비되면 대체
const prompts = ['tellMeAbout', 'whatIs', 'outlookFor', 'reactions'];

export default memo(function CryptoInsights({ name }: { name: string }) {
  const { t } = useRootLoaderData();
  const store = useSideBarStore();
  const { globalPrompt } = useGlobalPromptStore();

  return (
    <div className="h-40 overflow-hidden rounded-xl bg-accent/60 p-3">
      <div className="flex h-full flex-col items-center justify-center">
        <h3 className="text-sm text-muted-foreground/90">
          {t.sideBar.ai.promptExample.askLikeThis}
        </h3>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {prompts.map((prompt, i) => (
            <CryptoAiPrompt
              key={i}
              prompt={interpolate(t.sideBar.ai.promptExample[prompt], { name })}
              onClick={() => {
                store.handleTabChange(SideBarTab.AI);
                globalPrompt(interpolate(t.sideBar.ai.promptExample[prompt], { name }));
              }}
            />
          ))}
        </div>
        <p className="mt-2.5 text-[11px] text-muted-foreground/60">
          {t.sideBar.ai.promptExample.examplesWillChange}
        </p>
      </div>
    </div>
  );
});

interface CryptoAiPromptProps {
  prompt: string;
  onClick: () => void;
}

const CryptoAiPrompt = ({ prompt, onClick }: CryptoAiPromptProps) => {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-7 p-2 text-[11px] tracking-tight text-foreground/80"
      onClick={onClick}
    >
      {prompt}
    </Button>
  );
};
