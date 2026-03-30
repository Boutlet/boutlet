import type { LoaderFunctionArgs } from 'react-router';

import { ForbiddenException } from '~/.server/lib/exceptions';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import {
  type AgentChatPromptSchema,
  agentChatPromptSchema,
  type AgentGenContentPromptSchema,
  agentGenContentPromptSchema,
} from '~/.server/schemas/agents';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';
import { safeFetch } from '~/lib/fetch';

// * 에이전트 챗 프롬프트
export const agentPromptChatLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { agentId, prompt } = validateSearchParams<AgentChatPromptSchema>(
      request,
      agentChatPromptSchema,
    );

    if (agentId === 'cmleypwj838sk10odphpe1vxh') {
      // James
      const userId = await userIdFromSession(request);
      if (!userId) throw new ForbiddenException('User session not found');
      const response = await safeFetch('https://meerkat.up.railway.app/mcp/meerkat-19', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'chat',
            arguments: {
              message: prompt,
              sessionId: userId,
            },
          },
        }),
      });
      if (response.ok === false) {
        console.error('API Error:', response.data);
        throw new Error(
          (response.data as any)?.message || 'Failed to fetch agent response',
        );
      }

      return {
        message:
          ((response.data as any)?.result?.content as any)
            .map((item: any) => item.text)
            .join('\n') ?? 'No response',
      };
    } else if (agentId === 'cmley8gbi224t10odtswzlzp1') {
      // Gekko Agent ID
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
              message: prompt,
            },
            context: {
              userId: 'did:privy:cmmberocu01aq0cjvnq3xrvjg',
              userAddress: '0x57E31B6889149F20737d3924a9fd802BCBfD09b6',
            },
          }),
        },
      );
      if (response.ok === false) {
        console.error('API Error:', response.data);
        throw new Error(
          (response.data as any)?.message || 'Failed to fetch agent response',
        );
      }

      return {
        message: ((response.data as any)?.result?.response as string) ?? 'No response',
      };
    }
  } catch (error) {
    return handleServerError(error);
  }
};

// * 에이전트 컨텐츠 생성 프롬프트
export const agentPromptGenContentLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { prompt, size, style } = validateSearchParams<AgentGenContentPromptSchema>(
      request,
      agentGenContentPromptSchema,
    );

    const response = await safeFetch(
      'https://lunaraworkflow-back.onrender.com/acp/jobs/generateImage',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt,
          size,
          style,
          client_address: '0x57E31B6889149F20737d3924a9fd802BCBfD09b6',
        }),
      },
    );
    if (response.ok === false) {
      console.error('API Error:', response.data);
      throw new Error(
        (response.data as any)?.message || 'Failed to fetch agent response',
      );
    }

    return {
      imageUrl: ((response.data as any)?.image_url as string) ?? 'No response',
    };
  } catch (error) {
    return handleServerError(error);
  }
};
