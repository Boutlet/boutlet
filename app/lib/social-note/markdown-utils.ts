import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

export type MdToTextOptions = {
  /** 이미지 alt 텍스트를 포함할지 */
  // includeImageAlt?: boolean;
  /** 코드블록도 포함할지(기본 true) */
  includeCode?: boolean;
  /** 줄바꿈 정리 방식: "compact"면 연속 공백/개행을 줄임 */
  normalize?: 'none' | 'compact';
};

export function markdownToPlainText(md: string, opts: MdToTextOptions = {}): string {
  const { includeCode = true, normalize = 'compact' } = opts;

  const tree = unified().use(remarkParse).use(remarkGfm).parse(md);
  const chunks: string[] = [];

  visit(tree, (node: any) => {
    switch (node.type) {
      case 'code': {
        if (!includeCode) return;
        // fenced code block
        chunks.push(node.value ?? '');
        chunks.push('\n');
        return;
      }
      case 'inlineCode': {
        if (!includeCode) return;
        chunks.push(node.value ?? '');
        return;
      }
      case 'text': {
        // 일반 텍스트
        chunks.push(node.value ?? '');
        return;
      }
      case 'break': {
        chunks.push('\n');
        return;
      }
      case 'paragraph':
      case 'heading': {
        // 단락/헤딩 끝에서 줄바꿈 느낌 주기
        // (visit는 enter/exit를 구분하지 않으니, 아래처럼 처리하려면 visitor 2-arg 형태를 쓰는게 더 깔끔)
        return;
      }
      case 'listItem': {
        // 체크박스 [x] 같은 GFM task list 처리
        if (typeof node.checked === 'boolean') {
          chunks.push(node.checked ? '[x] ' : '[ ] ');
        } else {
          chunks.push('- ');
        }
        return;
      }
      case 'link': {
        // link 노드 자체에서는 처리하지 말고, 자식(text)이 먼저 들어오게 두되
        // URL을 붙이고 싶으면 exit 시점이 필요함 → 아래에서 exit-visitor 버전으로 구현하는게 더 정확
        return;
      }
      case 'image': {
        // if (includeImageAlt && node.alt) {
        //   chunks.push(node.alt);
        // }
        return;
      }
      default:
        return;
    }
  });

  // 아주 기본적인 후처리: 공백/개행 정리
  let out = chunks.join('');

  // 마크다운 AST 순회만으로는 단락 구분이 약할 수 있어서,
  // 최소한의 정리(연속 공백, 과도한 개행 등)만 수행
  if (normalize === 'compact') {
    // \r\n → \n
    out = out.replace(/\r\n/g, '\n');
    // 공백 여러 개 → 1개 (단, 개행 주변은 보존)
    out = out.replace(/[ \t]+/g, ' ');
    // 3개 이상 연속 개행 → 2개
    out = out.replace(/\n{3,}/g, '\n\n');
    out = out.trim();
  }
  return out;
}
