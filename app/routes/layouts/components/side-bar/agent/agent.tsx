import { memo } from 'react';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { useAgentStore } from '~/stores/use-agent-store';

import AgentChat from './components/agent-chat/agent-chat';
import AgentList from './components/agent-list.tsx/agent-list';

export default memo(function Agent() {
  const agentStore = useAgentStore();

  return (
    <BlurFadeIn>
      {agentStore.agent ? (
        <BlurFadeInContent>
          <AgentChat />
        </BlurFadeInContent>
      ) : (
        <BlurFadeInContent>
          <AgentList />
        </BlurFadeInContent>
      )}
    </BlurFadeIn>
  );
});
