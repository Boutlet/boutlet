const TOKEN_BY_CHAR = {
  korean: 2,
  english: 1,
  chinese: 5,
  japanese: 3,
  other: 3,
} as const;

// * AI 텍스트 토큰 계산
export const calcAiTokens = (text: string) => {
  const counts = {
    korean: 0,
    english: 0,
    chinese: 0,
    japanese: 0,
    other: 0,
  };

  for (const char of text) {
    if (/[가-힣]/.test(char)) {
      counts.korean++;
    } else if (/[a-zA-Z]/.test(char)) {
      counts.english++;
    } else if (/[\u4E00-\u9FFF]/.test(char)) {
      // CJK Unified Ideographs (한자, 중국어)
      counts.chinese++;
    } else if (/[\u3040-\u309F\u30A0-\u30FF]/.test(char)) {
      // 히라가나, 가타카나
      counts.japanese++;
    } else if (/\s/.test(char)) {
      // 공백은 무시
      continue;
    } else {
      counts.other++;
    }
  }

  let tokens = 0;
  for (const [lang, count] of Object.entries(counts)) {
    tokens += count * TOKEN_BY_CHAR[lang];
  }
  return tokens;
};
