import { useMemo } from 'react';

import { MENTION_MARKUP_RE } from '~/common/regex';
import { cn } from '~/lib/utils';

type UseRenderMentionsOptions = {
  /** id -> 표시 문자열 변환 */
  resolveDisplay?: (id: string) => string;

  /** 멘션 span에 적용할 class */
  mentionClassName?: string;

  /** 멘션 클릭 핸들러 */
  onMentionClick?: (handle: string) => void;
};

export function useRenderMentions(
  content: string,
  options?: UseRenderMentionsOptions,
): React.ReactNode {
  return useMemo(() => {
    if (!content) return null;

    const out: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = MENTION_MARKUP_RE.exec(content)) !== null) {
      const start = match.index;
      const full = match[0]; // "@{id}"
      const id = match[1];
      const end = start + full.length;

      // 일반 텍스트
      if (start > lastIndex) {
        out.push(content.slice(lastIndex, start));
      }

      const display = options?.resolveDisplay?.(id) ?? id;

      // 멘션 노드
      out.push(
        options?.onMentionClick ? (
          <button
            key={`mention-${start}-${id}`}
            type="button"
            className={cn(
              'cursor-pointer font-medium text-brand hover:underline',
              options?.mentionClassName,
            )}
            onClick={() => options.onMentionClick!(id)}
          >
            @{display}
          </button>
        ) : (
          <span
            key={`mention-${start}-${id}`}
            className={options?.mentionClassName ?? 'font-medium text-brand'}
          >
            @{display}
          </span>
        ),
      );

      lastIndex = end;
    }

    // 마지막 텍스트
    if (lastIndex < content.length) {
      out.push(content.slice(lastIndex));
    }

    return out;
  }, [content, options]);
}
