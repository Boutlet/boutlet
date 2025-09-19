export interface UsedAiModel {
  model: string;
  action?: 'planning' | 'usingTools' | 'answering';
  askText?: string;
  askedAt?: string; // ISO 8601 format
  responseTime?: number;
  contents?: ({ role: 'user' | 'model'; parts: any[] } | Content)[];
  thoughts?: string[];
  answers?: string[];
  functionCalls?: FunctionDeclaration[];
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}
