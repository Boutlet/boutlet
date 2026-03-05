import { memo } from 'react';

import { BlurFadeIn, BlurFadeInPlayableContent } from '~/components/motion/blur-fade-in';
import { AgentTool, useAgentStore } from '~/stores/use-agent-store';

import AgentChat from './components/agent-chat/agent-chat';
import AgentGenContent from './components/agent-gen-content/agent-gen-content';
import AgentList from './components/agent-list.tsx/agent-list';

const REPLAY_KEYS = {
  [AgentTool.CHAT]: 1,
  [AgentTool.GEN_CONTENT]: 2,
};

export default memo(function Agent() {
  const agentStore = useAgentStore();

  return (
    <BlurFadeIn>
      <BlurFadeInPlayableContent
        replayKey={agentStore.agent ? REPLAY_KEYS[agentStore.tool] : 0}
      >
        {agentStore.agent && agentStore.tool === AgentTool.CHAT && <AgentChat />}
        {agentStore.agent && agentStore.tool === AgentTool.GEN_CONTENT && (
          <AgentGenContent />
        )}
        {!agentStore.agent && <AgentList />}
      </BlurFadeInPlayableContent>
    </BlurFadeIn>
  );
});
