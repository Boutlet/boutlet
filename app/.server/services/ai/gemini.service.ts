import type { Content, GenerateContentConfig } from '@google/genai';

import { gemini } from '~/.server/lib/gemini';

export type GeminiModel =
  | 'gemini-1.5-flash'
  | 'gemini-1.5-flash-8b'
  | 'gemini-2.0-flash'
  | 'gemini-2.0-flash-lite'
  | 'gemini-2.5-flash'
  | 'gemini-2.5-flash-lite';

interface GenerateContentArgs {
  model?: GeminiModel;
  contents: Content[];
  config?: GenerateContentConfig;
}

export const generateGeminiContent = async ({
  model = 'gemini-2.5-flash',
  contents,
  config,
}: GenerateContentArgs) => {
  const response = await gemini.models.generateContent({
    model,
    contents,
    config,
  });
  const thoughts: string[] = [];
  const answers: string[] = [];
  if (response.candidates?.[0].content?.parts?.length > 0) {
    for (const part of response.candidates[0].content.parts) {
      if (!part.text) {
        continue;
      } else if (part.thought) {
        thoughts.push(part.text);
      } else {
        answers.push(part.text);
      }
    }
  }
  return { response, thoughts, answers };
};

export const generateGeminiContentStream = async ({
  model = 'gemini-2.5-flash',
  contents,
  config,
}: GenerateContentArgs) => {
  const response = await gemini.models.generateContentStream({
    model,
    contents,
    config,
  });
  return response;
};

interface ChatArgs {
  model?: GeminiModel;
  history: Content[];
  message: string;
  config?: GenerateContentConfig;
}

export const geminiChat = async ({
  model = 'gemini-2.5-flash',
  history,
  message,
  config,
}: ChatArgs) => {
  const chat = gemini.chats.create({
    model,
    history,
  });
  const response = await chat.sendMessage({
    message,
    config,
  });
  const thoughts: string[] = [];
  const answers: string[] = [];
  if (response.candidates?.[0].content?.parts?.length > 0) {
    for (const part of response.candidates[0].content.parts) {
      if (!part.text) {
        continue;
      } else if (part.thought) {
        thoughts.push(part.text);
      } else {
        answers.push(part.text);
      }
    }
  }
  return { response, thoughts, answers };
};

export const geminiChatStream = async ({
  model = 'gemini-2.5-flash',
  history,
  message,
  config,
}: ChatArgs) => {
  const chat = gemini.chats.create({
    model,
    history,
  });
  const response = await chat.sendMessageStream({
    message,
    config,
  });
  return response;
};

interface CountTokensArgs {
  model: GeminiModel;
  contents: Content[];
}

export const geminiCountTokens = async ({ model, contents }: CountTokensArgs) => {
  const response = await gemini.models.countTokens({
    model,
    contents,
  });
  return response.totalTokens;
};
