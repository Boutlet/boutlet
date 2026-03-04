import { TMP_AGENTS, TMP_INACTIVE_AGENTS } from '../../data/tmp-agents';
import AgentListItem from './components/agent-list-item';

export default function AgentList() {
  return (
    <div className="flex flex-col gap-6">
      {/* LIVE */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-foreground/70">라이브</h2>
        </div>
        {TMP_AGENTS.map((agent) => (
          <AgentListItem key={agent.id} agent={agent} />
        ))}
      </div>

      {/* OFFLINE */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-foreground/70">오프라인</h2>
        </div>
        {TMP_INACTIVE_AGENTS.map((agent) => (
          <AgentListItem key={agent.id} agent={agent} />
        ))}
      </div>
    </div>
  );
}
