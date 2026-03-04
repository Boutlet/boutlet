import { memo } from 'react';

import { BlurFadeIn, BlurFadeInPlayableContent } from '~/components/motion/blur-fade-in';
import { useAgentStore } from '~/stores/use-agent-store';

import AgentChat from './components/agent-chat/agent-chat';
import AgentList from './components/agent-list.tsx/agent-list';

export default memo(function Agent() {
  const agentStore = useAgentStore();

  return (
    <BlurFadeIn>
      <BlurFadeInPlayableContent replayKey={agentStore.agent ? 1 : 0}>
        {agentStore.agent ? <AgentChat /> : <AgentList />}
      </BlurFadeInPlayableContent>
    </BlurFadeIn>
  );
});
