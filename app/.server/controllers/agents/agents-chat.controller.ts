import type { LoaderFunctionArgs } from 'react-router';

import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import { type AgentPromptSchema, agentPromptSchema } from '~/.server/schemas/agents';
import { safeFetch } from '~/lib/fetch';

// * 에이전트 챗 프롬프트
export const agentPromptLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { input } = validateSearchParams<AgentPromptSchema>(request, agentPromptSchema);

    const response = await safeFetch(
      'https://www.gekkoterminal.xyz/api/a2a?agent=gekko',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          capability: 'chat',
          parameters: {
            message: input,
          },
          context: {
            userId: 'did:privy:cmmberocu01aq0cjvnq3xrvjg',
            userAddress: '0x57E31B6889149F20737d3924a9fd802BCBfD09b6',
          },
        }),
      },
    );
    if (response.ok === false) {
      console.error('API Error:', response.error);
      throw new Error(
        (response.error as any)?.message || 'Failed to fetch agent response',
      );
    }

    return {
      message: ((response.data as any)?.result?.response as string) ?? 'No response',
    };
  } catch (error) {
    return handleServerError(error);
  }
};
