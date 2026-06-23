import AgentLabelEn from '../../svg/agent-label-en.svg?react';
import AgentLabelJa from '../../svg/agent-label-ja.svg?react';
import AgentLabelKo from '../../svg/agent-label-ko.svg?react';

interface Props {
  lang: string;
  className?: string;
}

export default function AgentLabel({ lang, className }: Props) {
  return (
    <>
      {lang === 'en' && <AgentLabelEn className={className} />}
      {lang === 'ko' && <AgentLabelKo className={className} />}
      {lang === 'ja' && <AgentLabelJa className={className} />}
    </>
  );
}
