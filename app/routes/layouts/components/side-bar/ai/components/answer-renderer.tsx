import type { ClientAiChat, ClientAiMessage } from '~/hooks/use-ai/types/ai';

import { CommandCuratingGallery } from './command/command-curating';
import { CommandListCollection } from './command/command-list-collections';
import FadeInMarkDown from './fade-in-mark-down';

interface Props {
  message: ClientAiMessage;
  activeAiChat?: ClientAiChat;
  submit: (content: string, mode: string, activeAiChat?: string) => void;
}

export default function AnswerRenderer({ message, activeAiChat, submit }: Props) {
  // 기본 텍스트 타입인 경우 마크다운 렌더링
  if (message.type === 'text')
    return (
      <FadeInMarkDown
        content={message.text}
        activeAiChat={activeAiChat}
        submit={submit}
      />
    );

  // 커맨드인 경우 커맨드에 따라 렌더링
  switch (message.text) {
    case '/curating': {
      const { args, data } = (message.metadata as any).usedToolsAndData?.find(
        (tool) => tool.name === 'searchCollectibles',
      ) ?? { args: {}, data: { items: [] } };
      return <CommandCuratingGallery args={args} data={data} />;
    }

    case '/list-collections': {
      const { args, data } = (message.metadata as any).usedToolsAndData?.find(
        (tool) => tool.name === 'searchCollections',
      ) ?? { args: {}, data: { items: [] } };
      return <CommandListCollection args={args} data={data} />;
    }
    default: {
      return null;
    }
  }
}
