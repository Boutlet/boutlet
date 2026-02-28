const FORCE_UPPERCASE = new Set(['a2a', 'oasf', 'mcp']);

export const formatTagKeyLabel = (
  key: string,
  option: 'capitalize' | 'title' | 'lower' = 'capitalize',
): string => {
  if (!key) return '';

  const normalized = key.trim().toLowerCase();

  // 🔥 1. 강제 대문자 세트 우선 처리
  if (FORCE_UPPERCASE.has(normalized)) {
    return normalized.toUpperCase();
  }

  // 🔥 2. snake/kebab 분리
  const words = normalized.split(/[_-]/).filter(Boolean);

  const joined = words.join(' ');

  switch (option) {
    case 'lower':
      return joined;

    case 'capitalize':
      return joined.charAt(0).toUpperCase() + joined.slice(1);

    case 'title':
      return words
        .map((word) =>
          FORCE_UPPERCASE.has(word)
            ? word.toUpperCase()
            : word.charAt(0).toUpperCase() + word.slice(1),
        )
        .join(' ');

    default:
      return joined;
  }
};
