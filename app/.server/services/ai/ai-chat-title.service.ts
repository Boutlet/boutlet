import { Type } from '@google/genai';

import { Language } from '~/common/config';

import { generateGeminiContent } from './gemini.service';

export const generateAiChatTitle = async (answerText: string, language?: Language) => {
  const instruction = () => {
    switch (language) {
      case Language.KO:
        return '이 대화내용의 적절한 제목을 30자 이내의 한국어로 짧게 생성해줘';
      case Language.JA:
        return 'この会話の内容に適したタイトルを30文字以内の日本語で短く生成してください';
      case Language.EN:
      default:
        return 'Generate a concise title for this conversation within 30 characters';
    }
  };
  const { response } = await generateGeminiContent({
    model: 'gemini-2.0-flash-lite',
    config: {
      systemInstruction: instruction(),
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
        },
      },
      thinkingConfig: {
        thinkingBudget: 0,
      },
      temperature: 0.1,
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: answerText.substring(0, 200) }],
      },
    ],
  });
  return JSON.parse(response.text).title;
};
